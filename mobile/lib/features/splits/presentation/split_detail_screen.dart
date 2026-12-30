import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/config/app_config.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/platform/web_pages.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_icon_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../../core/theme/app_theme.dart';
import '../../debts/presentation/debt_widgets.dart';
import '../../debts/presentation/settle_sheet.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/split_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../auth/application/session_controller.dart';
import 'rename_split_sheet.dart';
import 'split_detail_parts.dart';
import '../../../core/localization/app_language.dart';

/// The link a split is shared at, on the public web page.
String splitShareUrl(SplitDetail split) =>
    '${AppConfig.webOrigin}${split.publicUrlPath}';

class SplitDetailScreen extends ConsumerStatefulWidget {
  const SplitDetailScreen({super.key, required this.id});

  final String id;

  @override
  ConsumerState<SplitDetailScreen> createState() => _SplitDetailScreenState();
}

class _SplitDetailScreenState extends ConsumerState<SplitDetailScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<void> Function(FinanceActions actions) action,
  ) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action(ref.read(financeActionsProvider));
      if (mounted) setState(() => _busy = false);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = error.message;
        });
      }
    }
  }

  Future<bool> _confirm(String title, String message, String action) async {
    final confirmed = await showNasehConfirm(
      context,
      title: title,
      message: message,
      confirmLabel: action,
    );
    return confirmed == true && mounted;
  }

  Future<void> _copyLink(SplitDetail split) async {
    final messenger = ScaffoldMessenger.of(context);
    await Clipboard.setData(ClipboardData(text: splitShareUrl(split)));
    messenger.showSnackBar(const SnackBar(content: NasehText('اتنسخ الرابط.')));
  }

  Future<void> _share(SplitDetail split) async {
    final messenger = ScaffoldMessenger.of(context);
    final opened = await openWhatsApp(
      '${split.title}: ${splitShareUrl(split)}',
    );
    if (opened) return;
    messenger.showSnackBar(
      const SnackBar(content: NasehText('مقدرناش نفتح واتساب. جرّب تاني.')),
    );
  }

  Future<void> _regenerate() async {
    final confirmed = await _confirm(
      'تعمل رابط جديد؟',
      'الرابط القديم هيقف شغل، وأي حد معاه هيحتاج الجديد.',
      'اعمل رابط جديد',
    );
    if (!confirmed || !mounted) return;
    await _run((actions) => actions.regenerateSplitToken(widget.id));
  }

  Future<void> _settle(SplitDetail split, SplitParticipant participant) async {
    final choice = await showSettleSheet(
      context,
      title: tr(
        'سجّل إن ${participant.name} دفع',
        'Record that ${participant.name} paid',
      ),
      message: formatMoney(participant.share, currency: split.currency),
      confirmLabel: 'سجّل',
      accountLabel: 'هيدخل في حساب',
    );
    if (choice == null || !mounted) return;
    await _run(
      (actions) => actions.settleParticipant(
        widget.id,
        participant.id,
        accountId: choice.accountOrNull,
      ),
    );
  }

  Future<void> _delete() async {
    final confirmed = await _confirm(
      'تمسح الفاتورة دي؟',
      'الفاتورة والديون والعمليات اللي اتسجّلت منها هتتمسح.',
      'امسحها',
    );
    if (!confirmed || !mounted) return;
    final router = GoRouter.of(context);
    await _run((actions) async {
      await actions.deleteSplit(widget.id);
      router.pop();
    });
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(splitDetailProvider(widget.id));
    final split = async.value;
    final me = ref.watch(meProvider).user.name;

    return Scaffold(
      appBar: NasehAppBar(
        title: 'قسّم الفاتورة',
        action: split == null
            ? null
            : NasehIconButton(
                icon: Lucide.edit,
                tooltip: tr('غيّر الاسم', 'Rename'),
                onPressed: _busy
                    ? null
                    : () => showRenameSplitSheet(context, split),
              ),
      ),
      body: split == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(splitDetailProvider(widget.id)),
            )
          : Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 34),
              child: Column(
                children: [
                  Expanded(
                    child: ListView(
                      padding: EdgeInsets.zero,
                      children: [
                        SplitTotalCard(split: split),
                        const SizedBox(height: 14),
                        NasehSegments<SplitMethod>(
                          options: const {
                            SplitMethod.equal: 'بالتساوي',
                            SplitMethod.items: 'بالأصناف',
                          },
                          selected: split.method,
                          onSelected: (_) {},
                        ),
                        const SizedBox(height: 14),
                        SplitParticipants(
                          split: split,
                          myName: me,
                          canSettle: split.paidByMe && !_busy,
                          onSettle: (participant) =>
                              _settle(split, participant),
                        ),
                        ErrorText(_error),
                        if (split.items.isNotEmpty) ...[
                          const SizedBox(height: 14),
                          _Items(split: split),
                        ],
                        const SizedBox(height: 14),
                        SplitLinkCard(
                          url: splitShareUrl(split),
                          onCopy: () => _copyLink(split),
                        ),
                        const SizedBox(height: 14),
                        NasehText(
                          'اللي معاهوش ناصح يقدر يفتح اللينك ويشوف نصيبه ويدفع بإنستاباي.',
                          style: NasehType.caption.copyWith(
                            color: NasehPalette.of(context).muted,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            TextButton(
                              onPressed: _busy ? null : _regenerate,
                              child: const NasehText('اعمل رابط جديد'),
                            ),
                            TextButton(
                              onPressed: _busy ? null : _delete,
                              style: TextButton.styleFrom(
                                foregroundColor: context.tone(
                                  NasehColors.danger600,
                                ),
                              ),
                              child: const NasehText('امسح الفاتورة'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  NasehButton(
                    label: 'ابعت للكل على واتساب',
                    icon: Lucide.send,
                    onPressed: () => _share(split),
                  ),
                ],
              ),
            ),
    );
  }
}

class _Items extends StatelessWidget {
  const _Items({required this.split});

  final SplitDetail split;

  String _names(SplitItem item) => [
    for (final participant in split.participants)
      if (item.assignees.contains(participant.id))
        participant.isMe ? tr('أنا', 'Me') : participant.name,
  ].join(tr('، ', ', '));

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const NasehText('الأصناف', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            for (final item in split.items)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.quantity > 1
                                ? '${item.name} × ${formatCount(item.quantity)}'
                                : item.name,
                            style: NasehTextStyles.bodyStrong,
                          ),
                          QuietText(_names(item)),
                        ],
                      ),
                    ),
                    MoneyText(item.lineTotal, currency: split.currency),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
