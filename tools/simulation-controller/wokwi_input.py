"""Target the existing Wokwi potentiometer through its Windows UIA range."""
import ctypes
from ctypes import wintypes
import os
import re
import time

WORKSPACE = os.environ.get("IOT_LOCAL_WOKWI_LABEL", "wokwi-cloud")
TITLE = re.compile(r"^Wokwi Simulator - " + re.escape(WORKSPACE) + r" - Visual Studio Code$")
SWITCH_PARTS = ("rain1", "mode1")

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


class WokwiPotentiometer:
    def __init__(self):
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

    def _range(self, handle):
        a, u = self.api, self.uia
        owner = self._simulator(handle)
        sliders = owner.FindAll(a.TreeScope_Descendants, u.CreatePropertyCondition(
            a.UIA_ControlTypePropertyId, a.UIA_SliderControlTypeId))
        result = []
        for i in range(sliders.Length):
            el = sliders.GetElement(i)
            if not el.CurrentIsEnabled or el.CurrentIsOffscreen:
                continue
            pattern = el.GetCurrentPattern(a.UIA_RangeValuePatternId)
            if pattern:
                rv = pattern.QueryInterface(a.IUIAutomationRangeValuePattern)
                if rv.CurrentMinimum == 0 and rv.CurrentMaximum == 1023 and not rv.CurrentIsReadOnly:
                    result.append(rv)
        if len(result) != 1:
            raise TargetUnavailable(f"Expected one visible writable Wokwi slider with range 0–1023; found {len(result)}.")
        return result[0]

    def get(self):
        self.handle = window_handle()
        self.slider = self._range(self.handle)
        return round(self.slider.CurrentValue)

    def set(self, value, expected, may_write):
        if window_handle() != self.handle or round(self.slider.CurrentValue) != expected:
            raise TargetUnavailable("Potentiometer changed while preparing the write.")
        if not may_write():
            raise TargetUnavailable("Serial or desired operating state changed before the write.")
        sent = time.monotonic()
        self.slider.SetValue(value)
        return sent

    def switches(self):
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
