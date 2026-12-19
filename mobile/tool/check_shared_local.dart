// Run only against a dedicated QA runtime without Telegram or attached hardware.
import 'dart:convert';
import 'dart:io';
import 'package:floodmonitor/iot_client.dart';
import 'package:http/http.dart' as http;

void check(bool ok, String message) {
  if (!ok) throw StateError(message);
  stdout.writeln(message);
}

Future<void> main(List<String> args) async {
  if (!localDemo || args.length != 2 || args[0] != '--isolated-qa') {
    throw ArgumentError(
      'Requires IOT_LOCAL_DEMO and --isolated-qa <QA directory>',
    );
  }
  final dir = args[1];
  if (File('$dir/telegram.local.json').existsSync()) {
    throw StateError('Refusing a runtime configured for Telegram');
  }
  final users = jsonDecode(
    await File('$dir/local-accounts.json').readAsString(),
  );
  final origin = parseOrigin(localGateway);
  Api mobile(String user) => Api(origin, user, users[user] as String);
  var phone = mobile('operator');
  final observer = mobile('viewer');
  final browser = http.Client();
  try {
    check(!(await phone.read()).online, 'Isolated LIVE offline');
    const headers = {
      'Content-Type': 'application/json',
      'Origin': 'http://localhost:5173',
    };
    final login = await browser.post(
      origin.resolve('/api/auth/login'),
      headers: headers,
      body: jsonEncode({'username': 'operator', 'password': users['operator']}),
    );
    check(login.statusCode == 200, 'Web session authenticated');
    final session = {
      ...headers,
      'Cookie': login.headers['set-cookie']!.split(';').first,
      'X-Iot-Csrf': jsonDecode(login.body)['csrf'] as String,
    };
    Future<Json> web([String? cmd, Object? value]) async {
      final url = origin.resolve('/api/iot/demo');
      final r = cmd == null
          ? await browser.get(url, headers: session)
          : await browser.post(
              url,
              headers: session,
              body: jsonEncode({'cmd': cmd, 'value': value}),
            );
      if (r.statusCode != 200) throw StateError('Web HTTP ${r.statusCode}');
      return jsonDecode(r.body) as Json;
    }

    await Future<void>.delayed(const Duration(milliseconds: 600));
    await web('SET_MODE', 'MANUAL');
    await Future<void>.delayed(const Duration(milliseconds: 600));
    await web('SET_HEIGHT_CM', 60);
    final atLip = (await phone.readDemo())['metricsV2'];
    check(
      atLip['floodState'] == 'SUMP_FULL' && atLip['basementFloodDepthCm'] == 0,
      'Web -> Dart API 60 cm, floor dry',
    );
    await Future<void>.delayed(const Duration(milliseconds: 600));
    await phone.editDemo('SET_HEIGHT_CM', 61);
    final flooded = (await web())['metricsV2'];
    check(
      flooded['floodState'] == 'FLOOR_FLOODED' &&
          flooded['basementFloodDepthCm'] == 1,
      'Dart API -> Web 61 cm, floor 1 cm',
    );
    await Future<void>.delayed(const Duration(milliseconds: 600));
    await web('SET_PUMP', true);
    check(
      (await phone.readDemo())['pumpState'] == true,
      'Web -> Dart API relay ON',
    );
    phone.close();
    phone = mobile('operator');
    check(
      (await phone.readDemo())['pumpState'] == true,
      'Dart API reopened with shared state',
    );
    await Future<void>.delayed(const Duration(milliseconds: 600));
    await phone.editDemo('SET_PUMP', false);
    check((await web())['pumpState'] == false, 'Dart API -> Web relay OFF');
    var code = 0;
    try {
      await Future<void>.delayed(const Duration(milliseconds: 600));
      await observer.editDemo('SET_HEIGHT_CM', 90);
    } on ApiError catch (e) {
      code = e.code;
    }
    check(code == 403, 'Dart viewer rejected (403)');
    check(!(await observer.read()).online, 'LIVE still offline');
  } finally {
    phone.close();
    observer.close();
    browser.close();
  }
}
