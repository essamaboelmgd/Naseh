import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/connection_state.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/empty_state.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../auth/application/session_controller.dart';
import '../../record/presentation/record_sheet.dart';
import '../application/transaction_outbox.dart';
import '../data/transaction_drafts.dart';
import 'pending_tile.dart';
import '../../../core/localization/app_language.dart';

/// Everything recorded on this phone that the server does not have yet.
class PendingScreen extends ConsumerStatefulWidget {
  const PendingScreen({super.key});

  @override
  ConsumerState<PendingScreen> createState() => _PendingScreenState();
}

class _PendingScreenState extends ConsumerState<PendingScreen> {
  bool _busy = false;

  TransactionOutbox get _outbox => ref.read(transactionOutboxProvider);

  Future<void> _run(Future<void> Function() work) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await work();
    } on PlatformException {
      if (mounted) _say('الموبايل رفض يحفظ التغيير. جرّب تاني.');
      return;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
    if (mounted && ref.read(connectionProvider).offline) {
      _say('لسه مفيش نت. هتترفع لوحدها أول ما يرجع.');
    }
  }

  void _say(String message) => ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: NasehText(message)));

  Future<void> _delete(TransactionDraft draft) async {
    final mayHaveArrived = draft.isWaiting && draft.attempts > 0;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialog) => AlertDialog(
        title: const NasehText('تمسح العملية؟'),
        content: NasehText(
          mayHaveArrived
              ? tr(
                  'لو كانت وصلت قبل ما النت يقطع هتلاقيها في العمليات.',
                  'If it arrived before the connection dropped, you will find it in transactions.',
                )
              : tr(
                  'مش هتتسجل في حساباتك ومش هتقدر ترجّعها.',
                  'It will not be recorded in your accounts, and you cannot get it back.',
                ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: const NasehText('إلغاء'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialog, true),
            child: NasehText(
              'امسح',
              style: TextStyle(color: Theme.of(dialog).colorScheme.error),
            ),
          ),
        ],
      ),
    );
    if (confirmed == true && mounted) {
      await _run(() => _outbox.remove(draft));
    }
  }

  @override
  Widget build(BuildContext context) {
    if (ref.watch(sessionProvider).value is! SignedIn) {
      return const SizedBox.shrink();
    }
    final items = ref.watch(outboxItemsProvider).value;
    return Scaffold(
      appBar: const NasehAppBar(title: 'عمليات في انتظار الرفع'),
      body: items == null
          ? const Center(child: CircularProgressIndicator())
          : items.isEmpty
          ? const SingleChildScrollView(
              padding: EdgeInsets.all(20),
              child: EmptyState(
                icon: Lucide.check,
                title: 'كل عملياتك اترفعت',
                body:
                    'لو سجّلت عملية والنت مقطوع هتستنى هنا، وهتترفع لوحدها أول ما يرجع.',
              ),
            )
          : _content(items),
    );
  }

  Widget _content(List<TransactionDraft> items) {
    final waiting = items.where((item) => item.isWaiting).toList();
    final review = items.where((item) => !item.isWaiting).toList();
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        for (final draft in review) ...[
          _ReviewCard(
            draft: draft,
            busy: _busy,
            onEdit: () => showRecordSheet(context, pending: draft),
            onRetry: () => _run(() => _outbox.retry(draft)),
            onDelete: () => _delete(draft),
          ),
          const SizedBox(height: 14),
        ],
        if (waiting.isNotEmpty) ...[
          NasehCard(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 2, 4, 2),
            child: Column(
              children: [
                for (final draft in waiting)
                  Row(
                    children: [
                      Expanded(child: PendingTile(draft: draft)),
                      IconButton(
                        tooltip: nasehTranslate(context, 'امسح'),
                        onPressed: _busy ? null : () => _delete(draft),
                        icon: LucideIcon(
                          Lucide.trash,
                          size: 18,
                          color: NasehPalette.of(context).muted,
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          NasehText(
            'بتترفع لوحدها أول ما النت يرجع، ومش محسوبة في أرصدتك لحد ما تترفع.',
            textAlign: TextAlign.center,
            style: NasehType.caption.copyWith(
              color: NasehPalette.of(context).muted,
            ),
          ),
          const SizedBox(height: 16),
          NasehButton(
            label: 'ارفع دلوقتي',
            loading: _busy,
            onPressed: () => _run(_outbox.flush),
          ),
        ],
      ],
    );
  }
}

class _ReviewCard extends StatelessWidget {
  const _ReviewCard({
    required this.draft,
    required this.busy,
    required this.onEdit,
    required this.onRetry,
    required this.onDelete,
  });

  final TransactionDraft draft;
  final bool busy;
  final VoidCallback onEdit;
  final VoidCallback onRetry;
  final VoidCallback onDelete;

  String get _reason {
    if (draft.status == DraftStatus.review) {
      return tr(
        'محفوظة من نسخة قديمة. راجعها وابعتها.',
        'Saved by an older version. Check it, then send it.',
      );
    }
    final reason = draft.errorReason;
    if (draft.errorCode == 'CONFLICT' && reason == null) {
      return tr(
        'العملية دي وصلت قبل كده أو اتمسحت. امسحها من هنا.',
        'This transaction already arrived or was deleted. Delete it here.',
      );
    }
    return ApiException(409, draft.errorCode ?? '', {
      'reason': ?reason,
    }).message;
  }

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 10,
        children: [
          PendingTile(draft: draft),
          Row(
            spacing: 8,
            children: [
              LucideIcon(
                Lucide.alert,
                size: 16,
                color: context.tone(NasehColors.danger500),
              ),
              Expanded(child: NasehText(_reason, style: NasehType.caption)),
            ],
          ),
          Row(
            spacing: 8,
            children: [
              Expanded(
                child: NasehButton(
                  label: 'عدّل',
                  size: NasehButtonSize.medium,
                  onPressed: busy ? null : onEdit,
                ),
              ),
              Expanded(
                child: NasehButton(
                  label: 'حاول تاني',
                  size: NasehButtonSize.medium,
                  variant: NasehButtonVariant.secondary,
                  onPressed: busy ? null : onRetry,
                ),
              ),
              IconButton(
                tooltip: nasehTranslate(context, 'امسح'),
                onPressed: busy ? null : onDelete,
                icon: LucideIcon(
                  Lucide.trash,
                  size: 18,
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
