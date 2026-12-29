import 'package:material_ui/material_ui.dart';

import '../icons/lucide_icon.dart';
import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import '../localization/app_language.dart';

/// A form field whose choices live in a compact, searchable sheet.
class NasehSelectField<T> extends FormField<T> {
  NasehSelectField({
    super.key,
    required List<DropdownMenuItem<T>> items,
    required ValueChanged<T?>? onChanged,
    super.initialValue,
    InputDecoration decoration = const InputDecoration(),
    super.validator,
    bool isExpanded = true,
    double? menuMaxHeight,
    Widget? hint,
    String? title,
  }) : super(
         builder: (state) {
           final context = state.context;
           final palette = NasehPalette.of(context);
           final selected = items
               .where((item) => item.value == state.value)
               .firstOrNull;
           final hintLabel = _itemLabel(hint);
           final label =
               title ??
               decoration.labelText ??
               (hintLabel.isEmpty
                   ? (Localizations.localeOf(context).languageCode == 'en'
                         ? 'Select'
                         : tr('اختار', 'Choose'))
                   : hintLabel);
           return Semantics(
             button: true,
             enabled: onChanged != null,
             label: label,
             value: selected == null
                 ? ''
                 : nasehTranslate(context, _itemLabel(selected.child)),
             child: InkWell(
               borderRadius: BorderRadius.circular(NasehShape.field),
               onTap: onChanged == null
                   ? null
                   : () async {
                       final index = await _openSelectSheet(
                         context,
                         items,
                         state.value,
                         label,
                       );
                       if (index == null || !state.mounted) return;
                       final value = items[index].value;
                       state.didChange(value);
                       onChanged(value);
                     },
               child: InputDecorator(
                 isEmpty: selected == null,
                 decoration: decoration.copyWith(
                   errorText: state.errorText ?? decoration.errorText,
                   suffixIcon: Center(
                     widthFactor: 1,
                     heightFactor: 1,
                     child: LucideIcon(
                       Lucide.chevronDown,
                       size: 20,
                       color: palette.subtle,
                     ),
                   ),
                 ),
                 child: SizedBox(
                   height: 24,
                   child: Align(
                     alignment: AlignmentDirectional.centerStart,
                     child: selected?.child ?? hint ?? const SizedBox.shrink(),
                   ),
                 ),
               ),
             ),
           );
         },
       );
}

String _itemLabel(Widget? child) => switch (child) {
  Text(:final data) => data ?? '',
  NasehText(:final label) => label,
  Row(:final children) =>
    children.map(_itemLabel).where((s) => s.isNotEmpty).join(' '),
  _ => '',
};

Future<int?> _openSelectSheet<T>(
  BuildContext context,
  List<DropdownMenuItem<T>> items,
  T? selected,
  String title,
) => showModalBottomSheet<int>(
  context: context,
  isScrollControlled: true,
  showDragHandle: false,
  builder: (sheetContext) {
    var query = '';
    final palette = NasehPalette.of(sheetContext);
    return StatefulBuilder(
      builder: (context, setSheetState) {
        final indices = [
          for (var i = 0; i < items.length; i++)
            if (nasehTranslate(
              context,
              _itemLabel(items[i].child),
            ).toLowerCase().contains(query.toLowerCase()))
              i,
        ];
        final maxHeight = MediaQuery.sizeOf(context).height * 0.6;
        return SafeArea(
          top: false,
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: maxHeight),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const SizedBox(height: 8),
                Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: palette.line,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 12, 20, 8),
                  child: Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: NasehText(title, style: NasehType.h3),
                  ),
                ),
                if (items.length > 8)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: TextField(
                      autofocus: false,
                      decoration: InputDecoration(
                        hintText:
                            Localizations.localeOf(context).languageCode == 'en'
                            ? 'Search'
                            : tr('ابحث', 'Search'),
                        prefixIcon: const Icon(Icons.search),
                      ),
                      onChanged: (value) => setSheetState(() => query = value),
                    ),
                  ),
                Flexible(
                  child: ListView.builder(
                    shrinkWrap: true,
                    itemCount: indices.length,
                    itemBuilder: (context, row) {
                      final index = indices[row];
                      final item = items[index];
                      final isSelected = item.value == selected;
                      return Semantics(
                        button: true,
                        selected: isSelected,
                        label: nasehTranslate(context, _itemLabel(item.child)),
                        child: InkWell(
                          onTap: item.enabled
                              ? () => Navigator.pop(context, index)
                              : null,
                          child: SizedBox(
                            height: 48,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 20,
                              ),
                              child: Row(
                                children: [
                                  Expanded(child: item.child),
                                  if (isSelected)
                                    LucideIcon(
                                      Lucide.check,
                                      size: 20,
                                      color: palette.brandInk,
                                    ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 8),
              ],
            ),
          ),
        );
      },
    );
  },
);
