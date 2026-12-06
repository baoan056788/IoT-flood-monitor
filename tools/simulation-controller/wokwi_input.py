"""Target the existing Wokwi potentiometer through its Windows UIA range."""
import ctypes
from ctypes import wintypes
import re
import time

TITLE = re.compile(r"^Wokwi Simulator - wokwi-cloud - Visual Studio Code$")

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
        raise TargetUnavailable("Open one Wokwi Simulator tab in the wokwi-cloud workspace.")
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

    def _range(self, handle):
        a, u = self.api, self.uia
        owner = u.ElementFromHandle(handle)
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
