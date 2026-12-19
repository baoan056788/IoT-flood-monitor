"""Target the existing Wokwi rain and mode switches only."""
import ctypes
from ctypes import wintypes
import os
import re
import time

WORKSPACE = os.environ.get("IOT_LOCAL_WOKWI_LABEL", "wokwi-cloud")
TITLE = re.compile(r"^Wokwi Simulator - " + re.escape(WORKSPACE) + r" - Visual Studio Code$")
SWITCH_PARTS = ("rain1", "mode1")

try:
    from _ctypes import COMError
except ImportError:
    COMError = OSError
UI_ERRORS = (OSError, COMError, ImportError)

class TargetUnavailable(RuntimeError):
    pass


def window_handle():
    user = ctypes.WinDLL("user32", use_last_error=True)
    callback = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    user.EnumWindows.argtypes = [callback, wintypes.LPARAM]
    user.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    user.GetClassNameW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    user.IsWindowVisible.argtypes = [wintypes.HWND]
    found = []

    @callback
    def visit(handle, _):
        buf = ctypes.create_unicode_buffer(250)
        user.GetWindowTextW(handle, buf, len(buf))
        if TITLE.fullmatch(buf.value) and user.IsWindowVisible(handle):
            user.GetClassNameW(handle, buf, len(buf))
            if buf.value == "Chrome_WidgetWin_1":
                found.append(handle)
        return True

    user.EnumWindows(visit, 0)
    if len(found) != 1:
        raise TargetUnavailable(f"Open one Wokwi Simulator tab in the {WORKSPACE} workspace.")
    return found[0]


class WokwiSwitches:
    def __init__(self, send):
        self.send = send
        self.uia = None

    def _connect(self):
        from comtypes.client import CreateObject, GetModule
        GetModule("UIAutomationCore.dll")
        from comtypes.gen import UIAutomationClient as api
        self.api = api
        self.uia = CreateObject(api.CUIAutomation8, interface=api.IUIAutomation2)
        self.uia.AutoSetFocus = False
        self.uia.ConnectionTimeout = 850
        self.uia.TransactionTimeout = 1100

    def _simulator(self, handle):
        a, u = self.api, self.uia
        documents = u.ElementFromHandle(handle).FindAll(
            a.TreeScope_Descendants, u.CreatePropertyCondition(a.UIA_NamePropertyId, "Wokwi Embedded"))
        if documents.Length != 1 or documents.GetElement(0).CurrentControlType != a.UIA_DocumentControlTypeId:
            raise TargetUnavailable("Expected one Wokwi simulator document.")
        return documents.GetElement(0)

    def switches(self):
        if self.uia is None:
            self._connect()
        handle = window_handle()
        a, u = self.api, self.uia
        nodes = self._simulator(handle).FindAll(a.TreeScope_Descendants, u.CreatePropertyCondition(
            a.UIA_ControlTypePropertyId, a.UIA_CheckBoxControlTypeId))
        patterns = {}
        for i in range(nodes.Length):
            element = nodes.GetElement(i)
            part = u.RawViewWalker.GetParentElement(element)
            part_id = part.CurrentAutomationId if part else None
            if part_id not in SWITCH_PARTS:
                continue
            if part_id in patterns:
                raise TargetUnavailable(f"Duplicate Wokwi slide switch {part_id}.")
            if not element.CurrentIsEnabled or element.CurrentIsOffscreen:
                raise TargetUnavailable(f"Wokwi slide switch {part_id} unavailable.")
            pattern = element.GetCurrentPattern(a.UIA_TogglePatternId)
            if not pattern:
                raise TargetUnavailable(f"Wokwi slide switch {part_id} has no toggle pattern.")
            patterns[part_id] = pattern.QueryInterface(a.IUIAutomationTogglePattern)
        if len(patterns) != len(SWITCH_PARTS):
            raise TargetUnavailable("Expected one Wokwi switch for each of rain1 and mode1.")
        return handle, tuple(patterns[part_id] for part_id in SWITCH_PARTS)

    def toggle(self, index, expected, may_write):
        handle, switches = self.switches()
        switch = switches[index]
        if switch.CurrentToggleState != int(expected) or window_handle() != handle or not may_write():
            raise TargetUnavailable("Wokwi switch or Serial state changed before the write.")
        sent = time.monotonic()
        switch.Toggle()
        return sent
