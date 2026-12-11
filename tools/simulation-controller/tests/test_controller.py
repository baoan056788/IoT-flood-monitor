import sys
import unittest
from threading import Event
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cloud_control import CloudControl
from controller import Feedback, Parser, Sample, matches_adc, rates
from wokwi_input import TargetUnavailable, WokwiPotentiometer

CONFIG = dict(rainInflow=8, pumpOutflow=4, speed=.5, maxStepSeconds=1.2,
              staleSeconds=3, feedbackTimeoutSeconds=3, hysteresisDrainStep=1)

def allow_write():
    return True

def water_sample(at, *, adc=0, rain=False, pump=False, mode="AUTO"):
    return Sample(at, adc, adc * 100 / 4095, rain, pump, mode, "HYSTERESIS")

class ControllerTests(unittest.TestCase):
    def test_parse_one_serial_snapshot(self):
        parser = Parser()
        lines = ["Water ADC : 1638", "Water Level : 40.00 %", "Rain Status : NO_RAIN",
                 "Mode : AUTO", "Auto strategy: HYSTERESIS, effective: AUTO_HYSTERESIS", "Pump : OFF"]
        for line in lines[:-1]:
            self.assertIsNone(parser.feed(line, 10))
        self.assertEqual(parser.feed(lines[-1], 10.1), water_sample(10, adc=1638))

    def test_reject_old_partial_or_inconsistent_serial(self):
        parser = Parser()
        for line in ("Water ADC : 0", "Water Level : 40.00 %", "Rain Status : RAIN",
                     "Mode : AUTO", "Auto strategy : DRAIN", "Pump : OFF"):
            self.assertIsNone(parser.feed(line, 1))
        self.assertIsNone(parser.feed("Pump : ON", 5))

    @patch("controller.time.monotonic", return_value=11.2)
    def test_wait_for_real_adc_before_next_write(self, _clock):
        knob = Mock()
        knob.get.return_value = 0
        knob.set.return_value = 11.2
        engine = Feedback(knob, CONFIG)
        engine.start()
        engine.update(water_sample(10, rain=True), 10, allow_write)
        engine.update(water_sample(11, rain=True), 11, allow_write)
        knob.set.assert_called_once_with(41, 0, allow_write)
        engine.update(water_sample(12, rain=True), 12, allow_write)
        self.assertIsNotNone(engine.pending)
        engine.update(water_sample(13, adc=164, rain=True), 13, allow_write)
        self.assertIsNone(engine.pending)
        knob.set.assert_called_once()

    @patch("controller.time.monotonic", return_value=6)
    def test_recovers_without_writing_from_a_stale_or_mismatched_sample(self, _clock):
        knob = Mock()
        knob.get.return_value = 900
        engine = Feedback(knob, CONFIG)
        engine.start()
        engine.update(water_sample(10, rain=True), 10, allow_write)
        self.assertIn("differ", engine.status)
        engine.update(water_sample(6, rain=True), 10, allow_write)
        self.assertIn("Disconnected", engine.status)
        knob.set.assert_not_called()
        knob.get.return_value = 0
        engine.update(water_sample(11, rain=True), 11, allow_write)
        knob.set.assert_not_called()
        engine.update(water_sample(12, rain=True), 12, allow_write)
        knob.set.assert_called_once()

    def test_hysteresis_drawdown_step_is_capped_without_changing_pump_state(self):
        knob = Mock()
        knob.get.return_value = 512
        knob.set.return_value = 12.1
        engine = Feedback(knob, CONFIG)
        engine.start()
        for now in (10, 12):
            engine.update(water_sample(now, adc=2050, pump=True), now, allow_write)
        knob.set.assert_called_once_with(502, 512, allow_write)

    def test_modes_do_not_replace_real_pump_status(self):
        self.assertEqual(rates(water_sample(1, rain=True, pump=True, mode="MANUAL"), CONFIG), (8, 4))
        self.assertEqual(rates(water_sample(1, pump=False, mode="AUTO"), CONFIG), (0, 0))

    def test_switch_heartbeat_does_not_require_same_serial_sample_as_uia(self):
        config_path = Mock()
        config_path.is_file.return_value = False
        remote = CloudControl(config_path, Event())
        remote.available = True
        knob = Mock()
        knob.get.return_value = 0
        knob.switches.return_value = (1, [Mock(CurrentToggleState=0), Mock(CurrentToggleState=1)])
        engine = Feedback(knob, CONFIG)
        remote.drive(engine, water_sample(10, mode="AUTO"), 10, allow_write, matches_adc)
        self.assertTrue(remote.status["switches"])
        knob.switches.side_effect = TargetUnavailable()
        remote.drive(engine, water_sample(11), 11, allow_write, matches_adc)
        self.assertTrue(remote.status["switches"])
        remote.drive(engine, water_sample(13), 13, allow_write, matches_adc)
        self.assertFalse(remote.status["switches"])
        knob.switches.side_effect = None
        remote.drive(engine, water_sample(14), 14, allow_write, matches_adc)
        self.assertTrue(remote.status["switches"])
        remote.drive(engine, None, 15, allow_write, matches_adc)
        self.assertFalse(remote.status["switches"])

    def test_switch_write_still_requires_matching_serial_state(self):
        knob = Mock()
        switch = Mock(CurrentToggleState=1)
        knob.switches.return_value = (1, [switch])
        with self.assertRaises(TargetUnavailable):
            WokwiPotentiometer.toggle(knob, 0, False, allow_write)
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
        self.assertEqual(WokwiPotentiometer.switches(knob), (1, (
            rain.GetCurrentPattern.return_value.QueryInterface.return_value,
            mode.GetCurrentPattern.return_value.QueryInterface.return_value,
        )))
        knob._simulator.return_value.FindAll.return_value.GetElement.side_effect = [mode, rain]
        parent.side_effect = [Mock(CurrentAutomationId="mode1"), Mock(CurrentAutomationId="mode1")]
        with self.assertRaisesRegex(TargetUnavailable, "Duplicate"):
            WokwiPotentiometer.switches(knob)

    @patch("cloud_control.time.monotonic", return_value=12.5)
    def test_cloud_rain_waits_for_in_flight_automatic_adc(self, _clock):
        config_path = Mock()
        config_path.is_file.return_value = False
        remote = CloudControl(config_path, Event())
        remote.available, remote.next_probe, remote.last_contact = True, 30, 10
        remote.commands.put_nowait(({"reqId": "test-rain", "cmd": "SET_RAIN", "value": True}, 20))
        knob = Mock()
        knob.toggle.return_value = 12.5
        engine = Feedback(knob, CONFIG)
        engine.start()
        engine.pending = (41, 10)
        remote.drive(engine, water_sample(11), 11, allow_write, matches_adc)
        remote.drive(engine, water_sample(12, adc=164), 12, allow_write, matches_adc)
        knob.toggle.assert_not_called()
        remote.drive(engine, water_sample(12.4, adc=164), 12.5, allow_write, matches_adc)
        knob.toggle.assert_called_once()
        self.assertIsNone(remote.result)
        remote.drive(engine, water_sample(13, adc=164, rain=True), 13, allow_write, matches_adc)
        self.assertEqual(remote.result["status"], "APPLIED")
        self.assertTrue(remote.result["observed"]["rain"])

if __name__ == "__main__":
    unittest.main()
