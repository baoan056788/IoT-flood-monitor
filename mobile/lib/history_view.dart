import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'iot_client.dart';

const periods = {
  '60m': '60 phút gần nhất',
  'today': 'Hôm nay',
  '24h': '24 giờ qua',
  '7d': '7 ngày qua',
  '30d': '30 ngày qua',
};
const eventFilters = {
  '': 'Sự kiện chính',
  'flood': 'Ngập',
  'pump': 'Máy bơm',
  'rain': 'Mưa',
  'control': 'Điều khiển',
  'connection': 'Kết nối',
  'telegram': 'Telegram',
};
const inkBlue = Color(0xff075499);
const normal = Color(0xff167444);
const warning = Color(0xffa65300);
const flood = Color(0xffb42318);
const navy = Color(0xff0c1b48);
const chartBlue = Color(0xff167ad3);

String percent(dynamic value) =>
    value is num ? '${value.toStringAsFixed(value % 1 == 0 ? 0 : 1)}%' : '—';
String duration(dynamic value) {
  if (value is! num) return '—';
  final period = Duration(milliseconds: value.round());
  if (period.inMinutes == 0) return '${period.inSeconds} giây';
  return period.inHours == 0
      ? '${period.inMinutes} phút'
      : '${period.inHours} giờ ${period.inMinutes % 60} phút';
}

String preciseDuration(num value) {
  final period = Duration(milliseconds: value.round());
  final seconds = (period.inMilliseconds % 60000 / 1000)
      .toStringAsFixed(3)
      .replaceFirst(RegExp(r'\.?0+$'), '');
  return [
    if (period.inHours > 0) '${period.inHours} giờ',
    if (period.inMinutes % 60 > 0) '${period.inMinutes % 60} phút',
    '$seconds giây',
  ].join(' ');
}

DateTime? vietnamTime(dynamic value) => value is String
    ? DateTime.tryParse(value)?.toUtc().add(const Duration(hours: 7))
    : null;
String viTime(dynamic value, {bool day = true, bool hour = true}) {
  final time = vietnamTime(value);
  if (time == null) return '—';
  String pad(int n) => n.toString().padLeft(2, '0');
  return [
    if (day) '${pad(time.day)}/${pad(time.month)}',
    if (hour) '${pad(time.hour)}:${pad(time.minute)}',
  ].join(' ');
}

List<Json> rows(dynamic data) =>
    (data as List? ?? const []).whereType<Json>().toList();

class Panel extends StatelessWidget {
  const Panel({
    super.key,
    required this.title,
    required this.child,
    this.trailing,
    this.icon,
  });
  final String title;
  final Widget child;
  final Widget? trailing;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Card(
    margin: const EdgeInsets.only(bottom: 7),
    child: Padding(
      padding: const EdgeInsets.all(10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (icon != null) ...[
                Icon(icon, size: 19, color: inkBlue),
                const SizedBox(width: 7),
              ],
              Expanded(
                child: Text(
                  title,
                  style: Theme.of(
                    context,
                  ).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                ),
              ),
              if (trailing != null)
                Flexible(
                  child: Align(
                    alignment: Alignment.centerRight,
                    widthFactor: 1,
                    child: trailing,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6),
          child,
        ],
      ),
    ),
  );
}

class PeriodPicker extends StatelessWidget {
  const PeriodPicker(
    this.value,
    this.onChanged, {
    super.key,
    this.compact = false,
  });
  final String value;
  final ValueChanged<String> onChanged;
  final bool compact;
  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      border: Border.all(color: const Color(0xffd6e1ef)),
      borderRadius: BorderRadius.circular(10),
    ),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      child: DropdownButton<String>(
        value: value,
        isExpanded: true,
        isDense: true,
        underline: const SizedBox(),
        icon: const Icon(Icons.expand_more, size: 18),
        selectedItemBuilder: compact
            ? (_) => periods.entries
                  .map(
                    (entry) => Text(
                      entry.key == '60m' ? '60 phút' : entry.value,
                      style: const TextStyle(fontSize: 11),
                    ),
                  )
                  .toList()
            : null,
        items: periods.entries
            .map(
              (entry) => DropdownMenuItem(
                value: entry.key,
                child: Text(entry.value, style: const TextStyle(fontSize: 11)),
              ),
            )
            .toList(),
        onChanged: (next) {
          if (next != null) onChanged(next);
        },
      ),
    ),
  );
}

class Series {
  const Series(this.key, this.label, this.color);
  final String key, label;
  final Color color;
}

class Trend extends StatefulWidget {
  const Trend(
    this.samples,
    this.series, {
    super.key,
    this.upper,
    this.unit = '',
    this.daily = false,
    this.references = const {},
    this.maxGap,
    this.bars = false,
    this.height = 108,
    this.showLegend = true,
    this.fill = false,
  });
  final List<Json> samples;
  final List<Series> series;
  final double? upper;
  final String unit;
  final bool daily, bars;
  final double height;
  final bool showLegend, fill;
  final Map<double, Color> references;
  final Duration? maxGap;

  String timestampLabel(dynamic value, {bool axis = false}) {
    if (value is num) {
      final seconds = value ~/ 1000;
      return '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
    }
    return viTime(value, day: !axis || daily, hour: !axis || !daily);
  }

  @override
  State<Trend> createState() => _TrendState();
}

class _TrendState extends State<Trend> {
  int? selected;

  @override
  void didUpdateWidget(covariant Trend oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.samples.length != widget.samples.length ||
        oldWidget.samples.firstOrNull?['at'] !=
            widget.samples.firstOrNull?['at']) {
      selected = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final trend = widget;
    final samples = trend.samples;
    final series = trend.series;
    if (!samples.any((row) => series.any((key) => row[key.key] is num))) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 16),
        child: Center(child: Text('Chưa có dữ liệu')),
      );
    }
    return Column(
      children: [
        LayoutBuilder(
          builder: (context, box) => Semantics(
            label:
                'Biểu đồ ${series.map((s) => s.label).join(', ')}. Chạm vào một mốc để xem giá trị.',
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTapUp: (details) {
                final fraction =
                    ((details.localPosition.dx - 37) / (box.maxWidth - 47))
                        .clamp(0.0, 1.0);
                final index = trend.bars
                    ? (fraction * samples.length)
                          .floor()
                          .clamp(0, samples.length - 1)
                          .toInt()
                    : (fraction * (samples.length - 1)).round();
                setState(() => selected = index == selected ? null : index);
              },
              child: SizedBox(
                height: trend.height,
                width: double.infinity,
                child: CustomPaint(painter: _TrendPainter(trend, selected)),
              ),
            ),
          ),
        ),
        if (selected case final i?)
          Padding(
            padding: const EdgeInsets.only(bottom: 7),
            child: Text(
              [
                trend.timestampLabel(samples[i]['at']),
                for (final s in series)
                  if (samples[i][s.key] case final num value)
                    '${s.label} ${trend.bars && samples[i]['pumpMs'] is num ? preciseDuration(samples[i]['pumpMs'] as num) : percent(value)}',
                if (!series.any((s) => samples[i][s.key] is num))
                  'Chưa có dữ liệu',
              ].join(' · '),
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ),
        if (trend.showLegend)
          Wrap(
            spacing: 12,
            runSpacing: 4,
            children: [
              for (final s in series)
                Text(
                  '● ${s.label}',
                  style: TextStyle(color: s.color, fontSize: 12),
                ),
            ],
          ),
      ],
    );
  }
}

class _TrendPainter extends CustomPainter {
  _TrendPainter(this.trend, this.selected);
  final Trend trend;
  final int? selected;

  @override
  void paint(Canvas canvas, Size size) {
    final area = Rect.fromLTRB(37, 8, size.width - 10, size.height - 22);
    final samples = trend.samples;
    final data = trend.series
        .expand((s) => samples.map((row) => row[s.key]))
        .whereType<num>();
    final max =
        trend.upper ??
        data.fold<double>(1, (a, b) => math.max(a, b.toDouble()));
    final times = samples
        .map(
          (s) => s['at'] is num
              ? (s['at'] as num).round()
              : vietnamTime(s['at'])?.millisecondsSinceEpoch,
        )
        .toList();
    final a = times.first ?? 0, b = times.last ?? 0;
    double x(int i) => trend.bars
        ? area.left + area.width * (i + 0.5) / samples.length
        : b > a && times[i] != null
        ? area.left + area.width * (times[i]! - a) / (b - a)
        : samples.length > 1
        ? area.left + area.width * i / (samples.length - 1)
        : area.center.dx;
    double y(num val) => area.bottom - area.height * val / max;
    void label(String text, Offset offset, {bool centered = false}) {
      final painter = TextPainter(
        text: TextSpan(
          text: text,
          style: const TextStyle(color: Color(0xff4d6072), fontSize: 9),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      final dx = offset.dx - (centered ? painter.width / 2 : 0);
      painter.paint(
        canvas,
        Offset(
          dx.clamp(0.0, math.max(0.0, size.width - painter.width)),
          offset.dy,
        ),
      );
    }

    final grid = Paint()..color = const Color(0xffdce7f4);
    for (var i = 0; i <= 4; i++) {
      final v = i * max / 4;
      canvas.drawLine(Offset(area.left, y(v)), Offset(area.right, y(v)), grid);
      label(
        '${v.toStringAsFixed(v < 10 && v % 1 > 0 ? 1 : 0)}${trend.unit}',
        Offset(1, y(v) - 6),
      );
    }
    for (final reference in trend.references.entries) {
      for (var left = area.left; left < area.right; left += 9) {
        canvas.drawLine(
          Offset(left, y(reference.key)),
          Offset(math.min(left + 5, area.right), y(reference.key)),
          Paint()..color = reference.value,
        );
      }
    }
    if (selected case final i?) {
      canvas.drawLine(
        Offset(x(i), area.top),
        Offset(x(i), area.bottom),
        Paint()..color = const Color(0xffa9bfdc),
      );
    }
    final tick = math.max(1, (samples.length / 4).ceil());
    for (var i = 0; i < samples.length; i += tick) {
      label(
        trend.timestampLabel(samples[i]['at'], axis: true),
        Offset(x(i), area.bottom + 5),
        centered: true,
      );
    }
    for (var s = 0; s < trend.series.length; s++) {
      final series = trend.series[s];
      final paint = Paint()
        ..color = series.color
        ..strokeWidth = 2.2;
      Offset? previous;
      if (trend.fill && !trend.bars) {
        Path? areaPath;
        Offset? last;
        void closeArea() {
          if (areaPath == null || last == null) return;
          areaPath!
            ..lineTo(last!.dx, area.bottom)
            ..close();
          canvas.drawPath(
            areaPath!,
            Paint()..color = series.color.withValues(alpha: .14),
          );
          areaPath = null;
          last = null;
        }

        for (var i = 0; i < samples.length; i++) {
          final n = samples[i][series.key];
          if (n is! num) {
            closeArea();
            continue;
          }
          final point = Offset(x(i), y(n));
          areaPath ??= Path()..moveTo(point.dx, area.bottom);
          areaPath!.lineTo(point.dx, point.dy);
          last = point;
        }
        closeArea();
      }
      for (var i = 0; i < samples.length; i++) {
        final n = samples[i][series.key];
        if (n is! num) {
          previous = null;
          continue;
        }
        final point = Offset(x(i), y(n));
        if (trend.bars) {
          final width =
              (area.width / samples.length / (trend.series.length + 1)).clamp(
                2.0,
                16.0,
              );
          final left = point.dx + (s - trend.series.length / 2) * width;
          canvas.drawRect(
            Rect.fromLTRB(left, point.dy, left + width - 1, area.bottom),
            paint,
          );
        } else {
          final gap = trend.maxGap?.inMilliseconds;
          final contiguous =
              gap == null ||
              (i > 0 &&
                  times[i] != null &&
                  times[i - 1] != null &&
                  times[i]! - times[i - 1]! <= gap);
          if (previous != null && contiguous) {
            canvas.drawLine(previous, point, paint);
          }
          canvas.drawCircle(point, samples.length > 35 ? 1.3 : 2.5, paint);
        }
        previous = point;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _TrendPainter oldDelegate) =>
      oldDelegate.trend != trend || oldDelegate.selected != selected;
}

class HistoryView extends StatefulWidget {
  const HistoryView(this.api, {super.key, required this.active});
  final Api? api;
  final bool active;
  @override
  State<HistoryView> createState() => _HistoryViewState();
}

class _HistoryViewState extends State<HistoryView> {
  String period = '60m', category = '', source = 'LIVE';
  Json? stats;
  List<Json> journal = [];
  String? next, error, eventError;
  bool loading = false, eventLoading = false;
  int request = 0, eventRequest = 0;

  @override
  void initState() {
    super.initState();
    if (widget.active) load();
  }

  @override
  void didUpdateWidget(covariant HistoryView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && (!oldWidget.active || oldWidget.api != widget.api)) {
      load();
    }
  }

  Future<void> load() async {
    final id = ++request;
    ++eventRequest;
    final api = widget.api;
    setState(() {
      stats = null;
      journal = [];
      next = null;
      error = null;
      eventError = null;
      loading = api != null;
      eventLoading = false;
    });
    if (api == null) return;
    try {
      final result = await api.history('statistics', {
        'period': period,
        'source': source,
      });
      if (!mounted || id != request) return;
      setState(() {
        stats = result;
        loading = false;
      });
      await events();
    } catch (_) {
      if (mounted && id == request) {
        setState(() {
          error = 'Chưa tải được lịch sử.';
          loading = false;
        });
      }
    }
  }

  Future<void> events({bool more = false}) async {
    final api = widget.api;
    final range = stats;
    if (api == null || range == null) return;
    final id = ++eventRequest;
    var cursor = more ? next : null;
    final filter = category;
    setState(() {
      eventLoading = true;
      eventError = null;
      if (!more) {
        journal = [];
        next = null;
      }
    });
    try {
      late List<Json> visible;
      do {
        final result = await api.history('events', {
          'period': period,
          'source': range['source'] as String? ?? source,
          'from': range['from'] as String,
          'to': range['to'] as String,
          'category': filter,
          'cursor': ?cursor,
        });
        if (!mounted || id != eventRequest) return;
        cursor = result['nextCursor'] as String?;
        visible = rows(result['items'])
            .where(
              (event) => filter.isNotEmpty || event['category'] != 'connection',
            )
            .toList();
      } while (cursor != null && visible.isEmpty);
      setState(() {
        journal.addAll(visible);
        next = cursor;
        eventLoading = false;
      });
    } catch (_) {
      if (mounted && id == eventRequest) {
        setState(() {
          eventError = 'Chưa tải được nhật ký.';
          eventLoading = false;
        });
      }
    }
  }

  static const metric = [
    ('meanWater', 'Mực nước trung bình', Icons.water_drop_outlined, inkBlue),
    ('maxWater', 'Mực nước cao nhất', Icons.trending_up, flood),
    (
      'pumpMs',
      'Tổng thời gian chạy bơm',
      Icons.settings_input_component_outlined,
      inkBlue,
    ),
    ('rainMs', 'Tổng thời gian có mưa', Icons.cloud_outlined, normal),
    ('floodCount', 'Số lần ngập', Icons.warning_amber, flood),
    ('recoveryCount', 'Số lần phục hồi', Icons.verified_user_outlined, normal),
    ('pumpCount', 'Số lần bật bơm', Icons.play_circle_outline, inkBlue),
    ('floodMs', 'Tổng thời gian ngập', Icons.schedule, inkBlue),
  ];

  static (IconData, Color) eventStyle(Json event) => switch (event['code']) {
    'E01' => (Icons.warning_amber, flood),
    'E02' => (Icons.play_circle_outline, inkBlue),
    'E03' => (Icons.settings_input_component_outlined, inkBlue),
    'E04' => (Icons.water_drop_outlined, normal),
    'E05' => (Icons.verified_user_outlined, normal),
    _ => switch (event['category']) {
      'rain' => (Icons.cloud_outlined, inkBlue),
      'connection' => (Icons.sensors, Colors.blueGrey),
      'telegram' => (Icons.send_outlined, Colors.blueGrey),
      _ => (Icons.tune, Colors.blueGrey),
    },
  };

  Widget kpi((String, String, IconData, Color) m, Json value) {
    final (key, label, icon, color) = m;
    final data = value['samples'] == 0 ? null : value[key];
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
      constraints: const BoxConstraints(minHeight: 47),
      decoration: BoxDecoration(
        color: const Color(0xffeef4fc),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 24,
            height: 24,
            decoration: BoxDecoration(
              color: color.withValues(alpha: .08),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: color, size: 17),
          ),
          const SizedBox(width: 5),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(fontSize: 10, height: 1.1)),
                Text(
                  key.endsWith('Water')
                      ? percent(data)
                      : key.endsWith('Ms')
                      ? duration(data)
                      : data != null
                      ? '$data lần'
                      : '—',
                  style: TextStyle(
                    color: color,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final value = stats;
    final journalScale = (MediaQuery.textScalerOf(context).scale(10) / 10)
        .clamp(1.0, 1.65);
    final points = rows(value?['buckets']);
    final daily = ((value?['rangeMs'] as num?) ?? 0) > 86400000;
    final maxPump = points.fold<num>(
      0,
      (max, row) => math.max(max, (row['pumpMs'] as num?) ?? 0),
    );
    final (divisor, timeUnit) = maxPump >= 3600000
        ? (3600000, ' giờ')
        : maxPump >= 60000
        ? (60000, ' phút')
        : (1000, ' giây');
    final pumps = points
        .map(
          (row) => {
            ...row,
            'pumpTime': row['observedMs'] == 0
                ? null
                : (row['pumpMs'] as num) / divisor,
          },
        )
        .toList();
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(14, 8, 14, 10),
        children: [
          Panel(
            title: value == null ? 'Thống kê tổng quan' : value['schemaVersion'] == 2 ? 'V2 · % hố thu' : 'V1 · % cũ',
            icon: Icons.calendar_today_outlined,
            trailing: PeriodPicker(period, (v) {
              period = v;
              load();
            }),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SegmentedButton<String>(
                  segments: const [
                    ButtonSegment(value: 'LIVE', label: Text('LIVE')),
                    ButtonSegment(value: 'DEMO', label: Text('DEMO')),
                  ],
                  selected: {source},
                  showSelectedIcon: false,
                  onSelectionChanged: (values) {
                    source = values.single;
                    load();
                  },
                ),
                if (widget.api == null)
                  Text('Đăng nhập để xem lịch sử $source.')
                else if (loading)
                  const LinearProgressIndicator()
                else if (error != null) ...[
                  Text(error!),
                  TextButton(onPressed: load, child: const Text('Thử lại')),
                ] else if (value != null) ...[
                  if (value['samples'] == 0 ||
                      (value['observedMs'] as num) <
                          (value['rangeMs'] as num) - 10000)
                    Text(
                      value['samples'] == 0
                          ? 'Chưa có mẫu $source trong khoảng đã chọn.'
                          : 'Dữ liệu $source chưa đầy đủ trong khoảng đã chọn.',
                      style: const TextStyle(
                        fontSize: 10,
                        color: Color(0xff4d6072),
                      ),
                    ),
                  const SizedBox(height: 5),
                  LayoutBuilder(
                    builder: (context, box) {
                      final columns =
                          box.maxWidth < 220 ||
                              MediaQuery.textScalerOf(context).scale(12) > 17
                          ? 1
                          : 2;
                      final width =
                          (box.maxWidth - (columns - 1) * 5) / columns;
                      return Wrap(
                        spacing: 5,
                        runSpacing: 5,
                        children: [
                          for (final m in metric)
                            SizedBox(width: width, child: kpi(m, value)),
                        ],
                      );
                    },
                  ),
                ],
              ],
            ),
          ),
          if (value != null) ...[
            Panel(
              title: 'Diễn biến mực nước',
              icon: Icons.show_chart,
              child: Trend(
                points,
                const [
                  Series('meanWater', 'Trung bình', chartBlue),
                  Series('maxWater', 'Cao nhất', navy),
                  Series('minWater', 'Thấp nhất', normal),
                ],
                upper: 100,
                unit: '%',
                daily: daily,
              ),
            ),
            Panel(
              title: 'Thời gian chạy bơm',
              icon: Icons.bar_chart,
              child: Trend(
                pumps,
                const [Series('pumpTime', 'Máy bơm', chartBlue)],
                upper:
                    4 * math.max(1, (maxPump / divisor / 4).ceil()).toDouble(),
                unit: timeUnit,
                daily: daily,
                bars: true,
                showLegend: false,
                height: 96,
              ),
            ),
            Panel(
              title: 'Nhật ký sự kiện',
              icon: Icons.format_list_bulleted,
              trailing: DropdownButton<String>(
                value: category,
                isExpanded: true,
                isDense: true,
                underline: const SizedBox(),
                items: eventFilters.entries
                    .map(
                      (e) =>
                          DropdownMenuItem(value: e.key, child: Text(e.value)),
                    )
                    .toList(),
                onChanged: (v) {
                  if (v != null) {
                    category = v;
                    events();
                  }
                },
              ),
              child: Column(
                children: [
                  if (eventLoading) const LinearProgressIndicator(),
                  if (eventError != null)
                    TextButton(
                      onPressed: events,
                      child: Text('$eventError Thử lại'),
                    ),
                  if (!eventLoading && journal.isEmpty && eventError == null)
                    const Text('Chưa có sự kiện'),
                  for (final item in journal) ...[
                    InkWell(
                      onTap: () => showModalBottomSheet<void>(
                        context: context,
                        showDragHandle: true,
                        builder: (_) => SafeArea(
                          child: ListView(
                            shrinkWrap: true,
                            padding: const EdgeInsets.all(18),
                            children: [
                              Text(
                                item['label'] as String,
                                style: Theme.of(context).textTheme.titleLarge,
                              ),
                              Text('${viTime(item['at'])} (UTC+7)'),
                              if (item['water'] != null)
                                Text('V${item['details']?['schemaVersion'] ?? 1} · ${percent(item['water'])}'),
                              for (final entry
                                  in (item['details'] as Json? ?? {}).entries)
                                Text('${entry.key}  ${entry.value}'),
                            ],
                          ),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        child: Row(
                          children: [
                            Icon(
                              eventStyle(item).$1,
                              color: eventStyle(item).$2,
                              size: 17,
                            ),
                            const SizedBox(width: 5),
                            Expanded(
                              child: Text(
                                item['label'] as String,
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(width: 5),
                            SizedBox(
                              width: 68 * journalScale,
                              child: Text(
                                viTime(item['at']),
                                textAlign: TextAlign.right,
                                style: const TextStyle(
                                  fontSize: 10,
                                  color: Color(0xff4d6072),
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            SizedBox(
                              width: 34 * journalScale,
                              child: Text(
                                percent(item['water']),
                                textAlign: TextAlign.right,
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const Divider(height: 1, thickness: .6),
                  ],
                  if (next != null)
                    TextButton(
                      onPressed: eventLoading ? null : () => events(more: true),
                      child: const Text('Xem thêm'),
                    ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
