import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/naseh_design.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/localization/app_language.dart';

class TelegramRepository {
  TelegramRepository(this.api);
  final ApiClient api;

  Future<Json> status() => api.get('/telegram');
  Future<Json> link() => api.post('/telegram/link-code');
  Future<void> unlink() => api.delete('/telegram/link');
}

final telegramRepositoryProvider = Provider<TelegramRepository>(
  (ref) => TelegramRepository(ref.watch(apiClientProvider)),
);

class TelegramScreen extends ConsumerStatefulWidget {
  const TelegramScreen({super.key});

  @override
  ConsumerState<TelegramScreen> createState() => _TelegramScreenState();
}

class _TelegramScreenState extends ConsumerState<TelegramScreen>
    with WidgetsBindingObserver {
  static const _channel = MethodChannel('app.naseh/telegram');
  Json? _status;
  Json? _link;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && !_busy) _load();
  }

  Future<void> _load() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final status = await ref.read(telegramRepositoryProvider).status();
      Json? link;
      if (status['configured'] == true && status['linked'] != true) {
        final expires = DateTime.tryParse(_link?['expiresAt'] as String? ?? '');
        if (expires == null || !expires.isAfter(DateTime.now())) {
          link = await ref.read(telegramRepositoryProvider).link();
        }
      }
      if (mounted) {
        setState(() {
          _status = status;
          if (status['linked'] == true) {
            _link = null;
          } else if (link != null) {
            _link = link;
          }
        });
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _unlink() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(telegramRepositoryProvider).unlink();
      _link = null;
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
      return;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    if (mounted) await _load();
  }

  Future<void> _open() async {
    try {
      final opened = await _channel.invokeMethod<bool>('open', {
        'url': _link?['url'],
      });
      if (mounted && opened != true) {
        setState(
          () => _error = tr(
            'تعذّر فتح تليجرام. انسخ الكود وافتح البوت يدويًا.',
            'Could not open Telegram. Copy the code and open the bot yourself.',
          ),
        );
      }
    } on PlatformException {
      if (mounted) {
        setState(
          () => _error = tr(
            'تعذّر فتح تليجرام. انسخ الكود وافتح البوت يدويًا.',
            'Could not open Telegram. Copy the code and open the bot yourself.',
          ),
        );
      }
    } on MissingPluginException {
      if (mounted) {
        setState(
          () => _error = tr(
            'انسخ الكود وافتح البوت يدويًا.',
            'Copy the code and open the bot yourself.',
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final configured = _status?['configured'] == true;
    final linked = _status?['linked'] == true;
    return Scaffold(
      appBar: const NasehAppBar(title: 'ناصح على تليجرام'),
      body: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
          child: Column(
            children: [
              Expanded(
                child: ListView(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(24),
                        gradient: const LinearGradient(
                          colors: [Color(0xff36a8e8), Color(0xff1976bb)],
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const CircleAvatar(
                            backgroundColor: Color(0x33ffffff),
                            child: LucideIcon(Lucide.send, color: Colors.white),
                          ),
                          const SizedBox(height: 12),
                          NasehText(
                            'سجّل مع ناصح على تليجرام',
                            style: NasehType.h2.copyWith(color: Colors.white),
                          ),
                          const SizedBox(height: 8),
                          NasehText(
                            'ابعت «قهوة 65 كاش» وراجع المصروف قبل التسجيل. فعّل ملخص الصبح بـ \u2066/daily on\u2069.',
                            style: NasehType.body.copyWith(color: Colors.white),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    _panel(
                      Column(
                        children: [
                          _step(
                            1,
                            'افتح البوت',
                            configured
                                ? '@${_status?['username']}'
                                : tr(
                                    'الربط غير متاح حاليًا',
                                    'Linking is currently unavailable',
                                  ),
                          ),
                          _step(
                            2,
                            'ابعتله الكود ده',
                            'الكود صالح 10 دقايق',
                            active: true,
                          ),
                          _step(
                            3,
                            'خلاص! جرّب تبعت أي مصروف',
                            'مثلًا: قهوة 65 كاش',
                          ),
                        ],
                      ),
                    ),
                    if (_link != null && !linked) ...[
                      const SizedBox(height: 16),
                      _panel(
                        Row(
                          children: [
                            TextButton(
                              onPressed: () async {
                                await Clipboard.setData(
                                  ClipboardData(
                                    text: _link!['code']! as String,
                                  ),
                                );
                                if (context.mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(
                                      content: NasehText('اتنسخ الكود'),
                                    ),
                                  );
                                }
                              },
                              child: const NasehText('انسخ'),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _link!['code']! as String,
                                textDirection: TextDirection.ltr,
                                textAlign: TextAlign.end,
                                style: NasehType.numberM.copyWith(fontSize: 14),
                                maxLines: 2,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (_error != null)
                      Padding(
                        padding: const EdgeInsets.all(12),
                        child: Text(_error!),
                      ),
                    if (_status != null && !configured)
                      const Padding(
                        padding: EdgeInsets.all(12),
                        child: NasehText(
                          'الربط بتليجرام مش متاح دلوقتي. جرّب بعدين.',
                        ),
                      ),
                  ],
                ),
              ),
              if (linked)
                NasehButton(
                  label: 'افصل تليجرام',
                  onPressed: _busy ? null : _unlink,
                  loading: _busy,
                )
              else if (_link != null)
                NasehButton(
                  label: 'افتح تليجرام',
                  icon: Lucide.send,
                  onPressed: _busy ? null : _open,
                )
              else
                NasehButton(
                  label: 'حدّث حالة الربط',
                  onPressed: _busy ? null : _load,
                  loading: _busy,
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _panel(Widget child) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: NasehPalette.of(context).surface,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: NasehPalette.of(context).line),
    ),
    child: child,
  );

  Widget _step(
    int number,
    String title,
    String subtitle, {
    bool active = false,
  }) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 9),
    child: Row(
      children: [
        CircleAvatar(
          radius: 14,
          backgroundColor: active
              ? NasehPalette.of(context).ink
              : NasehPalette.of(context).soft,
          child: Text(
            '$number',
            style: NasehType.captionMedium.copyWith(
              color: active ? Colors.white : NasehPalette.of(context).ink,
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              NasehText(title, style: NasehType.bodyStrong),
              NasehText(
                subtitle,
                textDirection: subtitle.startsWith('@')
                    ? TextDirection.ltr
                    : null,
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
