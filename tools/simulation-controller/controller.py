"""Drive the Wokwi sump environment using fresh ESP32 Serial samples."""
import argparse
from dataclasses import dataclass
import ctypes
import json
import os
from pathlib import Path
import threading
import time
import traceback

from wokwi_input import TargetUnavailable
from cloud_control import CloudControl

ROOT = Path(__file__).resolve().parent
STATE = Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "IoT-Final11" / "simulation-controller"
LOCAL_DEMO = os.environ.get("IOT_LOCAL_DEMO_DIR")
if LOCAL_DEMO:
    STATE = Path(LOCAL_DEMO) / "controller"
@dataclass(frozen=True)
class Sample:
    at: float
    distance: int
    height: float | None
    status: str
    safety: str
    low_ok: bool
    high_wet: bool
    rain: bool
    pump: bool
    mode: str
    strategy: str
    sequence: int


class Parser:
    def feed(self, line, now):
        fields = line.split()
        if len(fields) != 12 or fields[0] != "SUMP2":
            return None
        _, d, h, status, safety, low, high, rain, pump, mode, strategy, seq = fields
        if (low not in ("0", "1") or high not in ("0", "1") or rain not in ("RAIN", "NO_RAIN")
                or pump not in ("ON", "OFF") or mode not in ("MANUAL", "AUTO")
                or strategy not in ("DRAIN", "HYSTERESIS") or not seq.isdecimal()):
            return None
        try:
            distance, height = int(d), float(h)
        except ValueError:
            return None
        if status == "OK":
            if not 25 <= distance <= 152 or height != max(0, 150-distance):
                return None
        elif status in ("STALE", "NO_SIGNAL", "OUT_OF_RANGE", "CHECKSUM", "UNSTABLE", "INCOMPLETE"):
            height = None
        else:
            return None
        return Sample(now, distance, height, status, safety, low == "1", high == "1",
                      rain == "RAIN", pump == "ON", mode, strategy, int(seq))


def volume(cm):
    return min(cm, 60)*14.4 + max(0, cm-60)*818.1


def height(liters):
    return liters/14.4 if liters <= 864 else 60+(liters-864)/818.1


def rates(sample, config):
    rain = config["rainMmPerHour"] if sample.rain else 0
    return (rain*config["catchmentM2"]*config["runoff"]/3600,
            config["pumpLps"] if sample.pump else 0)


def matches(sample, gap_mm):
    return (sample.height is not None and sample.distance == (gap_mm+5)//10
            and sample.low_ok == (gap_mm < 1420) and sample.high_wet == (gap_mm <= 920))


def comparison(sample, liters, pending, remote_pending):
    # Compare only against the environment BEFORE this iteration advances it.
    if liters is None or sample is None or sample.height is None:
        return None, None
    if pending:
        gap, sent, seq = pending
        if sample.at <= sent or sample.sequence == seq or not matches(sample, gap):
            return None, None
    if remote_pending:
        _, sent, _, confirms = remote_pending
        if sample.at <= sent or not confirms(sample):
            return None, None
    truth = height(liters)
    return truth, sample.height-truth


class Feedback:
    def __init__(self, knob, config):
        self.knob, self.config = knob, config
        self.active = False
        self.liters = None
        self.wait("Manual")

    def start(self):
        self.active = True
        self.wait("Waiting for fresh Serial")

    def pause(self, reason="Paused"):
        self.active = False
        self.wait(reason)

    def wait(self, reason):
        self.previous = self.pending = None
        self.status = reason

    def set_height(self, cm, guard):
        gap = round(1500-10*cm)
        sent = self.knob.send(gap, guard)
        self.liters = volume(cm)
        return sent

    def update(self, sample, now, may_write, *, settle_only=False):
        if not self.active:
            return
        if sample is None or now-sample.at > self.config["staleSeconds"]:
            self.wait("Disconnected: waiting for fresh Serial")
            return
        if self.pending:
            gap, sent, seq = self.pending
            if now-sent > self.config["feedbackTimeoutSeconds"]:
                self.wait("Recovering: no matching UART response")
                self.liters = None
                return
            elif sample.at > sent and seq != sample.sequence and matches(sample, gap):
                self.pending = None
                self.status = "Automatic: UART confirmed"
                if settle_only:
                    # A remote request is queued. Release the port after this ACK
                    # instead of starting another automatic step immediately.
                    self.previous = sample
                    return
            else:
                return
        if sample.height is None:
            self.wait("Invalid measurement: "+sample.status)
            return
        if self.previous and sample.at <= self.previous.at:
            return
        previous, self.previous = self.previous, sample
        if self.liters is None or abs(height(self.liters)-sample.height) > .55:
            self.liters = volume(sample.height)
        self.status = "Automatic"
        if previous is None:
            return
        qin, qout = rates(previous, self.config)
        dt = min(sample.at-previous.at, self.config["maxStepSeconds"])*self.config["speed"]
        target = max(0, self.liters + (qin-qout)*dt)
        cm = height(target)
        gap = max(0, round(1500-10*cm))
        if gap != round(1500-10*height(self.liters)):
            try:
                sent = self.knob.send(gap, may_write)
            except (OSError, TargetUnavailable):
                self.wait("Recovering: Serial write uncertain")
                return
            self.pending = gap, sent, sample.sequence
            self.status = "Automatic: waiting for UART"
        self.liters = target


class SerialReader(threading.Thread):
    def __init__(self, url, stop):
        super().__init__(daemon=True)
        self.url, self.stop = url, stop
        self.sample = None
        self.connected = False

    port = None

    def write_gap(self, gap, guard):
        port = self.port
        if not self.connected or port is None or not guard():
            raise TargetUnavailable("Serial changed")
        frame = f"D{gap:04d}\n".encode("ascii")
        sent = time.monotonic()
        if port.write(frame) != len(frame):
            raise TargetUnavailable("Incomplete ENV frame")
        return sent

    def run(self):
        import serial
        while not self.stop.is_set():
            parser = Parser()
            try:
                # TX terminates at the custom chip ENV pin, never the ESP32 console.
                with serial.serial_for_url(self.url, baudrate=115200, timeout=0.2) as port:
                    self.port = port
                    self.connected = True
                    buffered = b""
                    while not self.stop.is_set():
                        buffered += port.read(min(port.in_waiting or 1, 4096))
                        while b"\n" in buffered:
                            line, buffered = buffered.split(b"\n", 1)
                            if LOCAL_DEMO and line.startswith(b"UART ") and len(line)<120:
                                with (STATE / "uart.log").open("a", encoding="ascii") as log:
                                    print(time.time(), line.decode("ascii", errors="ignore").strip(), file=log)
                            sample = parser.feed(line.decode(errors="replace"), time.monotonic())
                            if sample is not None:
                                self.sample = sample
                        if len(buffered) > 4096:
                            buffered = b""
            except (OSError, serial.SerialException):
                pass
            finally:
                self.connected, self.sample = False, None
            self.stop.wait(0.7)


def debug_window(ctrl):
    import tkinter as tk
    from tkinter import ttk
    root = tk.Tk()
    root.title("Wokwi LIVE · Simulation Controller")
    root.geometry("505x220")
    panel = ttk.Frame(root, padding=14)
    panel.pack(fill="both", expand=True)
    data, status = tk.StringVar(), tk.StringVar()
    ttk.Label(panel, textvariable=data, justify="left").pack(anchor="w")
    ttk.Label(panel, textvariable=status, wraplength=470).pack(anchor="w", pady=(8, 10))
    bar = ttk.Frame(panel)
    bar.pack(anchor="w")
    ttk.Button(bar, text="Start / Resume", command=ctrl.start).pack(side="left")
    ttk.Button(bar, text="Pause", command=ctrl.pause).pack(side="left", padx=5)
    ttk.Button(bar, text="Manual", command=lambda: ctrl.pause("Manual")).pack(side="left")
    ttk.Button(bar, text="Stop", command=root.destroy).pack(side="left", padx=5)
    return root, data, status


def main():
    from wokwi_input import WokwiSwitches

    cli = argparse.ArgumentParser()
    cli.add_argument("--debug-ui", action="store_true")
    cli.add_argument("--automatic", action="store_true", help="Start the optional debug UI in Automatic")
    args = cli.parse_args()
    config = json.loads((ROOT / "config.json").read_text(encoding="utf-8-sig"))
    if LOCAL_DEMO:
        config["rainMmPerHour"] = float(os.environ.get("IOT_SIM_RAIN_MM_H", "60"))
        if not 0 <= config["rainMmPerHour"] <= 200:
            raise ValueError("Simulation rain must be within 0..200 mm/h")
        config["serialUrl"] = "rfc2217://127.0.0.1:4000"
    elif config["serialUrl"] != "rfc2217://127.0.0.1:4001":
        raise ValueError("Expected the local Wokwi Cloud RFC2217 endpoint on port 4001")
    if not 0.1 <= config["speed"] <= 10 or not 0 < config["maxStepSeconds"] <= 10:
        raise ValueError("Invalid time settings")
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.restype = ctypes.c_void_p
    kernel.CreateMutexW.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_wchar_p]
    kernel.CloseHandle.argtypes = [ctypes.c_void_p]
    mutex_name = "Local\\IoTFloodSimulationController"
    if LOCAL_DEMO:
        mutex_name += "-LocalDemo"
    mutex = kernel.CreateMutexW(None, False, mutex_name)
    if not mutex:
        raise ctypes.WinError(ctypes.get_last_error())
    if ctypes.get_last_error() == 183:
        kernel.CloseHandle(mutex)
        raise SystemExit("Simulation Controller is already open.")

    stop = threading.Event()
    reader = SerialReader(config["serialUrl"], stop)
    try:
        STATE.mkdir(parents=True, exist_ok=True)
        stop_file = STATE / "stop"
        ctrl = Feedback(WokwiSwitches(reader.write_gap), config)
        remote = CloudControl(STATE / "cloud-control.json", stop, local=bool(LOCAL_DEMO))
        reader.start()
        if not args.debug_ui or args.automatic:
            ctrl.start()
        previous = None
        heartbeat = float("-inf")
        seen_serial = False
        pending_status = STATE / "status.tmp"
        status_path = STATE / "status.json"

        def current_sample():
            sample = reader.sample
            if reader.connected and sample and time.monotonic() - sample.at <= config["staleSeconds"]:
                return sample

        def refresh():
            nonlocal previous, heartbeat, seen_serial
            if stop_file.exists():
                return None
            sample = current_sample()
            seen_serial |= sample is not None
            def may_write():
                latest = current_sample()
                return (not stop_file.exists() and latest is not None and sample is not None
                        and time.monotonic() - sample.at <= config["staleSeconds"]
                        and (latest.distance, latest.pump, latest.rain, latest.mode, latest.strategy)
                        == (sample.distance, sample.pump, sample.rain, sample.mode, sample.strategy))

            now = time.monotonic()
            reference, error = comparison(sample, ctrl.liters, ctrl.pending, remote.pending)
            if not remote.drive(ctrl, sample, now, may_write, matches):
                ctrl.update(sample, now, may_write)
            label = ctrl.status
            if not seen_serial and ctrl.active:
                label = "Waiting for fresh Serial"
            entry = {"time": time.time(), "pid": os.getpid(), "debug": args.debug_ui, "status": label,
                     "sample": vars(sample) if sample else None}
            truth = height(ctrl.liters) if ctrl.liters is not None else None
            entry.update(groundTruthCm=truth, groundTruthLiters=ctrl.liters,
                         comparedGroundTruthCm=reference, errorCm=error)
            encoded = json.dumps(entry) + "\n"
            event = (sample, label)
            if event != previous:
                previous = event
                with (STATE / "runtime.jsonl").open("a", encoding="utf-8") as log:
                    log.write(encoded)
            if time.monotonic() - heartbeat >= 1:
                pending_status.write_text(encoded, encoding="utf-8")
                try:
                    pending_status.replace(status_path)
                except PermissionError:
                    pass  # A status reader can briefly have the old file open on Windows.
                heartbeat = time.monotonic()
            return entry

        if args.debug_ui:
            root, data, status = debug_window(ctrl)
            def tick():
                entry = refresh()
                if entry is None:
                    root.destroy()
                    return
                status.set(entry["status"])
                sample = entry["sample"]
                if sample:
                    data.set(f"Serial: Connected   |   h: {sample['height']} cm   |   d: {sample['distance']} cm\n"
                             f"Rain: {'ON' if sample['rain'] else 'OFF'}   |   Pump: {'ON' if sample['pump'] else 'OFF'}"
                             f"   |   {sample['mode']} / {sample['strategy']}\nSpeed ×{config['speed']:g}")
                else:
                    data.set("Serial: waiting for a fresh sample")
                root.after(200, tick)
            root.after(200, tick)
            root.mainloop()
        else:
            while refresh() is not None:
                stop.wait(0.2)
    finally:
        stop.set()
        if reader.is_alive():
            reader.join(timeout=1)
        kernel.CloseHandle(mutex)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        STATE.mkdir(parents=True, exist_ok=True)
        with (STATE / "errors.log").open("a", encoding="utf-8") as log:
            traceback.print_exc(file=log)
        raise
