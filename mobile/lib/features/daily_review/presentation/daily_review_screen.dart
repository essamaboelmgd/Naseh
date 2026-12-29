import '../../../core/format/format.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../recurring/application/due_label.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/application/record_form.dart';
import '../../record/presentation/record_sheet.dart';
import '../../transactions/presentation/transaction_detail_screen.dart';
import '../data/daily_review_repository.dart';
import '../data/daily_review_provider.dart';
import 'quick_expense_dialog.dart';
import '../../../core/localization/app_language.dart';

class DailyReviewScreen extends ConsumerStatefulWidget {
  const DailyReviewScreen({super.key});

  @override
  ConsumerState<DailyReviewScreen> createState() => _DailyReviewScreenState();
}

class _DailyReviewScreenState extends ConsumerState<DailyReviewScreen> {
  DailyReview? _review;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final review = await ref.read(dailyReviewRepositoryProvider).load();
      if (mounted) setState(() => _review = review);
    } on Object catch (error) {
      if (mounted) setState(() => _error = errorMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _complete() async {
    if (_busy || _review?.reviewed == true) return;
    setState(() => _busy = true);
    try {
      final review = await ref.read(dailyReviewRepositoryProvider).complete();
      ref.invalidate(dailyReviewProvider);
      if (mounted) setState(() => _review = review);
    } on Object catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(errorMessage(error))));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _add(String suggestion) async {
    if (suggestion == 'حاجة تانية') {
      await showRecordSheet(context, type: RecordType.expense);
    } else {
      await showDialog<void>(
        context: context,
        builder: (_) => QuickExpenseDialog(title: suggestion),
      );
    }
    if (mounted && !_busy) await _load();
  }

  Future<void> _open(ReviewTransaction transaction) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute(
        builder: (_) => TransactionDetailScreen(id: transaction.id),
      ),
    );
    if (mounted && !_busy) await _load();
  }

  @override
  Widget build(BuildContext context) {
    final review = _review;
    return Scaffold(
      appBar: const NasehAppBar(title: 'مراجعة النهارده', showBack: true),
      body: SafeArea(
        top: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
              child: review == null
                  ? AsyncBody(error: _error, onRetry: _load)
                  : Column(
                      children: [
                        Expanded(
                          child: ListView(
                            children: [
                              _StreakCard(review: review),
                              const SizedBox(height: 14),
                              SectionHeader(
                                title: 'صح ولا محتاج تعديل؟',
                                action: tr(
                                  '${review.transactions.length} عمليات',
                                  'Transactions: ${review.transactions.length}',
                                ),
                              ),
                              const SizedBox(height: 14),
                              if (review.transactions.isEmpty)
                                const NasehCard(
                                  child: NasehText(
                                    'مفيش عمليات للمراجعة النهارده.',
                                  ),
                                )
                              else
                                NasehCard(
                                  radius: 20,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 16,
                                    vertical: 2,
                                  ),
                                  child: Column(
                                    children: [
                                      for (final item in review.transactions)
                                        _ReviewRow(
                                          item: item,
                                          onTap: () => _open(item),
                                        ),
                                    ],
                                  ),
                                ),
                              const SizedBox(height: 14),
                              _ForgotCard(onAdd: _add),
                              if (_error != null)
                                TextButton(
                                  onPressed: _load,
                                  child: Text(_error!),
                                ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        NasehButton(
                          label: review.reviewed
                              ? tr('تمت المراجعة', 'Reviewed')
                              : tr('تمام، خلّصت المراجعة', 'Complete review'),
                          icon: Lucide.check,
                          loading: _busy,
                          onPressed: review.reviewed ? null : _complete,
                        ),
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

class _StreakCard extends StatelessWidget {
  const _StreakCard({required this.review});

  final DailyReview review;
  static List<String> get _weekdays => [
    tr('ن', 'M'),
    tr('ت', 'T'),
    tr('أر', 'W'),
    tr('خ', 'T'),
    tr('ج', 'F'),
    tr('س', 'S'),
    tr('ح', 'S'),
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [NasehColors.brand400, NasehColors.brand500],
          stops: [0, 0.71429],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const LucideIcon(Lucide.fire, size: 22, color: Colors.white),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  review.streak == 0
                      ? tr('ابدأ سلسلتك النهارده', 'Start your streak today')
                      : tr(
                          '${dayCount(review.streak)} ورا بعض!',
                          '${dayCount(review.streak)} in a row!',
                        ),
                  style: NasehType.h2.copyWith(color: Colors.white),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              for (final day in review.days)
                Expanded(
                  child: Column(
                    children: [
                      Container(
                        width: 34,
                        height: 34,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: day.active
                              ? Colors.white
                              : const Color(0x33FFFFFF),
                        ),
                        alignment: Alignment.center,
                        child: day.active
                            ? const LucideIcon(
                                Lucide.check,
                                size: 16,
                                color: NasehColors.brand500,
                              )
                            : null,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _weekdays[day.date.weekday - 1],
                        style: NasehType.micro.copyWith(
                          color: const Color(0xD9FFFFFF),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            review.transactions.isEmpty
                ? tr(
                    'دقيقة كل يوم بتخلي أرقامك صح.',
                    'A minute a day keeps your numbers right.',
                  )
                : tr(
                    'دقيقة كل يوم بتخلي أرقامك صح. راجع عملياتك وخلّص.',
                    'A minute a day keeps your numbers right. Review your transactions and you’re done.',
                  ),
            style: NasehType.caption.copyWith(color: const Color(0xD9FFFFFF)),
          ),
        ],
      ),
    );
  }
}

class _ReviewRow extends StatelessWidget {
  const _ReviewRow({required this.item, required this.onTap});

  final ReviewTransaction item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final income = item.type == 'INCOME' || item.type == 'REFUND';
    final title = item.title?.trim();
    final toAccount = item.toAccountName?.trim() ?? '';
    final (icon, tone) = switch (item.type) {
      'TRANSFER' => (Lucide.swap, 'gray'),
      _ when item.categoryIcon != null => (
        categoryIcon(item.categoryIcon!),
        item.categoryTone ?? 'gray',
      ),
      _ when income => (Lucide.wallet, 'green'),
      _ => (Lucide.tag, 'gray'),
    };
    final typeLabel = switch (item.type) {
      'INCOME' => tr('دخل', 'Income'),
      'REFUND' => tr('استرداد', 'Refund'),
      'TRANSFER' when toAccount.isNotEmpty => tr(
        'تحويل لـ$toAccount',
        'Transfer to $toAccount',
      ),
      'TRANSFER' => tr('تحويل', 'Transfer'),
      'EXPENSE' => tr('مصروف', 'Expense'),
      _ => tr('عملية', 'Transaction'),
    };
    final category = storedName(item.categoryName?.trim() ?? '');
    final name = title == null || title.isEmpty
        ? (category.isEmpty ? typeLabel : category)
        : title;
    final details = [
      if (category.isNotEmpty && category != name) category,
      if (item.accountName?.trim() case final name? when name.isNotEmpty) name,
    ];
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(
          children: [
            IconBadge(icon: icon, tone: tone),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: NasehType.bodyStrong,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  Text(
                    details.isEmpty ? typeLabel : joinDetails(details),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: NasehType.caption.copyWith(
                      color: NasehPalette.of(context).muted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            MoneyText(
              income ? item.amount.abs() : -item.amount.abs(),
              currency: item.currency,
              signed: true,
              color: NasehPalette.of(context).ink,
            ),
            const SizedBox(width: 10),
            Container(
              width: 24,
              height: 24,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: NasehColors.brand500,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const LucideIcon(
                Lucide.check,
                size: 14,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ForgotCard extends StatelessWidget {
  const _ForgotCard({required this.onAdd});
  final ValueChanged<String> onAdd;

  @override
  Widget build(BuildContext context) {
    const suggestions = [
      ('قهوة', Lucide.food),
      ('مواصلات', Lucide.car),
      ('سوبر ماركت', Lucide.bag),
      ('حاجة تانية', Lucide.plus),
    ];
    return NasehCard(
      radius: 20,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          NasehText('نسيت حاجة النهارده؟', style: NasehType.bodyStrong),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final (label, icon) in suggestions)
                Material(
                  color: NasehPalette.of(context).soft,
                  shape: const StadiumBorder(),
                  child: InkWell(
                    onTap: () => onAdd(label),
                    customBorder: const StadiumBorder(),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          LucideIcon(icon, size: 16),
                          const SizedBox(width: 6),
                          NasehText(label, style: NasehType.captionMedium),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
