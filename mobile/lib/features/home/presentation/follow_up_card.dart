import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/follow_up.dart';

/// Budgets, goals and debts in one card: each opens its page and says the one
/// thing worth knowing about it now.
class FollowUpCard extends StatelessWidget {
  const FollowUpCard({super.key, required this.dashboard});

  final Dashboard dashboard;

  @override
  Widget build(BuildContext context) {
    return NasehCard(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: NasehText('ميزانياتك وأهدافك وديونك', style: NasehType.h3),
          ),
          const SizedBox(height: 4),
          _Row(
            icon: Lucide.pie,
            tone: 'orange',
            label: 'الميزانيات',
            signal: budgetsSignal(dashboard.budgets, dashboard.currency),
            location: '/planning/budgets',
          ),
          _Row(
            icon: Lucide.target,
            tone: 'green',
            label: 'الأهداف',
            signal: goalsSignal(dashboard.goals, dashboard.currency),
            location: '/planning/goals',
          ),
          _Row(
            icon: Lucide.swap,
            tone: 'blue',
            label: 'الديون',
            signal: debtsSignal(dashboard.debts, dashboard.currency),
            location: '/debts',
          ),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({
    required this.icon,
    required this.tone,
    required this.label,
    required this.signal,
    required this.location,
  });

  final LucideIconData icon;
  final String tone;
  final String label;
  final FollowUpSignal signal;
  final String location;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final text = signal.text;
    final alert = signal.alert;
    return Semantics(
      button: true,
      child: InkWell(
        onTap: () => context.push(location),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Row(
            spacing: 12,
            children: [
              IconBadge(icon: icon, tone: tone, size: 36),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    NasehText(label, style: NasehType.bodyStrong),
                    if (text != null)
                      Text(
                        text,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: NasehType.caption.copyWith(color: palette.muted),
                      ),
                    if (alert != null)
                      Text(
                        alert,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: NasehType.captionMedium.copyWith(
                          color: context.tone(NasehColors.danger500),
                        ),
                      ),
                  ],
                ),
              ),
              LucideIcon(
                forwardChevron(context),
                size: 18,
                color: palette.subtle,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
