import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';

import 'dart:ui' as ui;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/tour/app_tour.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../finance/application/finance_providers.dart';
import '../data/assistant_repository.dart';
import 'assistant_action_card.dart';

class _Message {
  _Message(this.text, {this.user = false, this.action});
  final String text;
  final bool user;
  AssistantAction? action;
  bool discarded = false;
}

class _Conversation {
  final messages = <_Message>[];

  /// Each question with the reply that followed it, oldest first.
  List<AssistantTurn> get turns => [
    for (var i = 0; i + 1 < messages.length; i++)
      if (messages[i].user &&
          !messages[i + 1].user &&
          messages[i].text.trim().isNotEmpty &&
          messages[i + 1].text.trim().isNotEmpty)
        (message: messages[i].text, reply: messages[i + 1].text),
  ];
}

/// The API accepts one message at a time. History stays in this screen's memory.
class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends ConsumerState<AssistantScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  final _focus = FocusNode();
  final _conversations = [_Conversation()];
  int _current = 0;
  bool _consent = false;
  bool _remember = false;
  bool _busy = false;
  String? _error;
  bool _planLimited = false;

  _Conversation get _conversation => _conversations[_current];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    setState(() => _busy = true);
    try {
      final turns = await ref.read(assistantRepositoryProvider).history();
      if (!mounted) return;
      setState(() {
        for (final turn in turns) {
          _conversation.messages.add(_Message(turn.message, user: true));
          _conversation.messages.add(_Message(turn.reply, action: turn.action));
        }
      });
      _toBottom();
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = tr(
            'تعذّر تحميل السجل. ${errorMessage(error)}',
            'Could not load the history. ${errorMessage(error)}',
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _scroll.hasClients) {
        _scroll.jumpTo(_scroll.position.maxScrollExtent);
      }
    });
  }

  Future<bool> _requestConsent({bool settings = false}) async {
    AssistantContext preview;
    try {
      preview = await ref.read(assistantRepositoryProvider).context();
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = tr(
            'تعذّرت معاينة البيانات. ${errorMessage(error)}',
            'Could not preview the data. ${errorMessage(error)}',
          ),
        );
      }
      return false;
    }
    if (!mounted) return false;
    var remember = _remember;
    final accepted = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, update) => AlertDialog(
          title: const NasehText('خصوصيتك مع ناصح'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 8,
              children: [
                const NasehText(
                  'هنرسل سؤالك والمحادثة المفتوحة وأسماء الحسابات والفئات وملخصك المالي لمزوّد الذكاء الاصطناعي. البيانات بتتحدث مع كل سؤال.',
                ),
                Text(
                  tr(
                    'الفترة: ${formatPattern('yyyy/MM/dd', preview.start.toLocal())} – ${formatPattern('yyyy/MM/dd', preview.end.toLocal().subtract(const Duration(days: 1)))}',
                    'Period: ${formatPattern('yyyy/MM/dd', preview.start.toLocal())} – ${formatPattern('yyyy/MM/dd', preview.end.toLocal().subtract(const Duration(days: 1)))}',
                  ),
                ),
                Text(
                  tr(
                    'الدخل: ${formatMoney(preview.income, currency: preview.currency)}',
                    'Income: ${formatMoney(preview.income, currency: preview.currency)}',
                  ),
                ),
                Text(
                  tr(
                    'المصاريف: ${formatMoney(preview.spending, currency: preview.currency)}',
                    'Spending: ${formatMoney(preview.spending, currency: preview.currency)}',
                  ),
                ),
                Text(
                  tr(
                    'المتاح النهارده: ${formatMoney(preview.availableToday, currency: preview.currency)}',
                    'Safe to spend today: ${formatMoney(preview.availableToday, currency: preview.currency)}',
                  ),
                ),
                Text(
                  tr(
                    'المخصص اليومي: ${formatWholeMoney(preview.dailyAllowance, currency: preview.currency)}',
                    'Daily allowance: ${formatWholeMoney(preview.dailyAllowance, currency: preview.currency)}',
                  ),
                ),
                Text(_safeStatus(preview.status)),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const NasehText('افتكر المحادثات'),
                  subtitle: const NasehText(
                    'احفظ آخر 20 سؤال ورد عشان تلاقيهم بعدين.',
                  ),
                  value: remember,
                  onChanged: (value) => update(() => remember = value ?? false),
                ),
                const NasehText('تقدر توقف المشاركة أو تمسح السجل من القائمة.'),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const NasehText('مش دلوقتي'),
            ),
            FilledButton(
              onPressed: () {
                _remember = remember;
                Navigator.pop(context, true);
              },
              child: Text(
                settings
                    ? tr('احفظ الاختيارات', 'Save choices')
                    : tr('وافق وابعت', 'Consent and send'),
              ),
            ),
          ],
        ),
      ),
    );
    if (!mounted) return false;
    _consent = accepted == true;
    return _consent;
  }

  String _safeStatus(String status) => switch (status) {
    'OK' => tr('حالة المتاح للصرف: تمام', 'Safe to spend: on track'),
    'TODAY_USED' => tr(
      'استخدمت المتاح النهارده',
      'You used today’s safe-to-spend amount',
    ),
    'OVER' => tr(
      'تجاوزت المتاح للصرف',
      'You went over your safe-to-spend amount',
    ),
    'NO_INCOME' => tr(
      'مفيش دخل مسجل للفترة',
      'No income recorded for this period',
    ),
    _ => status,
  };

  Future<void> _send() async {
    final text = _input.text.trim();
    if (_busy || text.isEmpty || text.length > 2000) return;
    if (ref.read(assistantNeedsPremiumProvider)) {
      setState(() {
        _planLimited = true;
        _error = tr(
          'اسأل ناصح متاح مع بريميوم.',
          'Ask Naseh is available with Premium.',
        );
      });
      return;
    }
    setState(() => _busy = true);
    if (!_consent && !await _requestConsent()) {
      if (mounted) setState(() => _busy = false);
      return;
    }
    if (!mounted) return;
    final conversation = _conversation;
    final history = conversation.turns;
    final message = _Message(text, user: true);
    setState(() {
      _error = null;
      _planLimited = false;
      conversation.messages.add(message);
      _input.clear();
    });
    _toBottom();
    try {
      final answer = await ref
          .read(assistantRepositoryProvider)
          .ask(text, remember: _remember, history: history);
      if (!mounted) return;
      setState(
        () => conversation.messages.add(
          _Message(answer.reply, action: answer.action),
        ),
      );
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _planLimited = error is ApiException && error.isPlanLimit;
        _error = _planLimited
            ? tr(
                'اسأل ناصح متاح مع بريميوم.',
                'Ask Naseh is available with Premium.',
              )
            : error is ApiException && error.code == 'PROVIDER_DISABLED'
            ? tr(
                'ناصح مش متاح دلوقتي. جرّب تاني بعدين.',
                'Naseh is unavailable right now. Try again later.',
              )
            : errorMessage(error);
      });
    } finally {
      if (mounted) {
        setState(() => _busy = false);
        _toBottom();
      }
    }
  }

  Future<void> _changeAction(_Message message, {required bool undo}) async {
    final action = message.action;
    if (_busy || action == null || message.discarded) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final repo = ref.read(assistantRepositoryProvider);
      final updated = undo
          ? await repo.undo(action.id)
          : await repo.confirm(action.id);
      if (!mounted) return;
      setState(() => message.action = updated);
      ref.invalidate(dashboardProvider);
      ref.invalidate(accountsProvider);
      ref.invalidate(allAccountsProvider);
      ref.invalidate(transactionsProvider);
      ref.invalidate(transactionProvider);
      ref.invalidate(accountDetailProvider);
      ref.invalidate(budgetsProvider);
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _edit(_Message message, String original) {
    setState(() {
      message.discarded = true;
      _input.text = original;
      _input.selection = TextSelection.collapsed(offset: original.length);
      _error = null;
    });
    _focus.requestFocus();
  }

  Future<void> _menu() async {
    if (_busy) return;
    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            ListTile(
              leading: const LucideIcon(Lucide.plus),
              title: const NasehText('محادثة جديدة'),
              onTap: () {
                Navigator.pop(sheetContext);
                setState(() {
                  if (_conversation.messages.isNotEmpty) {
                    _conversations.add(_Conversation());
                    _current = _conversations.length - 1;
                  }
                  _input.clear();
                  _error = null;
                });
              },
            ),
            ListTile(
              leading: const LucideIcon(Lucide.list),
              title: const NasehText('سجل المحادثات في الشاشة دي'),
              onTap: () {
                Navigator.pop(sheetContext);
                _history();
              },
            ),
            ListTile(
              leading: const LucideIcon(Lucide.shield),
              title: const NasehText('الخصوصية والذاكرة'),
              onTap: () {
                Navigator.pop(sheetContext);
                _openPrivacy();
              },
            ),
            ListTile(
              leading: const LucideIcon(Lucide.trash),
              title: const NasehText('مسح السجل المحفوظ'),
              onTap: () {
                Navigator.pop(sheetContext);
                _clearHistory();
              },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openPrivacy() async {
    setState(() => _busy = true);
    await _requestConsent(settings: true);
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _clearHistory() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const NasehText('تمسح سجل ناصح؟'),
        content: const NasehText(
          'هنمسح نصوص المحادثات المحفوظة من السجل. العمليات المالية المسجلة هتفضل زي ما هي.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const NasehText('إلغاء'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const NasehText('امسح السجل'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(assistantRepositoryProvider).clearHistory();
      if (!mounted) return;
      setState(() {
        _conversations
          ..clear()
          ..add(_Conversation());
        _current = 0;
        _error = null;
        _consent = false;
        _remember = false;
      });
    } catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _history() {
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      builder: (context) => SafeArea(
        child: _conversations.every((c) => c.messages.isEmpty)
            ? const Padding(
                padding: EdgeInsets.all(24),
                child: NasehText('لسه مفيش محادثات'),
              )
            : ListView(
                shrinkWrap: true,
                children: [
                  for (var i = _conversations.length - 1; i >= 0; i--)
                    if (_conversations[i].messages.isNotEmpty)
                      ListTile(
                        title: Text(
                          _conversations[i].messages.first.text,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                        trailing: i == _current
                            ? const LucideIcon(Lucide.check)
                            : null,
                        onTap: () {
                          Navigator.pop(context);
                          setState(() {
                            _current = i;
                            _error = null;
                            _input.clear();
                          });
                          _toBottom();
                        },
                      ),
                ],
              ),
      ),
    );
  }

  void _suggest(String text) {
    if (_busy) return;
    _input.text = text;
    _input.selection = TextSelection.collapsed(offset: text.length);
    _focus.requestFocus();
  }

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: ui.TextDirection.rtl,
    child: Scaffold(
      backgroundColor: NasehPalette.of(context).canvas,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 600),
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
                  child: Row(
                    spacing: 10,
                    children: [
                      const LogoMark(size: 40),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            NasehText(
                              'ناصح',
                              style: TextStyle(
                                fontFamily: NasehFonts.wordmark,
                                fontSize: 20,
                                fontWeight: FontWeight.w700,
                                color: NasehPalette.of(context).ink,
                              ),
                            ),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              spacing: 4,
                              children: [
                                const DecoratedBox(
                                  decoration: BoxDecoration(
                                    color: NasehColors.brand500,
                                    shape: BoxShape.circle,
                                  ),
                                  child: SizedBox.square(dimension: 7),
                                ),
                                NasehText(
                                  'بيفهم مصري',
                                  style: NasehType.caption.copyWith(
                                    color: NasehPalette.of(context).muted,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      NasehIconButton(
                        icon: Lucide.more,
                        tooltip: 'قائمة ناصح',
                        onPressed: _busy ? null : _menu,
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: ListView(
                    controller: _scroll,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    children: [
                      Center(
                        child: NasehText(
                          'النهارده',
                          style: NasehType.micro.copyWith(
                            color: NasehPalette.of(context).subtle,
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      if (_conversation.messages.isEmpty)
                        Align(
                          alignment: Alignment.centerRight,
                          child: _bubble(
                            'أهلاً! اسألني عن مصاريفك أو دخلك، أو اطلب مني تسجيل عملية.',
                            user: false,
                          ),
                        ),
                      for (
                        var i = 0;
                        i < _conversation.messages.length;
                        i++
                      ) ...[
                        _messageWidget(_conversation.messages[i], i),
                        const SizedBox(height: 12),
                      ],
                      if (_busy)
                        const Padding(
                          padding: EdgeInsets.all(8),
                          child: LinearProgressIndicator(),
                        ),
                      if (_error != null)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              NasehText(
                                _error!,
                                style: NasehType.body.copyWith(
                                  color: _planLimited
                                      ? NasehPalette.of(context).ink
                                      : context.tone(NasehColors.danger500),
                                ),
                              ),
                              if (_planLimited)
                                TextButton(
                                  onPressed: () =>
                                      context.push('/subscription'),
                                  child: const NasehText('شوف بريميوم'),
                                ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                  child: Column(
                    children: [
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          spacing: 8,
                          children: [
                            _suggestion('متاحلي أصرف كام النهارده؟'),
                            _suggestion('حلّل مصاريفي'),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        key: AppTourAnchors.assistantInput,
                        padding: const EdgeInsetsDirectional.fromSTEB(
                          12,
                          4,
                          6,
                          4,
                        ),
                        decoration: BoxDecoration(
                          color: NasehPalette.of(context).surface,
                          border: Border.all(
                            color: NasehPalette.of(context).line,
                          ),
                          borderRadius: BorderRadius.circular(26),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _input,
                                focusNode: _focus,
                                enabled: !_busy,
                                maxLength: 2000,
                                maxLines: 4,
                                minLines: 1,
                                textInputAction: TextInputAction.send,
                                onSubmitted: (_) => _send(),
                                style: NasehType.body,
                                decoration: InputDecoration(
                                  hintText: nasehTranslate(
                                    context,
                                    'اكتب بالمصري...',
                                  ),
                                  filled: false,
                                  border: InputBorder.none,
                                  enabledBorder: InputBorder.none,
                                  focusedBorder: InputBorder.none,
                                  counterText: '',
                                  isDense: true,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            NasehIconButton(
                              icon: Lucide.send,
                              tooltip: 'ابعت السؤال',
                              style: NasehIconStyle.brand,
                              onPressed: _busy ? null : _send,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );

  Widget _suggestion(String text) => Material(
    color: NasehPalette.of(context).surface,
    shape: StadiumBorder(
      side: BorderSide(color: NasehPalette.of(context).line),
    ),
    child: InkWell(
      customBorder: const StadiumBorder(),
      onTap: _busy ? null : () => _suggest(text),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: 6,
          children: [
            const LucideIcon(Lucide.spark, size: 16),
            Text(text, style: NasehType.captionMedium),
          ],
        ),
      ),
    ),
  );

  Widget _messageWidget(_Message message, int index) {
    final action = message.action;
    final original = index > 0 ? _conversation.messages[index - 1].text : '';
    return Align(
      alignment: message.user ? Alignment.centerLeft : Alignment.centerRight,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 320),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 8,
          children: [
            _bubble(message.text, user: message.user),
            if (action != null)
              AssistantActionCard(
                action: action,
                busy: _busy,
                discarded: message.discarded,
                onConfirm: () => _changeAction(message, undo: false),
                onUndo: () => _changeAction(message, undo: true),
                onEdit: () => _edit(message, original),
              ),
          ],
        ),
      ),
    );
  }

  Widget _bubble(String text, {required bool user}) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
    decoration: BoxDecoration(
      color: user
          ? NasehPalette.of(context).ink
          : NasehPalette.of(context).surface,
      border: user ? null : Border.all(color: NasehPalette.of(context).line),
      borderRadius: BorderRadius.only(
        topLeft: Radius.circular(user ? 6 : 20),
        topRight: Radius.circular(user ? 20 : 6),
        bottomLeft: const Radius.circular(20),
        bottomRight: const Radius.circular(20),
      ),
    ),
    child: Text(
      text,
      textAlign: TextAlign.right,
      style: NasehType.body.copyWith(
        color: user
            ? NasehPalette.of(context).onInk
            : NasehPalette.of(context).ink,
      ),
    ),
  );
}
