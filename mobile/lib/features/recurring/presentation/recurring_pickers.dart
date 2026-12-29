import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../finance/data/finance_models.dart';
import '../../record/presentation/record_fields.dart';
import '../application/due_label.dart';
import '../application/recurring_form.dart';
import '../../../core/localization/app_language.dart';

const _remindChoices = [0, 1, 2, 3, 5, 7, 14];

Future<T?> _sheet<T>(BuildContext context, Widget child) =>
    showModalBottomSheet<T>(
      context: context,
      useRootNavigator: true,
      showDragHandle: true,
      useSafeArea: true,
      isScrollControlled: true,
      builder: (_) => SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 34),
        child: SizedBox(width: double.infinity, child: child),
      ),
    );

/// Completes with the id of the category tapped.
Future<String?> showCategorySheet(
  BuildContext context, {
  required List<Category> categories,
  required String selectedId,
}) => _sheet<String>(
  context,
  Builder(
    builder: (context) => CategoryChips(
      categories: categories,
      selectedId: selectedId,
      error: null,
      onSelected: (id) => Navigator.pop(context, id),
    ),
  ),
);

/// Completes with how many days ahead to remind.
Future<int?> showReminderSheet(BuildContext context, {required int selected}) =>
    _sheet<int>(
      context,
      Builder(
        builder: (context) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 14,
          children: [
            NasehText('فكّرني', style: NasehType.h3),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final days in {
                  ..._remindChoices,
                  selected.clamp(0, maxRemindDays),
                })
                  NasehChip(
                    label: days == 0
                        ? tr('يوم الدفع', 'Payment day')
                        : tr(
                            'قبلها بـ${dayCount(days)}',
                            '${dayCount(days)} before',
                          ),
                    selected: days == selected,
                    onTap: () => Navigator.pop(context, days),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
