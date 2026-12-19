import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'history_view.dart';
import 'iot_client.dart';

void main() => runApp(const FloodApp());

const defaultOrigin = localDemo ? localGateway : String.fromEnvironment(
  'IOT_ORIGIN',
  defaultValue: 'https://gateway.example.invalid',
);
const surface = Color(0xffedf4fd);
const header = Color(0xff06477f);

class FloodApp extends StatelessWidget {
  const FloodApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'IoT Chống Ngập',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: inkBlue),
      scaffoldBackgroundColor: surface,
      appBarTheme: const AppBarTheme(
        backgroundColor: header,
        foregroundColor: Colors.white,
        toolbarHeight: 48,
        titleTextStyle: TextStyle(
          fontSize: 18,
          fontWeight: FontWeight.w700,
          color: Colors.white,
        ),
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: 1,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(15)),
      ),
      navigationBarTheme: const NavigationBarThemeData(
        height: 56,
        backgroundColor: Color(0xfff5f8fe),
        indicatorColor: Color(0xffd9eaff),
      ),
      inputDecorationTheme: const InputDecorationTheme(
        border: OutlineInputBorder(),
      ),
    ),
    home: const Dashboard(),
  );
}

class Dashboard extends StatefulWidget {
  const Dashboard({super.key});
  @override
  State<Dashboard> createState() => _DashboardState();
}

class _DashboardState extends State<Dashboard> {
  final storage = const FlutterSecureStorage();
  Api? api;
  Snapshot? snapshot;
  Json? telegram, chart, demoState;
  Timer? timer, historyTimer;
  String host = defaultOrigin, status = 'Chưa đăng nhập';
  String? commandStatus, telegramError, chartError, environmentFeedback;
  bool pumpFeedback = false;
  String homePeriod = '60m';
  int page = 0, chartRequest = 0;
  bool fetching = false, sending = false, changingTelegram = false, auto = true;
  bool demoMode = false;
  double? waterDraft, rainDraft;
  int demoRevision = 0;

  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 2), (_) => refresh());
    historyTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (page == 0) unawaited(refreshChart());
      unawaited(refreshTelegram());
    });
    unawaited(restore());
  }

  @override
  void dispose() {
    timer?.cancel();
    historyTimer?.cancel();
    api?.close();
    super.dispose();
  }

  Future<void> restore() async {
    try {
      final savedHost = await storage.read(key: 'iot.origin');
      final savedUser = await storage.read(key: 'iot.user');
      final savedPassword = await storage.read(key: 'iot.password');
      final savedAuto = await storage.read(key: 'iot.autoconnect');
      if (!mounted) return;
      setState(() {
        host = savedHost ?? defaultOrigin;
        auto = savedAuto != 'false';
      });
      if (auto && savedUser != null && savedPassword != null && api == null) {
        connect(Api(parseOrigin(host), savedUser, savedPassword));
      }
    } catch (_) {
      if (mounted) setState(() => status = 'Đăng nhập để kết nối máy chủ');
    }
  }

  void connect(Api server, [Snapshot? initial]) {
    api?.close();
    setState(() {
      api = server;
      host = server.origin.toString();
      snapshot = initial;
      status = initial == null ? 'Đang kết nối…' : 'Máy chủ đã kết nối';
      telegram = null;
      chart = null;
      demoState = null;
      commandStatus = null;
      telegramError = null;
    });
    unawaited(refresh());
    unawaited(refreshChart());
    unawaited(refreshTelegram());
  }

  Future<void> refresh() async {
    final server = api;
    if (server == null || fetching) return;
    fetching = true;
    try {
      final value = await server.read();
      if (mounted && api == server) {
        setState(() {
          snapshot = value;
          status = 'Máy chủ đã kết nối';
        });
      }
    } catch (error) {
      if (mounted && api == server) {
        setState(() {
          snapshot = null;
          status = error is ApiError && [401, 403].contains(error.code)
              ? 'Tài khoản không hợp lệ'
              : 'Mất kết nối máy chủ';
        });
      }
    } finally {
      fetching = false;
    }
    if (demoMode) await refreshDemo(server);
  }

  Future<void> refreshDemo(Api server) async {
    final revision = demoRevision;
    Json? value;
    try {
      value = await server.readDemo();
    } catch (_) {
      // Preserve the LIVE connection and disable DEMO controls on API failure.
    }
    if (mounted &&
        api == server &&
        demoMode &&
        revision == demoRevision &&
        !sending) {
      setState(() => demoState = value);
    }
  }

  Future<void> changeSource(bool demo) async {
    if (demo == demoMode || sending) return;
    setState(() {
      demoMode = demo;
      demoRevision++;
      commandStatus = environmentFeedback = null;
      waterDraft = rainDraft = null;
    });
    final server = api;
    if (server == null || !demo) return;
    await refreshDemo(server);
    if (mounted &&
        api == server &&
        demoMode &&
        demoState?['active'] == false &&
        snapshot?.json['role'] == 'operator') {
      await changeEnvironment('JOIN');
    }
  }

  Future<bool> changeEnvironment(String cmd, [Object? value]) async {
    final server = api;
    final demo = demoMode;
    if (server == null ||
        sending ||
        snapshot?.json['role'] != 'operator' ||
        (!demo && (snapshot?.canEditEnvironment != true || value == null))) {
      return false;
    }
    setState(() {
      sending = true;
      demoRevision++;
      waterDraft = rainDraft = null;
      environmentFeedback = demo
          ? 'Đang cập nhật DEMO…'
          : 'Đang chờ ESP32 xác nhận qua Serial…';
    });
    try {
      final result = demo
          ? await server.editDemo(cmd, value)
          : await server.editEnvironment(cmd, value!);
      if (!mounted || api != server) return false;
      final applied = demo || result['status'] == 'APPLIED';
      setState(() {
        if (demo) demoState = result;
        environmentFeedback = demo
            ? null
            : applied
            ? 'ESP32 đã xác nhận qua Serial'
            : 'ESP32 chưa xác nhận thao tác';
      });
      return applied;
    } catch (_) {
      if (mounted && api == server) {
        setState(() => environmentFeedback = 'Chưa áp dụng được. Hãy thử lại.');
      }
      return false;
    } finally {
      if (mounted && api == server) {
        setState(() => sending = false);
        unawaited(refresh());
      }
    }
  }

  Future<void> configure() async {
    final result = await Navigator.of(context).push<(Api, Snapshot)>(
      MaterialPageRoute(
        builder: (_) => LoginScreen(initial: host, username: api?.user ?? ''),
      ),
    );
    if (result == null || !mounted) return;
    final (server, initial) = result;
    connect(server, initial);
    try {
      await storage.write(key: 'iot.origin', value: host);
      await storage.write(key: 'iot.user', value: server.user);
      await storage.write(key: 'iot.password', value: server.password);
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Chưa lưu được đăng nhập trên thiết bị.'),
          ),
        );
      }
    }
  }

  Future<void> logout() async {
    api?.close();
    ++chartRequest;
    setState(() {
      api = null;
      snapshot = null;
      status = 'Chưa đăng nhập';
      chart = null;
      telegram = null;
      telegramError = null;
      commandStatus = null;
    });
    try {
      await storage.delete(key: 'iot.user');
      await storage.delete(key: 'iot.password');
      await WebViewCookieManager().clearCookies();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Chưa xóa được toàn bộ phiên đã lưu.')),
        );
      }
    }
  }

  Future<void> refreshChart() async {
    final server = api;
    final id = ++chartRequest;
    if (server == null) return;
    try {
      final data = await server.history('statistics', {'period': homePeriod});
      if (mounted && api == server && id == chartRequest) {
        setState(() {
          chart = data;
          chartError = null;
        });
      }
    } catch (_) {
      if (mounted && api == server && id == chartRequest) {
        setState(() => chartError = 'Chưa tải được biểu đồ LIVE.');
      }
    }
  }

  Future<void> refreshTelegram() async {
    final server = api;
    if (server == null ||
        changingTelegram ||
        snapshot?.json['role'] != 'operator') {
      return;
    }
    try {
      final result = await server.telegram();
      if (mounted && api == server && !changingTelegram) {
        setState(() {
          telegram = result;
          telegramError = null;
        });
      }
    } catch (_) {
      if (mounted && api == server && !changingTelegram) {
        setState(() => telegramError = 'Không đọc được trạng thái Telegram.');
      }
    }
  }

  Future<void> setTelegram(bool value) async {
    final server = api;
    final current = telegram;
    if (server == null || current == null || changingTelegram) return;
    setState(() {
      changingTelegram = true;
      telegramError = null;
    });
    try {
      final updated = await server.updateTelegram(
        current,
        demoMode ? current['enabled'] == true : value,
        demo: demoMode ? value : null,
      );
      if (mounted && server == api) setState(() => telegram = updated);
    } catch (_) {
      if (mounted && server == api) {
        setState(
          () => telegramError = 'Chưa lưu được cảnh báo. Kiểm tra rồi thử lại.',
        );
      }
    } finally {
      if (mounted) setState(() => changingTelegram = false);
    }
  }

  Future<bool> send(String cmd, [Json options = const {}]) async {
    final server = api;
    if (server == null || snapshot?.allows(cmd) != true || sending) {
      return false;
    }
    setState(() {
      sending = true;
      pumpFeedback = cmd == 'PUMP_ON' || cmd == 'PUMP_OFF';
      commandStatus = 'Đang chờ ACK từ ESP32…';
    });
    try {
      final answer = await server.send(cmd, options);
      if (!mounted || server != api) return false;
      final applied = answer['status'] == 'APPLIED';
      setState(
        () => commandStatus = applied
            ? 'ESP32 đã xác nhận áp dụng'
            : 'Chưa áp dụng · ${answer['reason'] ?? answer['status']}',
      );
      return applied;
    } catch (_) {
      if (mounted && server == api) {
        setState(
          () => commandStatus = 'Chưa xác nhận được lệnh. Kiểm tra LIVE.',
        );
      }
      return false;
    } finally {
      if (mounted) {
        setState(() => sending = false);
        unawaited(refresh());
      }
    }
  }

  Widget telegramCard() => compactSwitch(
    title: demoMode ? 'Telegram khi chạy DEMO' : 'Cảnh báo Telegram',
    icon: Icons.send_outlined,
    detail:
        telegramError ??
        (telegram == null
            ? (snapshot?.json['role'] == 'viewer'
                  ? 'Cần quyền Operator để cấu hình.'
                  : 'Chờ cấu hình từ máy chủ.')
            : demoMode && telegram?['enabled'] != true
            ? 'Cần bật cảnh báo Telegram ở LIVE.'
            : null),
    value: telegram?[demoMode ? 'demoEnabled' : 'enabled'] == true,
    onChanged:
        telegram != null &&
            snapshot?.json['role'] == 'operator' &&
            (!demoMode || telegram?['enabled'] == true) &&
            !changingTelegram
        ? setTelegram
        : null,
  );

  Widget compactSwitch({
    required String title,
    required IconData icon,
    required bool value,
    required ValueChanged<bool>? onChanged,
    String? detail,
  }) => Card(
    margin: const EdgeInsets.only(bottom: 7),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 2),
      child: Row(
        children: [
          Icon(icon, size: 23, color: inkBlue),
          const SizedBox(width: 9),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (detail != null)
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      detail,
                      style: const TextStyle(
                        fontSize: 10,
                        color: Color(0xff4d6072),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          Semantics(
            label: title,
            child: Switch(value: value, onChanged: onChanged),
          ),
        ],
      ),
    ),
  );

  Widget home() {
    final demo = demoState?['active'] == true
        ? demoState!
        : const <String, dynamic>{};
    final data = demoMode
        ? <String, dynamic>{
            ...?demo['metricsV2'] as Json?,
            'water': demo['waterLevel'],
            'mode': demo['controlMode'],
            'pump': demo['pumpState'],
            'rain': demo['rainEnabled'],
            'autoStrategy': demo['autoStrategy'],
          }
        : snapshot?.data ?? {};
    final pair = demoMode
        ? demo['thresholds'] as Json? ?? {}
        : snapshot?.confirmed ?? {};
    final operator = snapshot?.json['role'] == 'operator';
    final demoEdit = operator && demo.isNotEmpty;
    final pump = demoMode
        ? demoEdit && data['mode'] == 'MANUAL'
        : snapshot?.allows(data['pump'] == true ? 'PUMP_OFF' : 'PUMP_ON') ==
              true;
    final selectStrategy = demoMode
        ? demoEdit
        : snapshot?.allows('SET_STRATEGY') == true;
    final strategy = data['autoStrategy'];
    final demoSamples = rows(demo['history'])
        .map(
          (point) => <String, dynamic>{
            'at': ((point['time'] as num) * 1000).round(),
            'meanWater': point['level'],
          },
        )
        .toList();
    return RefreshIndicator(
      onRefresh: () async {
        await refresh();
        await refreshChart();
        await refreshTelegram();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(14, 8, 14, 10),
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 5),
            child: SegmentedButton<bool>(
              segments: const [
                ButtonSegment(value: false, label: Text('LIVE')),
                ButtonSegment(value: true, label: Text('DEMO')),
              ],
              selected: {demoMode},
              showSelectedIcon: false,
              onSelectionChanged: sending
                  ? null
                  : (choice) => changeSource(choice.single),
            ),
          ),
          LevelCard(
            data: data,
            demoMode: demoMode,
            status: status,
            onLogin: api == null ? configure : null,
          ),
          Panel(
            title: 'Biểu đồ mực nước',
            icon: Icons.show_chart,
            trailing: demoMode
                ? const Text(
                    'Thời gian mô phỏng',
                    style: TextStyle(fontSize: 11),
                  )
                : PeriodPicker(homePeriod, (v) {
                    setState(() {
                      homePeriod = v;
                      chart = null;
                      chartError = null;
                    });
                    unawaited(refreshChart());
                  }, compact: true),
            child: Column(
              children: [
                if (!demoMode && chartError != null)
                  TextButton(
                    onPressed: refreshChart,
                    child: Text('$chartError Thử lại'),
                  ),
                Trend(
                  demoMode ? demoSamples : rows(chart?['buckets']),
                  const [Series('meanWater', 'Mực nước trung bình', inkBlue)],
                  upper: 100,
                  unit: '%',
                  daily: !demoMode && ['7d', '30d'].contains(homePeriod),
                  height: 94,
                  showLegend: false,
                  fill: true,
                  references: {
                    100: warning,
                    if (pair['pumpOnThreshold'] is num &&
                        strategy == 'HYSTERESIS')
                      (pair['pumpOnThreshold'] as num).toDouble(): warning,
                    if (pair['pumpOffThreshold'] is num &&
                        strategy == 'HYSTERESIS')
                      (pair['pumpOffThreshold'] as num).toDouble(): normal,
                  },
                ),
              ],
            ),
          ),
          environmentPanel(data, demo, demoEdit),
          compactSwitch(
            title: 'Điều khiển bơm',
            icon: Icons.settings_input_component_outlined,
            detail: demoMode
                ? !operator
                      ? 'Cần quyền Operator.'
                      : !pump
                      ? 'Chọn Manual trong Môi trường.'
                      : 'Đang Manual.'
                : snapshot?.online != true
                ? 'Cần dữ liệu LIVE mới.'
                : snapshot?.json['role'] != 'operator'
                ? 'Cần quyền Operator.'
                : !pump
                ? 'Chọn Manual trong Môi trường hoặc gạt GPIO25 trên Wokwi.'
                : pumpFeedback
                ? commandStatus ?? 'Đang Manual.'
                : 'Đang Manual.',
            value: data['pump'] == true,
            onChanged: pump && !sending
                ? (on) => demoMode
                      ? changeEnvironment('SET_PUMP', on)
                      : send(on ? 'PUMP_ON' : 'PUMP_OFF')
                : null,
          ),
          ThresholdPanel(
            key: ValueKey(demoMode),
            pair: pair,
            strategy: strategy,
            selectStrategy: selectStrategy && !sending
                ? (key) => demoMode
                      ? changeEnvironment('SET_STRATEGY', key)
                      : send('SET_STRATEGY', {'autoStrategy': key})
                : null,
            enabled:
                !sending &&
                (demoMode
                    ? demoEdit && strategy == 'HYSTERESIS'
                    : snapshot?.allows('SET_THRESHOLDS') == true),
            save: (on, off) {
              final pair = {'pumpOnThreshold': on, 'pumpOffThreshold': off};
              return demoMode
                  ? changeEnvironment('SET_THRESHOLDS', pair)
                  : send('SET_THRESHOLDS', {'thresholds': pair});
            },
          ),
          if (commandStatus != null && !pumpFeedback)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Semantics(
                liveRegion: true,
                child: Text(
                  commandStatus!,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            ),
          telegramCard(),
        ],
      ),
    );
  }

  Widget environmentPanel(Json data, Json demo, bool demoEdit) {
    final environment = snapshot?.environment ?? {};
    final edit =
        !sending &&
        (demoMode ? demoEdit : snapshot?.canEditEnvironment == true);
    final switches = edit && (demoMode || environment['switches'] == true);
    final condition = demoMode
        ? demo.isEmpty
              ? 'Chưa có phiên DEMO chung'
              : null
        : environment['connected'] != true
        ? 'Controller mất kết nối'
        : environment['ready'] != true
        ? 'Controller đang chờ thiết bị'
        : environment['switches'] != true
        ? 'Công tắc Wokwi chưa sẵn sàng'
        : switch (environment['status']) {
            'AUTOMATIC' => 'Mô phỏng tự động',
            'MANUAL' => 'Điều chỉnh thủ công',
            _ => 'Controller tạm dừng',
          };
    final water = waterDraft ?? (data['waterHeightCm'] as num?)?.toDouble();
    final rain = rainDraft ?? (demo['rainPercent'] as num?)?.toDouble() ?? 0;
    Widget level(
      String label,
      double? value,
      ValueChanged<double>? draft,
      ValueChanged<double>? save,
    ) => Row(
      children: [
        SizedBox(
          width: 75,
          child: Text(label, style: const TextStyle(fontSize: 12)),
        ),
        Expanded(
          child: Slider(
            value: (value ?? 0).clamp(0, label.contains('cm') ? 125 : 100).toDouble(),
            max: label.contains('cm') ? 125 : 100,
            divisions: label.contains('cm') ? 125 : 100,
            onChanged: draft,
            onChangeEnd: save,
            label: value?.round().toString(),
          ),
        ),
        SizedBox(
          width: 40,
          child: Text(
            value == null ? '—' : '${value.round()}${label.contains('cm') ? '' : '%'}',
            textAlign: TextAlign.right,
          ),
        ),
      ],
    );
    return Panel(
      title: demoMode ? 'Môi trường DEMO' : 'Môi trường Wokwi',
      icon: Icons.tune,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (demoMode && demo.isEmpty && snapshot?.json['role'] == 'operator')
            TextButton(
              onPressed: sending ? null : () => changeEnvironment('JOIN'),
              child: const Text('Tham gia DEMO'),
            ),
          if ((!demoMode && environment['ready'] != true
                  ? condition
                  : environmentFeedback ?? condition)
              case final note?)
            Semantics(
              liveRegion: true,
              child: Text(note, style: const TextStyle(fontSize: 11)),
            ),
          level(
            'Từ đáy (cm)',
            water,
            edit ? (v) => setState(() => waterDraft = v) : null,
            edit ? (v) => changeEnvironment('SET_HEIGHT_CM', v) : null,
          ),
          Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('Mưa'),
                  Switch(
                    value: data['rain'] == true,
                    onChanged: switches
                        ? (v) => changeEnvironment(
                            'SET_RAIN',
                            demoMode ? (v ? 80 : 0) : v,
                          )
                        : null,
                  ),
                ],
              ),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'AUTO', label: Text('Auto')),
                  ButtonSegment(value: 'MANUAL', label: Text('Manual')),
                ],
                selected: {if (data['mode'] case final String mode) mode},
                emptySelectionAllowed: true,
                showSelectedIcon: false,
                onSelectionChanged: switches
                    ? (v) {
                        if (v.isNotEmpty) {
                          changeEnvironment('SET_MODE', v.single);
                        }
                      }
                    : null,
              ),
            ],
          ),
          if (demoMode)
            level(
              'Cường độ',
              rain,
              edit ? (v) => setState(() => rainDraft = v) : null,
              edit ? (v) => changeEnvironment('SET_RAIN', v) : null,
            ),
        ],
      ),
    );
  }

  Widget settings() => ListView(
    padding: const EdgeInsets.all(12),
    children: [
      Panel(
        title: 'Tài khoản',
        child: Column(
          children: [
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.account_circle_outlined),
              title: Text(api?.user ?? 'Chưa đăng nhập'),
              subtitle: Text(
                snapshot?.json['role'] == 'operator'
                    ? 'Operator · Điều hành'
                    : snapshot?.json['role'] == 'viewer'
                    ? 'Viewer · Chỉ xem'
                    : status,
              ),
              trailing: TextButton(
                onPressed: api == null ? configure : logout,
                child: Text(api == null ? 'Đăng nhập' : 'Đăng xuất'),
              ),
            ),
          ],
        ),
      ),
      Panel(
        title: 'Kết nối hệ thống',
        child: Column(
          children: [
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.link),
              title: const Text('Địa chỉ máy chủ'),
              subtitle: Text(host),
              trailing: const Icon(Icons.chevron_right),
              onTap: configure,
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.verified_user_outlined),
              title: const Text('Kiểm tra HTTPS/API'),
              subtitle: Text(status),
              onTap: api == null ? configure : refresh,
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.sensors),
              title: const Text('Trạng thái ESP32'),
              subtitle: Text(
                snapshot?.online == true
                    ? 'ONLINE · Có dữ liệu mới'
                    : 'Chưa có mẫu LIVE mới',
              ),
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Tự kết nối khi mở ứng dụng'),
              value: auto,
              onChanged: (value) async {
                setState(() => auto = value);
                try {
                  await storage.write(key: 'iot.autoconnect', value: '$value');
                } catch (_) {
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Chưa lưu được tùy chọn.')),
                    );
                  }
                }
              },
            ),
          ],
        ),
      ),
      telegramCard(),
      const Panel(
        title: 'Thông tin hệ thống',
        child: Text(
          'IoT Chống Ngập · v1.1.1\nSmart Basement Digital Twin · HUIT · Nhóm 03',
        ),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('IoT Chống Ngập'),
      actions: [
        Padding(
          padding: const EdgeInsets.only(right: 15),
          child: Icon(
            snapshot?.online == true
                ? Icons.cloud_done_outlined
                : Icons.cloud_off_outlined,
            semanticLabel: snapshot?.online == true
                ? 'Thiết bị đang trực tuyến'
                : status,
          ),
        ),
      ],
    ),
    body: SafeArea(
      child: IndexedStack(
        index: page,
        children: [
          home(),
          HistoryView(api, active: page == 1),
          settings(),
        ],
      ),
    ),
    bottomNavigationBar: NavigationBar(
      selectedIndex: page,
      onDestinationSelected: (value) => setState(() => page = value),
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.home_outlined),
          selectedIcon: Icon(Icons.home),
          label: 'Trang chủ',
        ),
        NavigationDestination(icon: Icon(Icons.schedule), label: 'Lịch sử'),
        NavigationDestination(
          icon: Icon(Icons.settings_outlined),
          label: 'Cài đặt',
        ),
      ],
    ),
  );
}

class ThresholdPanel extends StatefulWidget {
  const ThresholdPanel({
    super.key,
    required this.pair,
    required this.strategy,
    required this.selectStrategy,
    required this.enabled,
    required this.save,
  });
  final Json pair;
  final String? strategy;
  final ValueChanged<String>? selectStrategy;
  final bool enabled;
  final Future<bool> Function(int, int) save;
  @override
  State<ThresholdPanel> createState() => _ThresholdPanelState();
}

class _ThresholdPanelState extends State<ThresholdPanel> {
  int? on, off;
  String? error;
  Future<void> apply(int a, int b) async {
    if (!validPair(a, b)) {
      setState(() => error = 'Tắt ≥25%, bật ≤90%, cách nhau ≥10 điểm %.');
      return;
    }
    final accepted = await widget.save(a, b);
    if (mounted && accepted) {
      setState(() {
        on = null;
        off = null;
        error = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final confirmedOn = widget.pair['pumpOnThreshold'] as int?;
    final confirmedOff = widget.pair['pumpOffThreshold'] as int?;
    final a = on ?? confirmedOn, b = off ?? confirmedOff;
    Widget threshold(
      IconData icon,
      String name,
      int? value,
      ValueChanged<int> change,
    ) => Row(
      children: [
        Icon(icon, color: inkBlue, size: 16),
        const SizedBox(width: 6),
        SizedBox(
          width: 64,
          child: Text(name, style: const TextStyle(fontSize: 11)),
        ),
        Expanded(
          child: Semantics(
            label: name,
            child: SliderTheme(
              data: SliderTheme.of(context).copyWith(
                trackHeight: 4,
                overlayShape: const RoundSliderOverlayShape(overlayRadius: 12),
                thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 7),
              ),
              child: Slider(
                value: (value ?? 0).toDouble(),
                max: 100,
                divisions: 100,
                label: value == null ? null : '$value%',
                onChanged: widget.enabled && value != null
                    ? (v) => change(v.round())
                    : null,
              ),
            ),
          ),
        ),
        Container(
          constraints: const BoxConstraints(minWidth: 40),
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          decoration: BoxDecoration(
            color: const Color(0xffe7f1fe),
            borderRadius: BorderRadius.circular(7),
          ),
          child: Text(
            percent(value),
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: inkBlue,
              fontWeight: FontWeight.w800,
              fontSize: 12,
            ),
          ),
        ),
      ],
    );
    final choices = Wrap(
      spacing: 4,
      runSpacing: 4,
      children: [
        for (final (key, label) in [
          ('HYSTERESIS', 'Hysteresis'),
          ('DRAIN', 'Auto Drain'),
        ])
          ChoiceChip(
            label: Text(
              label,
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w700,
                color: widget.strategy == key ? Colors.white : navy,
              ),
            ),
            selected: widget.strategy == key,
            showCheckmark: false,
            selectedColor: inkBlue,
            disabledColor: widget.strategy == key
                ? inkBlue
                : const Color(0xffeef1f8),
            backgroundColor: const Color(0xffeef1f8),
            side: BorderSide.none,
            labelPadding: const EdgeInsets.symmetric(horizontal: 4),
            visualDensity: VisualDensity.compact,
            materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
            onSelected: widget.selectStrategy != null && widget.strategy != key
                ? (_) => widget.selectStrategy!(key)
                : null,
          ),
      ],
    );
    return Panel(
      title: 'Chiến lược',
      icon: Icons.layers_outlined,
      trailing: choices,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Divider(height: 1),
          if (widget.strategy == 'DRAIN')
            const Padding(
              padding: EdgeInsets.only(top: 6),
              child: Text(
                'Bơm khi có nước, tắt khi hết nước.',
                style: TextStyle(fontSize: 11),
              ),
            )
          else ...[
            threshold(
              Icons.water_drop_outlined,
              'Ngưỡng bật',
              a,
              (value) => setState(() {
                on = value;
                error = null;
              }),
            ),
            threshold(
              Icons.water_drop_outlined,
              'Ngưỡng tắt',
              b,
              (value) => setState(() {
                off = value;
                error = null;
              }),
            ),
            if ((on != null || off != null) && confirmedOn != null)
              Text(
                'Đang áp dụng $confirmedOn% / $confirmedOff%',
                style: const TextStyle(fontSize: 10),
              ),
            if (error != null)
              Text(error!, style: const TextStyle(color: flood)),
            Row(
              children: [
                Expanded(
                  child: FilledButton(
                    onPressed:
                        widget.enabled &&
                            a != null &&
                            b != null &&
                            (on != null || off != null)
                        ? () => apply(a, b)
                        : null,
                    style: FilledButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      minimumSize: const Size(0, 33),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                    child: const Text(
                      'Lưu cấu hình',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 11),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: OutlinedButton(
                    onPressed: widget.enabled ? () => apply(70, 40) : null,
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      minimumSize: const Size(0, 33),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                    child: const Text(
                      'Khôi phục 70/40',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 11),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.initial, required this.username});
  final String initial, username;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  late final host = TextEditingController(text: widget.initial);
  late final user = TextEditingController(text: widget.username);
  final pass = TextEditingController();
  bool busy = false;
  String? error;
  @override
  void dispose() {
    host.dispose();
    user.dispose();
    pass.dispose();
    super.dispose();
  }

  Future<void> login() async {
    if (busy) return;
    Api? api;
    try {
      final uri = parseOrigin(host.text);
      if (user.text.trim().isEmpty ||
          user.text.contains(':') ||
          pass.text.isEmpty) {
        throw const FormatException('Nhập tài khoản và mật khẩu.');
      }
      setState(() {
        busy = true;
        error = null;
      });
      api = Api(uri, user.text.trim(), pass.text);
      final snapshot = await api.read();
      if (mounted) {
        Navigator.pop(context, (api, snapshot));
        api = null;
      }
    } catch (err) {
      if (mounted) {
        setState(
          () => error = err is FormatException
              ? err.message
              : err is ApiError && err.code == 401
              ? 'Sai tài khoản hoặc mật khẩu.'
              : 'Chưa kết nối được máy chủ HTTPS.',
        );
      }
    } finally {
      api?.close();
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('IoT Chống Ngập')),
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 460),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(16),
            children: [
              Panel(
                title: 'Đăng nhập',
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Icon(Icons.cloud_queue, size: 44, color: inkBlue),
                    const SizedBox(height: 14),
                    TextField(
                      controller: host,
                      keyboardType: TextInputType.url,
                      autocorrect: false,
                      decoration: const InputDecoration(
                        labelText: 'Địa chỉ HTTPS',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: user,
                      autocorrect: false,
                      decoration: const InputDecoration(labelText: 'Tài khoản'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: pass,
                      obscureText: true,
                      onSubmitted: (_) => login(),
                      decoration: const InputDecoration(labelText: 'Mật khẩu'),
                    ),
                    if (error != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(
                          error!,
                          style: const TextStyle(color: flood),
                        ),
                      ),
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: busy ? null : login,
                      child: Text(busy ? 'Đang kết nối…' : 'Đăng nhập'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class LevelCard extends StatelessWidget {
  const LevelCard({
    super.key,
    required this.data,
    required this.demoMode,
    required this.status,
    this.onLogin,
  });

  final Json data;
  final bool demoMode;
  final String status;
  final VoidCallback? onLogin;

  @override
  Widget build(BuildContext context) {
    final water = data['water'] as num?;
    final physical = data['schemaVersion'] == 2;
    final h = data['waterHeightCm'] as num?;
    final measured = h != null && data['sensorStatus'] == 'OK';
    num liters(num cm) => 14.4*cm.clamp(0,60) + 818.1*(cm-60).clamp(0,286);
    final estimate = measured
        ? '${liters(h-2).floor()}–${liters(h+2).ceil()} L · ±2 cm'
        : '${(data["waterVolumeLiters"] as num?)?.round() ?? "—"} L';
    final (label, color, symbol) = physical ? switch (data['floodState']) {
      'SENSOR_FAULT' => ('Lỗi cảm biến', flood, Icons.sensors_off),
      'DANGEROUS_FLOOD' => ('Ngập nguy hiểm', flood, Icons.warning_amber_rounded),
      'FLOOR_FLOODED' => ('Ngập sàn', flood, Icons.warning_amber_rounded),
      _ when data['dangerLatched'] == true => ('Ngập nguy hiểm', flood, Icons.warning_amber_rounded),
      _ when data['floorWet'] == true => ('Đầu báo sàn ướt', flood, Icons.water_drop),
      'SUMP_FULL' => ('Hố thu đầy', warning, Icons.warning_amber_rounded),
      'DRY' => ('Hố khô', normal, Icons.verified_user_outlined),
      _ => ('Nước trong hố', normal, Icons.water_drop_outlined),
    } : switch (water) {
      null => ('Chờ dữ liệu', Colors.blueGrey, Icons.sensors_off),
      >= 70 => ('Cảnh báo ngập', flood, Icons.warning_amber_rounded),
      > 40 => ('Mực nước cao', warning, Icons.warning_amber_rounded),
      _ => ('An toàn', normal, Icons.verified_user_outlined),
    };
    final props = [
      (
        Icons.water_drop_outlined,
        'Mưa',
        data['rain'] == null
            ? '—'
            : data['rain'] == true
            ? 'Có'
            : 'Không',
      ),
      (
        Icons.settings_input_component_outlined,
        'Relay bơm',
        data['pump'] == null
            ? '—'
            : data['pump'] == true
            ? 'Bật'
            : 'Tắt',
      ),
      (
        Icons.tune,
        'Chế độ',
        data['mode'] == null
            ? '—'
            : data['mode'] == 'AUTO'
            ? 'Auto'
            : 'Thủ công',
      ),
      (
        Icons.layers_outlined,
        'Chiến lược',
        switch (data['autoStrategy']) {
          'DRAIN' => 'Auto Drain',
          'HYSTERESIS' => 'Hysteresis',
          _ => '—',
        },
      ),
    ];
    return Panel(
      title: demoMode ? 'Giám sát DEMO' : 'Giám sát LIVE',
      trailing: demoMode
          ? Text(
              water == null ? 'Chờ phiên chung' : 'Phiên chung',
              style: const TextStyle(fontSize: 11, color: Colors.blueGrey),
            )
          : water == null
          ? null
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.schedule, size: 15, color: Colors.blueGrey),
                const SizedBox(width: 4),
                Text(
                  viTime(data['receivedAt']),
                  semanticsLabel:
                      'Cập nhật ${viTime(data['receivedAt'])} giờ Việt Nam',
                  style: const TextStyle(
                    fontSize: 11,
                    color: Color(0xff4d6072),
                  ),
                ),
              ],
            ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.water_drop_outlined, color: inkBlue, size: 26),
              const SizedBox(width: 8),
              Flexible(
                child: Text(
                  percent(water),
                  style: const TextStyle(
                    color: inkBlue,
                    fontSize: 36,
                    height: 1,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              Container(
                width: 1,
                height: 23,
                margin: const EdgeInsets.symmetric(horizontal: 12),
                color: const Color(0xffcbd7e8),
              ),
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 9,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: color.withValues(alpha: .12),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(symbol, size: 15, color: color),
                      const SizedBox(width: 5),
                      Flexible(
                        child: Text(
                          label,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: color,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          if (physical) ...[
            const SizedBox(height: 8),
            Text('Độ đầy hố thu · Từ đáy ${(data["waterHeightCm"] as num?)?.toStringAsFixed(1) ?? "—"} cm'
                ' · Ngập sàn ${(data["basementFloodDepthCm"] as num?)?.toStringAsFixed(1) ?? "—"} cm'),
            Text('$estimate · ${data["sensorStatus"]} · ${data["pumpSafetyStatus"]}'),
            if (measured && (h-60).abs()<=2) const Text('Chưa chắc tràn sàn trong vùng sai số'),
            if (data['floorWet'] is bool)
              Text(data['floorWet'] ? 'Tiếp điểm sàn ướt' : 'Tiếp điểm sàn khô'),
            if (data['highWet']==true) const Text('Phao cao tác động'),
            if (data['dangerLatched']==true) const Text('Giữ cảnh báo nguy hiểm', style: TextStyle(color: Colors.red)),
          ],
          if(water!=null) Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: LinearProgressIndicator(
              value: (water / 100).clamp(0.0, 1.0),
              minHeight: 6,
              borderRadius: BorderRadius.circular(8),
              color: inkBlue,
              backgroundColor: const Color(0xffd6e1ef),
            ),
          ),
          LayoutBuilder(
            builder: (context, box) {
              final columns =
                  box.maxWidth / MediaQuery.textScalerOf(context).scale(1) >=
                      270
                  ? 4
                  : 2;
              final width = (box.maxWidth - (columns - 1) * 5) / columns;
              return Wrap(
                spacing: 5,
                runSpacing: 5,
                children: [
                  for (final (icon, name, value) in props)
                    SizedBox(
                      width: width,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 5,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xffeef4fc),
                          borderRadius: BorderRadius.circular(9),
                        ),
                        child: Row(
                          children: [
                            Icon(icon, size: 15, color: inkBlue),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    name,
                                    style: const TextStyle(
                                      fontSize: 9,
                                      height: 1.12,
                                    ),
                                  ),
                                  Text(
                                    value,
                                    style: const TextStyle(
                                      fontSize: 10,
                                      height: 1.2,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
          if (water == null && !physical)
            Padding(
              padding: const EdgeInsets.only(top: 5),
              child: Text(status, style: Theme.of(context).textTheme.bodySmall),
            ),
          if (onLogin != null)
            TextButton(onPressed: onLogin, child: const Text('Đăng nhập')),
        ],
      ),
    );
  }
}
