import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;

typedef Json = Map<String, dynamic>;

const localDemo = bool.fromEnvironment('IOT_LOCAL_DEMO');
const localGateway = 'http://127.0.0.1:8092';

Uri parseOrigin(String value) {
  final uri = Uri.parse(value.trim());
  if (localDemo) {
    if (uri.toString() != localGateway && uri.toString() != '$localGateway/') {
      throw const FormatException('Bản Local dùng Gateway qua ADB reverse.');
    }
    return Uri.parse(localGateway);
  }
  if (uri.scheme != 'https' ||
      uri.host.isEmpty ||
      uri.userInfo.isNotEmpty ||
      uri.hasQuery ||
      uri.hasFragment ||
      (uri.path.isNotEmpty && uri.path != '/')) {
    throw const FormatException('Nhập địa chỉ HTTPS gốc.');
  }
  return uri.replace(path: '');
}

bool validPair(int? on, int? off) =>
    on != null && off != null && off >= 25 && on-off >= 10 && on <= 90;

class Snapshot {
  Snapshot(this.json);
  final Json json;
  bool get online => json['online'] == true && json['telemetry'] is Json;
  Json get data => online ? json['telemetry'] as Json : {};
  Json get confirmed => json['confirmedThresholds'] as Json? ?? {};
  List<Json> get history =>
      online ? (json['history'] as List? ?? []).whereType<Json>().toList() : [];

  bool allows(String cmd) {
    if (!online || json['role'] != 'operator') return false;
    if (cmd == 'PUMP_ON' || cmd == 'PUMP_OFF') return data['mode'] == 'MANUAL';
    if (data['mode'] != 'AUTO' ||
        !['HYSTERESIS', 'DRAIN'].contains(data['autoStrategy'])) {
      return false;
    }
    if (cmd == 'SET_STRATEGY') return true;
    final pair = data['thresholds'];
    return cmd == 'SET_THRESHOLDS' &&
        data['autoStrategy'] == 'HYSTERESIS' &&
        pair is Json &&
        validPair(
          pair['pumpOnThreshold'] as int?,
          pair['pumpOffThreshold'] as int?,
        );
  }

  Json get environment => json['environment'] as Json? ?? {};
  bool get canEditEnvironment =>
      online && json['role'] == 'operator' && environment['ready'] == true;
}

class Api {
  Api(this.origin, this.user, this.password, {http.Client? client})
    : httpClient = client ?? http.Client();
  final Uri origin;
  final String user, password;
  final http.Client httpClient;
  Map<String, String> get headers => {
    'Authorization': 'Basic ${base64Encode(utf8.encode('$user:$password'))}',
  };

  Future<Json> request(
    String method,
    String path, {
    Map<String, String>? query,
    Map<String, String> extraHeaders = const {},
    Json? body,
  }) async {
    final req =
        http.Request(method, origin.replace(path: path, queryParameters: query))
          ..headers.addAll(headers)
          ..headers.addAll(extraHeaders)
          ..followRedirects = false;
    if (body != null) {
      req.headers['Content-Type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    final res = await httpClient
        .send(req)
        .then(http.Response.fromStream)
        .timeout(const Duration(seconds: 5));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiError(res.statusCode);
    }
    return jsonDecode(utf8.decode(res.bodyBytes)) as Json;
  }

  Future<Snapshot> read() async =>
      Snapshot(await request('GET', '/api/iot/state'));

  Future<Json> history(String kind, Map<String, String> query) =>
      request('GET', '/api/iot/history/$kind', query: query);

  Future<Json> telegram() => request('GET', '/api/iot/notifications/settings');

  Future<Json> readDemo() => request('GET', '/api/iot/demo');

  Future<Json> editDemo(String cmd, [Object? value]) =>
      request('POST', '/api/iot/demo', body: {'cmd': cmd, 'value': ?value});

  Future<Json> editEnvironment(String cmd, Object value) => confirmCommand(
    '/api/iot/environment',
    {'cmd': cmd, 'value': value},
    const Duration(seconds: 16),
    const ['PENDING', 'RUNNING'],
  );

  Future<Json> updateTelegram(Json current, bool enabled, {bool? demo}) =>
      request(
        'PUT',
        '/api/iot/notifications/settings',
        extraHeaders: {'X-CSRF-Token': current['csrfToken'] as String},
        body: {
          'revision': current['revision'],
          'demoEnabled': demo ?? current['demoEnabled'],
          'enabled': enabled,
        },
      );

  Future<Json> send(String cmd, Json options) => confirmCommand(
    '/api/iot/command',
    {'cmd': cmd, ...options},
    const Duration(seconds: 8),
    const ['PENDING', 'SENT'],
  );

  Future<Json> confirmCommand(
    String path,
    Json options,
    Duration timeout,
    List<String> pending,
  ) async {
    final random = Random.secure();
    final id = base64UrlEncode(List.generate(18, (_) => random.nextInt(256)));
    var result = await request('POST', path, body: {'reqId': id, ...options});
    final timer = Stopwatch()..start();
    while (pending.contains(result['status']) && timer.elapsed < timeout) {
      await Future<void>.delayed(const Duration(milliseconds: 350));
      result = await request('GET', path, query: {'id': id});
    }
    return pending.contains(result['status']) ? {'status': 'TIMEOUT'} : result;
  }

  void close() => httpClient.close();
}

class ApiError implements Exception {
  const ApiError(this.code);
  final int code;
}
