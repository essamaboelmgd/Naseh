import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/planning_models.dart';
import '../application/recurring_form.dart';
import 'recurring_form_screen.dart';
import 'recurring_style.dart';

const _maxRows = 3;

/// Payments the server noticed repeating, each one tap from being tracked.
class RecurringSuggestions extends ConsumerWidget {
  const RecurringSuggestions({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final suggestions = ref.watch(recurringSuggestionsProvider).value;
    if (suggestions == null || suggestions.isEmpty) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: NasehCard(
        color: context.tone(NasehColors.brand50),
        bordered: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 10,
          children: [
            NasehText('لقينا اشتراكات بتتكرر', style: NasehType.h3),
            for (final suggestion in suggestions.take(_maxRows))
              _SuggestionRow(suggestion: suggestion),
          ],
        ),
      ),
    );
  }
}

class _SuggestionRow extends StatelessWidget {
  const _SuggestionRow({required this.suggestion});

  final RecurringSuggestion suggestion;

  @override
  Widget build(BuildContext context) {
    final amount = formatMoney(
      suggestion.amount,
      currency: suggestion.currency,
    );
    return Row(
      spacing: 12,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(suggestion.name, style: NasehType.bodyStrong),
              Text(
                '$amount · ${frequencyLabels[suggestion.frequency]}',
                style: NasehType.caption.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
            ],
          ),
        ),
        NasehButton(
          label: 'تابعها',
          size: NasehButtonSize.small,
          expand: false,
          onPressed: () => showRecurringForm(
            context,
            prefill: RecurringForm.suggested(suggestion),
          ),
        ),
      ],
    );
  }
}
