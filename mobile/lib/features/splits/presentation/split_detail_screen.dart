import 'package:flutter/services.dart' show Clipboard, ClipboardData;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/config/app_config.dart';
import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/status_pill.dart';
import '../../debts/presentation/debt_style.dart';
import '../../debts/presentation/debt_widgets.dart';
import '../../debts/presentation/settle_sheet.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/split_models.dart';
import '../../finance/presentation/finance_widgets.dart';

final _day = DateFormat('EEEE d MMMM y', 'ar_EG');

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
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: NasehColors.danger500),
            child: Text(action),
          ),
        ],
      ),
    );
    return confirmed == true && mounted;
  }

  Future<void> _copyLink(SplitDetail split) async {
    final messenger = ScaffoldMessenger.of(context);
    await Clipboard.setData(ClipboardData(text: splitShareUrl(split)));
    messenger.showSnackBar(const SnackBar(content: Text('اتنسخ الرابط.')));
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
      title: 'سجّل إن ${participant.name} دفع',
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

    return Scaffold(
      appBar: const NasehAppBar(),
      body: split == null
          ? AsyncBody(
              error: async.hasError ? errorMessage(async.error!) : null,
              onRetry: () => ref.invalidate(splitDetailProvider(widget.id)),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                _Summary(split: split),
                const SizedBox(height: 16),
                _Participants(
                  split: split,
                  busy: _busy,
                  onSettle: (participant) => _settle(split, participant),
                ),
                ErrorText(_error),
                if (split.items.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  _Items(split: split),
                ],
                const SizedBox(height: 16),
                _ShareCard(
                  url: splitShareUrl(split),
                  busy: _busy,
                  onCopy: () => _copyLink(split),
                  onRegenerate: _regenerate,
                ),
                const SizedBox(height: 16),
                NasehButton(
                  label: 'امسح الفاتورة',
                  variant: NasehButtonVariant.danger,
                  icon: Lucide.trash,
                  onPressed: _busy ? null : _delete,
                ),
              ],
            ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.split});

  final SplitDetail split;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const IconBadge(icon: Lucide.split, tone: 'violet', size: 48),
            const SizedBox(height: 12),
            Text(split.title, style: NasehTextStyles.h2),
            QuietText(_day.format(split.occurredAt.toLocal())),
            const SizedBox(height: 16),
            MoneyText(
              split.total,
              currency: split.currency,
              style: NasehTextStyles.numberXl,
            ),
            const SizedBox(height: 12),
            FactRow(
              label: 'قبل الضريبة',
              value: formatMoney(split.subtotal, currency: split.currency),
            ),
            if (split.taxAmount > 0)
              FactRow(
                label: 'الضريبة',
                value: formatMoney(split.taxAmount, currency: split.currency),
              ),
            if (split.serviceAmount > 0)
              FactRow(
                label: 'الخدمة',
                value: formatMoney(
                  split.serviceAmount,
                  currency: split.currency,
                ),
              ),
            FactRow(
              label: 'اللي دفع',
              value: split.paidByMe ? 'أنا' : 'حد تاني',
            ),
            if (split.account != null)
              FactRow(label: 'الحساب', value: split.account!.name),
          ],
        ),
      ),
    );
  }
}

class _Participants extends StatelessWidget {
  const _Participants({
    required this.split,
    required this.busy,
    required this.onSettle,
  });

  final SplitDetail split;
  final bool busy;
  final ValueChanged<SplitParticipant> onSettle;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('نصيب كل واحد', style: NasehTextStyles.h3),
            const SizedBox(height: 8),
            for (final participant in split.participants)
              _ParticipantRow(
                participant: participant,
                currency: split.currency,
                canSettle: split.paidByMe && !busy,
                onSettle: () => onSettle(participant),
              ),
          ],
        ),
      ),
    );
  }
}

class _ParticipantRow extends StatelessWidget {
  const _ParticipantRow({
    required this.participant,
    required this.currency,
    required this.canSettle,
    required this.onSettle,
  });

  final SplitParticipant participant;
  final String currency;
  final bool canSettle;
  final VoidCallback onSettle;

  @override
  Widget build(BuildContext context) {
    final (label, color) = _state;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              PersonAvatar(name: participant.name, size: 40),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(participant.name, style: NasehTextStyles.bodyStrong),
                    const SizedBox(height: 2),
                    StatusPill(
                      label: label,
                      color: color,
                      background: color.withValues(alpha: 0.12),
                    ),
                  ],
                ),
              ),
              MoneyText(participant.share, currency: currency),
            ],
          ),
          if (!participant.isMe && !participant.isSettled && canSettle)
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton(
                onPressed: onSettle,
                child: const Text('سجّل إنه دفع'),
              ),
            ),
        ],
      ),
    );
  }

  (String, Color) get _state {
    if (participant.isMe) return ('نصيبك', NasehColors.ink600);
    if (participant.isSettled) return ('سدّد', NasehColors.brand600);
    if (participant.isClaimed) return ('بيقول إنه دفع', NasehColors.warning500);
    return ('لسه', NasehColors.ink600);
  }
}

class _Items extends StatelessWidget {
  const _Items({required this.split});

  final SplitDetail split;

  String _names(SplitItem item) => [
    for (final participant in split.participants)
      if (item.assignees.contains(participant.id)) participant.name,
  ].join('، ');

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('الأصناف', style: NasehTextStyles.h3),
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

class _ShareCard extends StatelessWidget {
  const _ShareCard({
    required this.url,
    required this.busy,
    required this.onCopy,
    required this.onRegenerate,
  });

  final String url;
  final bool busy;
  final VoidCallback onCopy;
  final VoidCallback onRegenerate;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('رابط المشاركة', style: NasehTextStyles.h3),
            const SizedBox(height: 4),
            const QuietText('ابعته لصحابك يشوفوا نصيبهم ويقولوا إنهم دفعوا.'),
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: NasehColors.bgSoft,
                borderRadius: BorderRadius.circular(NasehRadius.sm),
              ),
              child: Text(
                url,
                textDirection: TextDirection.ltr,
                style: NasehTextStyles.caption,
              ),
            ),
            const SizedBox(height: 12),
            NasehButton(
              label: 'انسخ الرابط',
              variant: NasehButtonVariant.secondary,
              icon: Lucide.copy,
              onPressed: onCopy,
            ),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton(
                onPressed: busy ? null : onRegenerate,
                child: const Text('اعمل رابط جديد'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
