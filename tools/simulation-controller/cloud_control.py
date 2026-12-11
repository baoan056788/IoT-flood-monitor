"""Outbound control channel. Only confirmed Wokwi Serial samples produce APPLIED."""
import json
import math
import queue
import re
import threading
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4

from wokwi_input import TargetUnavailable

UI_PROBE_GRACE_SECONDS = 3


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class CloudControl:
    def __init__(self, path, stop, local=False):
        self.commands = queue.Queue(maxsize=1)
        self.status = {"ready": False, "switches": False, "status": "WAITING"}
        self.result = None
        self.pending = None
        self.awaiting = None
        self.id = uuid4().hex
        self.available = False
        self.next_probe = 0
        self.last_ready_probe = self.last_switch_probe = float("-inf")
        self.stop = stop
        self.path = path
        self.local = local
        self.last_contact = float("-inf")
        if path.is_file():
            threading.Thread(target=self.run, daemon=True).start()

    def run(self):
        try:
            config = json.loads(self.path.read_text(encoding="utf-8-sig"))
            origin, token = config["origin"], config["token"]
            url = urlsplit(origin)
            valid_origin = origin == "http://127.0.0.1:8092" if self.local else url.scheme == "https"
            if (not valid_origin or not url.hostname or url.username or url.password
                    or url.path or url.query or url.fragment or not re.fullmatch("[a-f0-9]{64}", token)):
                return
        except (ValueError, KeyError, OSError):
            return
        opener = build_opener(NoRedirect())
        self.available = True
        while not self.stop.is_set():
            start = time.monotonic()
            result = self.result
            req = Request(origin + "/api/iot/controller/poll",
                          json.dumps({"id": self.id, **self.status, "result": result}).encode(),
                          {"Content-Type": "application/json", "Authorization": "Bearer " + token})
            try:
                with opener.open(req, timeout=2) as response:
                    command = json.loads(response.read(4097))["command"]
                self.last_contact = time.monotonic()
                if self.result is result:
                    self.result = None
                if command and isinstance(command.get("remainingMs"), int):
                    deadline = start + min(14000, command["remainingMs"]) / 1000
                    if deadline > self.last_contact:
                        self.commands.put_nowait((command, deadline))
            except (OSError, ValueError, URLError, KeyError, queue.Full):
                pass
            self.stop.wait(0.85)

    def drive(self, ctrl, sample, now, may_write, matches_adc):
        if not self.available:
            return False
        if now >= self.next_probe:
            self.next_probe = now + 1
            if sample:
                try:
                    position = ctrl.knob.get()
                    if matches_adc(sample.adc, position) or (
                            ctrl.pending is not None and ctrl.pending[0] == position):
                        self.last_ready_probe = now
                except (TargetUnavailable, OSError):
                    pass
                try:
                    _, pair = ctrl.knob.switches()
                    if all(p.CurrentToggleState in (0, 1) for p in pair):
                        self.last_switch_probe = now
                except (TargetUnavailable, OSError):
                    pass
            else:
                self.last_ready_probe = self.last_switch_probe = float("-inf")
            # UIA can briefly lose its elements during redraw. Only the heartbeat
            # uses these recent probes; writes still re-read the target and Serial.
            ready = now - self.last_ready_probe < UI_PROBE_GRACE_SECONDS
            switches = now - self.last_switch_probe < UI_PROBE_GRACE_SECONDS
            status = ("DISCONNECTED" if not sample else "WAITING" if not ready else
                      "AUTOMATIC" if ctrl.active else "MANUAL" if ctrl.status == "Manual" else "PAUSED")
            self.status = {"ready": ready or bool(sample and (self.awaiting or self.pending)),
                           "switches": switches, "status": status}
        if self.pending:
            cmd, sent, deadline, matches = self.pending
            if now < deadline and sample and sample.at > sent and matches(sample):
                self.finish(ctrl, cmd, sample)
            elif now >= deadline or now - self.last_contact >= 4.5:
                self.finish(ctrl, cmd)
            return True
        if not self.awaiting:
            try:
                self.awaiting = self.commands.get_nowait()
            except queue.Empty:
                return False
        cmd, deadline = self.awaiting
        if now >= deadline or now - self.last_contact >= 4.5:
            self.finish(ctrl, cmd)
            return True
        if not sample or not may_write():
            return True
        if ctrl.pending:
            ctrl.update(sample, now, may_write)  # Await the in-flight ADC before taking over.
            return True
        name, value = cmd.get("cmd"), cmd.get("value")
        guard = lambda: (may_write() and time.monotonic() < deadline
                         and time.monotonic() - self.last_contact < 4.5)
        try:
            if (name == "SET_WATER_LEVEL" and type(value) in (int, float)
                    and math.isfinite(value) and 0 <= value <= 100):
                actual = ctrl.knob.get()
                if not matches_adc(sample.adc, actual):
                    raise TargetUnavailable("Wokwi potentiometer disagrees with Serial.")
                target = round(value * 1023 / 100)
                matches = lambda current: matches_adc(current.adc, target)
                action = lambda: ctrl.knob.set(target, actual, guard)
            elif name == "SET_RAIN" and type(value) is bool:
                matches = lambda current: current.rain == value
                action = lambda: ctrl.knob.toggle(0, sample.rain, guard)
            elif name == "SET_MODE" and value in ("AUTO", "MANUAL"):
                matches = lambda current: current.mode == value
                action = lambda: ctrl.knob.toggle(1, sample.mode == "MANUAL", guard)
            else:
                raise TargetUnavailable("Unsupported simulation command.")
        except (TargetUnavailable, OSError):
            return True
        if not guard():
            return True
        before = time.monotonic()
        try:
            sent = before if matches(sample) else action()
        except TargetUnavailable:
            return True
        except OSError:
            # UIA may have dispatched the change before reporting an error.
            sent = before
        self.awaiting = None
        self.pending = cmd, sent, min(deadline, sent + 8), matches
        ctrl.wait("Waiting for Wokwi command confirmation")
        return True

    def finish(self, ctrl, cmd, sample=None):
        self.result = {"reqId": cmd["reqId"], "status": "APPLIED" if sample else "UNCONFIRMED",
                       "observed": {"adc": sample.adc, "rain": sample.rain, "mode": sample.mode} if sample else None}
        self.pending = None
        self.awaiting = None
        ctrl.wait("Wokwi command confirmed by Serial" if sample else "Wokwi command not confirmed")
        if sample:
            ctrl.previous = sample
