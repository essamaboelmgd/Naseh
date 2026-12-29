import '../../../core/localization/naseh_localizations.dart';
import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/debt_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import 'debt_style.dart';
import '../../../core/localization/app_language.dart';

const _searchDelay = Duration(milliseconds: 250);

/// Who the user picked. A null [personId] is a new name to create.
class PersonChoice {
  const PersonChoice({required this.name, this.personId});

  final String name;
  final String? personId;
}

/// Opens a searchable list of people. Null when dismissed.
Future<PersonChoice?> showPersonPicker(
  BuildContext context, {
  String title = 'اختار الشخص',
  bool allowNew = true,
  Set<String> excludeIds = const {},
}) => showModalBottomSheet<PersonChoice>(
  context: context,
  useRootNavigator: true,
  isScrollControlled: true,
  useSafeArea: true,
  showDragHandle: true,
  builder: (_) =>
      PersonPicker(title: title, allowNew: allowNew, excludeIds: excludeIds),
);

class PersonPicker extends ConsumerStatefulWidget {
  const PersonPicker({
    super.key,
    required this.title,
    required this.allowNew,
    required this.excludeIds,
  });

  final String title;
  final bool allowNew;
  final Set<String> excludeIds;

  @override
  ConsumerState<PersonPicker> createState() => _PersonPickerState();
}

class _PersonPickerState extends ConsumerState<PersonPicker> {
  String _query = '';
  Timer? _debounce;

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _onChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(_searchDelay, () {
      if (mounted) setState(() => _query = text.trim());
    });
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(peopleProvider(_query));
    final people = [
      for (final person in async.value?.people ?? const <Person>[])
        if (!widget.excludeIds.contains(person.id)) person,
    ];
    final typed = _query;
    final exact = people.any((p) => p.name == typed);

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: FractionallySizedBox(
        heightFactor: 0.85,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  NasehText(widget.title, style: NasehTextStyles.h2),
                  const SizedBox(height: 12),
                  TextField(
                    autofocus: true,
                    onChanged: _onChanged,
                    decoration: InputDecoration(
                      hintText: nasehTranslate(context, 'دوّر بالاسم'),
                      prefixIcon: const FieldIcon(Lucide.search),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                children: [
                  if (widget.allowNew && typed.isNotEmpty && !exact)
                    ListTile(
                      leading: LucideIcon(
                        Lucide.user,
                        color: context.tone(NasehColors.brand600),
                      ),
                      title: Text(tr('ضيف "$typed"', 'Add "$typed"')),
                      onTap: () =>
                          Navigator.pop(context, PersonChoice(name: typed)),
                    ),
                  if (async.value == null)
                    AsyncBody(
                      error: async.hasError ? errorMessage(async.error!) : null,
                      onRetry: () => ref.invalidate(peopleProvider(_query)),
                    )
                  else if (people.isEmpty && typed.isEmpty)
                    const Padding(
                      padding: EdgeInsets.all(24),
                      child: NasehText(
                        'لسه مفيش ناس. اكتب اسم عشان تضيف أول شخص.',
                        textAlign: TextAlign.center,
                        style: NasehTextStyles.body,
                      ),
                    )
                  else
                    for (final person in people)
                      ListTile(
                        leading: PersonAvatar(name: person.name, size: 40),
                        title: Text(person.name),
                        subtitle: person.debtCount == 0
                            ? null
                            : Text(debtCount(person.debtCount)),
                        onTap: () => Navigator.pop(
                          context,
                          PersonChoice(name: person.name, personId: person.id),
                        ),
                      ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
