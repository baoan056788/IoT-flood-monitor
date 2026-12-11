"""Drive only the Wokwi potentiometer using fresh ESP32 Serial samples."""
import argparse
from dataclasses import dataclass
import ctypes
import json
import os
from pathlib import Path
import re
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
FIELDS = {
    "Water ADC": ("adc", r"[0-9]+"),
    "Water Level": ("water", r"[0-9]+(?:\.[0-9]+)?\s*%"),
    "Rain Status": ("rain", r"RAIN|NO_RAIN"),
    "Pump": ("pump", r"ON|OFF"),
    "Mode": ("mode", r"AUTO|MANUAL"),
    "Auto strategy": ("strategy", r"(?:HYSTERESIS|DRAIN)(?:,.*)?"),
}


@dataclass(frozen=True)
class Sample:
    at: float
    adc: int
    water: float
    rain: bool
    pump: bool
    mode: str
    strategy: str


class Parser:
    def __init__(self):
        self.fields = {}
        self.started = float("-inf")

    def feed(self, line, now):
        key, sep, value = line.partition(":")
        spec = FIELDS.get(key.strip())
        value = value.strip()
        if not sep or not spec or not re.fullmatch(spec[1], value):
            return None
        field = spec[0]
        if field == "adc":
            self.fields = {}
            self.started = now
        if now - self.started > 0.75:
            self.fields = {}
            return None
        self.fields[field] = value
        if len(self.fields) != len(FIELDS):
            return None
        f = self.fields
        self.fields = {}
        adc, water = int(f["adc"]), float(f["water"].rstrip("% "))
        if not 0 <= adc <= 4095 or abs(water - adc * 100 / 4095) > 0.02:
            return None
        return Sample(self.started, adc, water, f["rain"] == "RAIN", f["pump"] == "ON",
                      f["mode"], f["strategy"].split(",")[0])


def expected_adc(position):
    return position * 4095 / 1023


def matches_adc(adc, position):
    return adc == 0 if position == 0 else abs(adc - expected_adc(position)) <= 2


def rates(sample, config):
    return (config["rainInflow"] if sample.rain else 0,
            config["pumpOutflow"] if sample.pump else 0)


class Feedback:
    def __init__(self, knob, config):
        self.knob = knob
        self.config = config
        self.status = "Manual"
        self.active = False
        self.previous = None
        self.pending = None
        self.last_checked = float("-inf")

    def start(self):
        self.active = True
        self.wait("Waiting for fresh Serial")

    def pause(self, reason="Paused"):
        self.active = False
        self.wait(reason)

    def wait(self, reason):
        self.previous = self.pending = None
        self.status = reason

    def update(self, sample, now, may_write):
        if not self.active:
            return
        if sample is None or now - sample.at > self.config["staleSeconds"]:
            self.wait("Disconnected: waiting for fresh Serial")
            return
        try:
            if self.pending:
                position, sent = self.pending
                if now - sent > self.config["feedbackTimeoutSeconds"]:
                    self.wait("Recovering: ESP32 did not confirm the new ADC")
                    self.last_checked = sample.at
                elif sample.at > sent and matches_adc(sample.adc, position):
                    self.pending = None
                    self.status = "Automatic: ADC confirmed"
                return
            if sample.at <= self.last_checked:
                return
            self.last_checked = sample.at
            actual = self.knob.get()
            if not matches_adc(sample.adc, actual):
                self.wait("Recovering: potentiometer and Serial ADC differ")
                return
            previous, self.previous = self.previous, sample
            self.status = "Automatic"
            if previous is None:
                return
            inflow, outflow = rates(sample, self.config)
            elapsed = min(sample.at - previous.at, self.config["maxStepSeconds"])
            step = (inflow - outflow) * elapsed * self.config["speed"]
            if sample.mode == "AUTO" and sample.strategy == "HYSTERESIS":
                step = max(step, -self.config["hysteresisDrainStep"])
            target = max(0, min(100, sample.water + step))
            position = round(target * 1023 / 100)
            if position != actual:
                try:
                    sent = self.knob.set(position, actual, may_write)
                except OSError:
                    # UIA can report an error after dispatch. Require feedback before any further write.
                    sent = time.monotonic()
                    self.status = "Automatic: verifying uncertain Wokwi write"
                else:
                    self.status = "Automatic: waiting for ADC"
                self.pending = position, sent
        except (TargetUnavailable, OSError) as error:
            self.wait(f"Waiting: Wokwi target unavailable ({error})")


class SerialReader(threading.Thread):
    def __init__(self, url, stop):
        super().__init__(daemon=True)
        self.url, self.stop = url, stop
        self.sample = None
        self.connected = False

    def run(self):
        import serial
        while not self.stop.is_set():
            parser = Parser()
            try:
                # Serial transport is read-only. ESP32 receives no character input.
                with serial.serial_for_url(self.url, baudrate=115200, timeout=0.2) as port:
                    self.connected = True
                    buffered = b""
                    while not self.stop.is_set():
                        buffered += port.read(min(port.in_waiting or 1, 4096))
                        while b"\n" in buffered:
                            line, buffered = buffered.split(b"\n", 1)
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
    from wokwi_input import WokwiPotentiometer

    cli = argparse.ArgumentParser()
    cli.add_argument("--debug-ui", action="store_true")
    cli.add_argument("--automatic", action="store_true", help="Start the optional debug UI in Automatic")
    args = cli.parse_args()
    config = json.loads((ROOT / "config.json").read_text(encoding="utf-8-sig"))
    if LOCAL_DEMO:
        config["serialUrl"] = "rfc2217://127.0.0.1:4000"
    elif config["serialUrl"] != "rfc2217://127.0.0.1:4001":
        raise ValueError("Expected the local Wokwi Cloud RFC2217 endpoint on port 4001")
    if not 0.1 <= config["speed"] <= 1 or not 0 < config["maxStepSeconds"] <= 2:
        raise ValueError("Speed or maximum time step outside the supported range")
    if not 0.1 <= config["hysteresisDrainStep"] <= 4:
        raise ValueError("Hysteresis drain step outside the supported range")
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
        ctrl = Feedback(WokwiPotentiometer(), config)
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
                        and (latest.adc, latest.pump, latest.rain, latest.mode, latest.strategy)
                        == (sample.adc, sample.pump, sample.rain, sample.mode, sample.strategy))

            now = time.monotonic()
            if not remote.drive(ctrl, sample, now, may_write, matches_adc):
                ctrl.update(sample, now, may_write)
            label = ctrl.status
            if not seen_serial and ctrl.active:
                label = "Waiting for fresh Serial"
            entry = {"time": time.time(), "pid": os.getpid(), "debug": args.debug_ui, "status": label,
                     "sample": vars(sample) if sample else None}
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
                    data.set(f"Serial: Connected   |   Water: {sample['water']:.2f}%   |   ADC: {sample['adc']}\n"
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
