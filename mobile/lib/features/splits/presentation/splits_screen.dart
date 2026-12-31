import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/localization/app_language.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../debts/presentation/debt_widgets.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/split_models.dart';
import '../../finance/presentation/finance_widgets.dart';

/// Every bill the user split, newest first.
class SplitsScreen extends ConsumerWidget {
  const SplitsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(splitsProvider);
    final data = async.value;
    return Scaffold(
      appBar: const NasehAppBar(),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(splitsProvider);
          await ref
              .read(splitsProvider.future)
              .then<void>((_) {}, onError: (Object _) {});
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          children: [
            const PageHeader(
              title: 'قسّم فاتورة',
              subtitle: 'اقسم الحساب على صحابك، وهنتابع مين دفع.',
              showBack: false,
            ),
            const SizedBox(height: 16),
            NasehButton(
              label: 'فاتورة جديدة',
              icon: Lucide.plus,
              onPressed: () => context.push('/splits/new'),
            ),
            const SizedBox(height: 16),
            if (data == null)
              AsyncBody(
                error: async.hasError ? errorMessage(async.error!) : null,
                onRetry: () => ref.invalidate(splitsProvider),
              )
            else if (data.items.isEmpty)
              const _EmptySplits()
            else
              for (final split in data.items) _SplitCard(split: split),
          ],
        ),
      ),
    );
  }
}

class _SplitCard extends StatelessWidget {
  const _SplitCard({required this.split});

  final SplitSummary split;

  @override
  Widget build(BuildContext context) {
    final done = split.settledCount >= split.participantCount;
    final share = split.participantCount == 0
        ? 0.0
        : split.settledCount * 100 / split.participantCount;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        child: InkWell(
          onTap: () => context.push('/splits/${split.id}'),
          borderRadius: BorderRadius.circular(NasehRadius.md),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const IconBadge(icon: Lucide.split, tone: 'violet'),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            split.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NasehTextStyles.bodyStrong,
                          ),
                          QuietText(
                            formatPattern(
                              'd MMMM y',
                              split.occurredAt.toLocal(),
                            ),
                          ),
                        ],
                      ),
                    ),
                    MoneyText(split.total, currency: split.currency),
                  ],
                ),
                const SizedBox(height: 12),
                ShareBar(
                  share: share,
                  color: done
                      ? NasehColors.brand500
                      : context.tone(NasehColors.violet500),
                ),
                const SizedBox(height: 6),
                QuietText(
                  tr(
                    'سدّد ${formatCount(split.settledCount)} من ${formatCount(split.participantCount)}${split.claimedCount > 0 ? ' · ${formatCount(split.claimedCount)} بيقولوا إنهم دفعوا' : ''}',
                    '${formatCount(split.settledCount)} of ${formatCount(split.participantCount)}${split.claimedCount > 0 ? ' · ${formatCount(split.claimedCount)} say they paid' : ''}',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _EmptySplits extends StatelessWidget {
  const _EmptySplits();

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: context.tone(NasehColors.violet50),
                borderRadius: BorderRadius.circular(NasehRadius.md),
              ),
              child: LucideIcon(
                Lucide.split,
                color: context.tone(NasehColors.violet500),
              ),
            ),
            const SizedBox(height: 14),
            const NasehText('لسه مقسمتش فواتير', style: NasehTextStyles.h3),
            const SizedBox(height: 6),
            NasehText(
              'اكتب الفاتورة والأشخاص، وهنحسب نصيب كل واحد ونسجّله ديون.',
              textAlign: TextAlign.center,
              style: NasehTextStyles.body.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
