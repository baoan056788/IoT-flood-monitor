import sys
import unittest
from threading import Event
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cloud_control import CloudControl
from controller import Feedback, Parser, Sample, matches, rates
from wokwi_input import TargetUnavailable, WokwiSwitches

import json
from controller import comparison, height, volume
CONFIG = json.loads((Path(__file__).resolve().parents[1]/"config.json").read_text())


def allow_write():
    return True


def water_sample(at, *, h=0, rain=False, pump=False, mode="AUTO"):
    return Sample(at,150-h,h,"OK","READY",h>8,h>=58,rain,pump,mode,"HYSTERESIS",int(at))


class ControllerTests(unittest.TestCase):
    def test_pending_automatic_step_can_yield_to_remote_during_rain(self):
        knob = Mock()
        knob.send.return_value = 11.1
        ctrl = Feedback(knob, CONFIG)
        ctrl.start()
        ctrl.update(water_sample(10, rain=True), 10, allow_write)
        ctrl.update(water_sample(11, rain=True), 11, allow_write)
        ctrl.update(water_sample(14, h=1, rain=True), 14, allow_write, settle_only=True)
        self.assertIsNone(ctrl.pending)
        knob.send.assert_called_once_with(1494, allow_write)

    def test_parse_one_serial_snapshot(self):
        self.assertEqual(Parser().feed("SUMP2 108 42.00 OK READY 1 0 NO_RAIN OFF AUTO HYSTERESIS 3",3),
                         water_sample(3,h=42))

    def test_reject_old_partial_or_inconsistent_serial(self):
        for line in ("Water ADC : 0", "SUMP2 0 0", "SUMP2 108 32 OK READY 1 0 RAIN ON AUTO DRAIN 3"):
            self.assertIsNone(Parser().feed(line,1))
        self.assertIsNone(Parser().feed("SUMP2 -1 nan STALE SENSOR_LOCK 1 0 RAIN OFF AUTO DRAIN 5",5).height)

    def test_wait_for_new_uart_before_next_write(self):
        knob=Mock()
        knob.send.return_value=11.1
        ctrl=Feedback(knob,CONFIG)
        ctrl.start()
        for t in [10,11,11.5]:
            ctrl.update(water_sample(t,rain=True),t,allow_write)
        knob.send.assert_called_once_with(1494,allow_write)
        self.assertIsNotNone(ctrl.pending)
        ctrl.update(water_sample(12,h=1),12,allow_write)
        self.assertEqual(ctrl.status,"Automatic: waiting for UART")
        self.assertAlmostEqual(ctrl.liters,16)

    def test_stale_and_resume_never_catch_up_paused_time(self):
        knob=Mock()
        ctrl=Feedback(knob,CONFIG)
        ctrl.start()
        for t in [10,15,21]:
            ctrl.update(water_sample(10 if t==15 else t,rain=True),t,allow_write)
        knob.send.assert_not_called()
        ctrl.update(water_sample(22,rain=True),22,allow_write)
        knob.send.assert_called_once()
        ctrl.pause()
        self.assertIsNone(ctrl.pending)

    def test_error_uses_prior_target_only_after_uart_feedback(self):
        pending = (1494,11.1,11)
        self.assertEqual(comparison(water_sample(11),8,pending,None),(None,None))
        self.assertEqual(comparison(water_sample(12,h=3),8,pending,None),(None,None))
        ref, error = comparison(water_sample(12,h=1),8,pending,None)
        self.assertAlmostEqual(ref,8/14.4)
        self.assertAlmostEqual(error,1-ref)

    def test_volume_and_inverse(self):
        for h in [0,6,15,30,42,60,61,70,90,125]:
            self.assertAlmostEqual(height(volume(h)),h)
        self.assertAlmostEqual(volume(90),25407)

    def test_modes_do_not_replace_real_pump_status(self):
        self.assertEqual(rates(water_sample(1,rain=True,pump=True,mode="MANUAL"),CONFIG),(2,1.5))
        self.assertEqual(rates(water_sample(1),CONFIG),(0,0))

    def test_com_timeout_retains_serial_heartbeat_and_recovers(self):
        path=Mock()
        path.is_file.return_value=False
        remote=CloudControl(path,Event())
        remote.available=True
        knob=Mock()
        knob.switches.side_effect=OSError("COM timeout")
        ctrl=Feedback(knob,CONFIG)
        remote.drive(ctrl,water_sample(10),10,allow_write,matches)
        self.assertTrue(remote.status["ready"])
        self.assertFalse(remote.status["switches"])
        knob.switches.side_effect=None
        knob.switches.return_value=(1,[Mock(CurrentToggleState=0),Mock(CurrentToggleState=1)])
        remote.drive(ctrl,water_sample(12),12,allow_write,matches)
        self.assertTrue(remote.status["switches"])

    def test_unconfirmed_write_does_not_retry_blindly(self):
        knob=Mock()
        knob.send.return_value=11
        ctrl=Feedback(knob,CONFIG)
        ctrl.start()
        for t in [10,11,13,21]:
            ctrl.update(water_sample(t,rain=True),t,allow_write)
        self.assertIsNone(ctrl.pending)
        self.assertIn("Recovering",ctrl.status)
        knob.send.assert_called_once()

    def test_switch_heartbeat_does_not_require_same_serial_sample_as_uia(self):
        config_path = Mock()
        config_path.is_file.return_value = False
        remote = CloudControl(config_path, Event())
        remote.available = True
        knob = Mock()
        knob.switches.return_value = (1, [Mock(CurrentToggleState=0), Mock(CurrentToggleState=1)])
        engine = Feedback(knob, CONFIG)
        remote.drive(engine, water_sample(10, mode="AUTO"), 10, allow_write, matches)
        self.assertTrue(remote.status["switches"])
        knob.switches.side_effect = TargetUnavailable()
        remote.drive(engine, water_sample(11), 11, allow_write, matches)
        self.assertTrue(remote.status["switches"])
        remote.drive(engine, water_sample(13), 13, allow_write, matches)
        self.assertFalse(remote.status["switches"])
        knob.switches.side_effect = None
        remote.drive(engine, water_sample(14), 14, allow_write, matches)
        self.assertTrue(remote.status["switches"])
        remote.drive(engine, None, 15, allow_write, matches)
        self.assertFalse(remote.status["switches"])

    def test_switch_write_still_requires_matching_serial_state(self):
        knob = Mock()
        switch = Mock(CurrentToggleState=1)
        knob.switches.return_value = (1, [switch])
        with self.assertRaises(TargetUnavailable):
            WokwiSwitches.toggle(knob, 0, False, allow_write)
        switch.Toggle.assert_not_called()

    @patch("wokwi_input.window_handle", return_value=1)
    def test_switch_discovery_uses_diagram_identity_not_screen_position(self, _window):
        knob = Mock()
        mode = Mock(CurrentIsEnabled=True, CurrentIsOffscreen=False)
        rain = Mock(CurrentIsEnabled=True, CurrentIsOffscreen=False)
        knob._simulator.return_value.FindAll.return_value = Mock(
            Length=2, GetElement=Mock(side_effect=[mode, rain]))
        parent = knob.uia.RawViewWalker.GetParentElement
        parent.side_effect = [Mock(CurrentAutomationId="mode1"), Mock(CurrentAutomationId="rain1")]
        self.assertEqual(WokwiSwitches.switches(knob), (1, (
            rain.GetCurrentPattern.return_value.QueryInterface.return_value,
            mode.GetCurrentPattern.return_value.QueryInterface.return_value,
        )))
        knob._simulator.return_value.FindAll.return_value.GetElement.side_effect = [mode, rain]
        parent.side_effect = [Mock(CurrentAutomationId="mode1"), Mock(CurrentAutomationId="mode1")]
        with self.assertRaisesRegex(TargetUnavailable, "Duplicate"):
            WokwiSwitches.switches(knob)

    @patch("cloud_control.time.monotonic", return_value=12.5)
    def test_cloud_rain_waits_for_in_flight_automatic_uart(self, _clock):
        config_path = Mock()
        config_path.is_file.return_value = False
        remote = CloudControl(config_path, Event())
        remote.available, remote.next_probe, remote.last_contact = True, 30, 10
        remote.commands.put_nowait(({"reqId": "test-rain", "cmd": "SET_RAIN", "value": True}, 20))
        knob = Mock()
        knob.toggle.return_value = 12.5
        engine = Feedback(knob, CONFIG)
        engine.start()
        engine.pending = (1440, 10, 10)
        remote.drive(engine, water_sample(11), 11, allow_write, matches)
        remote.drive(engine, water_sample(12, h=6), 12, allow_write, matches)
        knob.toggle.assert_not_called()
        remote.drive(engine, water_sample(12.4, h=6), 12.5, allow_write, matches)
        knob.toggle.assert_called_once()
        self.assertIsNone(remote.result)
        remote.drive(engine, water_sample(13, h=6, rain=True), 13, allow_write, matches)
        self.assertEqual(remote.result["status"], "APPLIED")
        self.assertTrue(remote.result["observed"]["rain"])

if __name__ == "__main__":
    unittest.main()
