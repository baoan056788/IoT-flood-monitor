import 'package:floodmonitor/iot_client.dart';
import 'package:floodmonitor/main.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';

Snapshot device({
  required String mode,
  bool online = true,
  String role = 'operator',
}) => Snapshot({
  'online': online,
  'role': role,
  'telemetry': {
    'mode': mode,
    'autoStrategy': 'HYSTERESIS',
    'thresholds': {'pumpOnThreshold': 70, 'pumpOffThreshold': 40},
  },
});

void main() {
  test(
    'LIVE command gates require fresh data, operator role and physical mode',
    () {
      expect(device(mode: 'MANUAL').allows('PUMP_ON'), isTrue);
      expect(device(mode: 'AUTO').allows('PUMP_ON'), isFalse);
      expect(device(mode: 'AUTO').allows('SET_THRESHOLDS'), isTrue);
      expect(device(mode: 'MANUAL').allows('SET_THRESHOLDS'), isFalse);
      expect(device(mode: 'MANUAL', online: false).allows('PUMP_ON'), isFalse);
      expect(device(mode: 'MANUAL', role: 'viewer').allows('PUMP_ON'), isFalse);
    },
  );
  test('requires HTTPS and ordered integer thresholds', () {
    expect(() => parseOrigin('http://localhost'), throwsFormatException);
    expect(() => parseOrigin('https://user@localhost'), throwsFormatException);
    expect(parseOrigin('https://example.com').host, 'example.com');
    expect(validPair(70, 40), isTrue);
    expect(validPair(40, 70), isFalse);
    expect(validPair(70, -1), isFalse);
    expect(validPair(90, 80), isTrue);
    expect(validPair(95, 40), isFalse);
    expect(validPair(70, 24), isFalse);
    expect(validPair(70, 65), isFalse);
  });
  for (final width in [320.0, 390.0, 430.0]) {
    testWidgets('V2 SUMP_FULL, FLOOR_FLOODED and fault at $width dp', (tester) async {
      tester.view.physicalSize = Size(width, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      Future<void> show(String state, int? cm) async {
        await tester.pumpWidget(MaterialApp(home: Scaffold(body: LevelCard(
          status: 'pending', demoMode: true,
          data: {
            'schemaVersion': 2, 'water': cm == null ? null : 100,
            'waterHeightCm': cm, 'basementFloodDepthCm': cm==null?null:cm-60,
            'sensorStatus': cm==null?'STALE':'OK',
            'pumpSafetyStatus': cm==null?'SENSOR_LOCK':'READY',
            'floodState': state,
            'dangerLatched': cm == null, 'floorWet': cm == null, 'highWet': true,
          },
        ))));
        expect(tester.takeException(), isNull);
      }
      await show('SUMP_FULL', 60);
      expect(find.text('Hố thu đầy'), findsOneWidget);
      expect(find.textContaining('835–2501 L'), findsOneWidget);
      await show('FLOOR_FLOODED', 61);
      expect(find.textContaining('Ngập sàn 1.0 cm'), findsOneWidget);
      await show('SENSOR_FAULT', null);
      expect(find.text('Lỗi cảm biến'), findsOneWidget);
      expect(find.text('Tiếp điểm sàn ướt'), findsOneWidget);
      expect(find.text('Giữ cảnh báo nguy hiểm'), findsOneWidget);
      expect(find.textContaining('STALE'), findsOneWidget);
      expect(find.byType(LinearProgressIndicator), findsNothing);
    });
    testWidgets('Home, History and Settings fit a $width dp viewport', (
      tester,
    ) async {
      tester.view.physicalSize = Size(width, 844);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(const FloodApp());
      expect(find.text('IoT Chống Ngập'), findsOneWidget);
      expect(find.text('Chưa đăng nhập'), findsWidgets);
      expect(find.text('Giám sát LIVE'), findsOneWidget);
      await tester.tap(find.text('Lịch sử'));
      await tester.pumpAndSettle();
      expect(find.text('Đăng nhập để xem lịch sử LIVE.'), findsOneWidget);
      await tester.tap(find.text('Cài đặt'));
      await tester.pumpAndSettle();
      expect(find.text('Tài khoản'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
    });
  }
}
