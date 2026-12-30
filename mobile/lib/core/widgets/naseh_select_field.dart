import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../format/fold_text.dart';
import '../icons/lucide_icon.dart';
import '../localization/app_language.dart';
import '../localization/naseh_localizations.dart';
import '../theme/app_theme.dart';
import 'sheet_parts.dart';

/// A form field whose choices live in a searchable sheet.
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
           final selected = items
               .where((item) => item.value == state.value)
               .firstOrNull;
           final hintLabel = _itemLabel(hint);
           final label =
               title ??
               decoration.labelText ??
               (hintLabel.isEmpty
                   ? _say(context, tr('اختار', 'Choose'), 'Select')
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
                       final index = await showSelectSheet<int>(
                         context,
                         (_) => _OptionsSheet<T>(
                           items: items,
                           selected: state.value,
                           title: label,
                         ),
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
                   suffixIcon: const FieldIcon(Lucide.chevronDown),
                 ),
                 child: ConstrainedBox(
                   constraints: const BoxConstraints(minHeight: 24),
                   child: Align(
                     alignment: AlignmentDirectional.centerStart,
                     heightFactor: 1,
                     child: selected?.child ?? hint ?? const SizedBox.shrink(),
                   ),
                 ),
               ),
             ),
           );
         },
       );
}

String _say(BuildContext context, String own, String english) =>
    Localizations.localeOf(context).languageCode == 'en' ? english : own;

String _itemLabel(Widget? child) => switch (child) {
  Text(:final data) => data ?? '',
  NasehText(:final label) => label,
  Row(:final children) =>
    children.map(_itemLabel).where((s) => s.isNotEmpty).join(' '),
  _ => '',
};

/// Opens a sheet of choices, the same way for every picker in the app.
Future<R?> showSelectSheet<R>(BuildContext context, WidgetBuilder builder) =>
    showModalBottomSheet<R>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: builder,
    );

/// The frame of a sheet of choices: title, optional search box and the rows.
class SelectSheet extends StatelessWidget {
  const SelectSheet({
    super.key,
    required this.title,
    required this.child,
    this.onSearch,
    this.searchHint,
    this.autofocus = false,
    this.heightFactor = 0.75,
    this.fill = false,
  });

  final String title;
  final Widget child;

  /// Shows the search box when set.
  final ValueChanged<String>? onSearch;
  final String? searchHint;
  final bool autofocus;
  final double heightFactor;

  /// Keeps the full height even when the rows are few, so it does not jump
  /// while searching.
  final bool fill;

  @override
  Widget build(BuildContext context) {
    // The keyboard, or the system bar under the sheet when it is down.
    final inset = math.max(
      MediaQuery.viewInsetsOf(context).bottom,
      MediaQuery.viewPaddingOf(context).bottom,
    );
    final height = (MediaQuery.sizeOf(context).height - inset) * heightFactor;
    return Padding(
      padding: EdgeInsets.only(bottom: inset),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          minHeight: fill ? height : 0,
          maxHeight: height,
        ),
        child: Column(
          mainAxisSize: fill ? MainAxisSize.max : MainAxisSize.min,
          children: [
            SheetHeader(
              title: title,
              padding: const EdgeInsets.fromLTRB(20, 0, 16, 12),
              onClose: () => Navigator.pop(context),
            ),
            if (onSearch != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: TextField(
                  autofocus: autofocus,
                  textInputAction: TextInputAction.search,
                  decoration: InputDecoration(
                    hintText:
                        searchHint ??
                        _say(context, tr('ابحث', 'Search'), 'Search'),
                    prefixIcon: const FieldIcon(Lucide.search),
                  ),
                  onChanged: onSearch,
                ),
              ),
            Flexible(fit: fill ? FlexFit.tight : FlexFit.loose, child: child),
          ],
        ),
      ),
    );
  }
}

/// One choice: at least 52 high, on a soft brand surface with a check when it
/// is the current one.
class SelectRow extends StatelessWidget {
  const SelectRow({
    super.key,
    required this.child,
    required this.onTap,
    this.selected = false,
    this.semanticLabel,
  });

  final Widget child;
  final VoidCallback? onTap;
  final bool selected;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final radius = BorderRadius.circular(NasehShape.field);
    return Semantics(
      button: true,
      selected: selected,
      label: semanticLabel,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
        child: Material(
          color: selected ? palette.brandSoft : Colors.transparent,
          borderRadius: radius,
          child: InkWell(
            borderRadius: radius,
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 10,
                ),
                child: Row(
                  spacing: 12,
                  children: [
                    Expanded(
                      child: DefaultTextStyle.merge(
                        style:
                            (selected ? NasehType.bodyStrong : NasehType.body)
                                .copyWith(
                                  color: onTap == null
                                      ? palette.subtle
                                      : palette.ink,
                                ),
                        child: child,
                      ),
                    ),
                    if (selected)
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
        ),
      ),
    );
  }
}

/// One choice of [showChoiceSheet].
typedef Choice<V> = ({V value, String title, String? subtitle});

/// Picks one of [choices], for places that are not a form field.
Future<V?> showChoiceSheet<V>(
  BuildContext context, {
  required String title,
  required List<Choice<V>> choices,
  V? selected,
}) => showSelectSheet<V>(
  context,
  (_) => _ChoiceSheet<V>(title: title, choices: choices, selected: selected),
);

class _ChoiceSheet<V> extends StatefulWidget {
  const _ChoiceSheet({
    required this.title,
    required this.choices,
    required this.selected,
  });

  final String title;
  final List<Choice<V>> choices;
  final V? selected;

  @override
  State<_ChoiceSheet<V>> createState() => _ChoiceSheetState<V>();
}

class _ChoiceSheetState<V> extends State<_ChoiceSheet<V>> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final query = foldText(_query);
    final shown = [
      for (final choice in widget.choices)
        if (foldText(choice.title).contains(query)) choice,
    ];
    return SelectSheet(
      title: widget.title,
      onSearch: widget.choices.length > 8
          ? (value) => setState(() => _query = value)
          : null,
      child: SingleChildScrollView(
        padding: const EdgeInsets.only(bottom: 12),
        child: Column(
          children: [
            if (shown.isEmpty) const SelectEmpty(),
            for (final choice in shown)
              SelectRow(
                selected: choice.value == widget.selected,
                onTap: () => Navigator.pop(context, choice.value),
                child: choice.subtitle == null
                    ? Text(choice.title)
                    : SelectLines(choice.title, choice.subtitle!),
              ),
          ],
        ),
      ),
    );
  }
}

/// A choice with a quieter line under its name.
class SelectLines extends StatelessWidget {
  const SelectLines(this.title, this.subtitle, {super.key});

  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(title),
      Text(
        subtitle,
        style: NasehType.caption.copyWith(
          color: NasehPalette.of(context).muted,
        ),
      ),
    ],
  );
}

/// Says a search matched nothing.
class SelectEmpty extends StatelessWidget {
  const SelectEmpty({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.all(24),
    child: Text(
      _say(context, tr('مفيش نتايج', 'No results'), 'No results'),
      style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
    ),
  );
}

class _OptionsSheet<T> extends StatefulWidget {
  const _OptionsSheet({
    required this.items,
    required this.selected,
    required this.title,
  });

  final List<DropdownMenuItem<T>> items;
  final T? selected;
  final String title;

  @override
  State<_OptionsSheet<T>> createState() => _OptionsSheetState<T>();
}

class _OptionsSheetState<T> extends State<_OptionsSheet<T>> {
  final _current = GlobalKey();
  String _query = '';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final row = _current.currentContext;
      if (row != null) Scrollable.ensureVisible(row, alignment: 0.5);
    });
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.items;
    final query = foldText(_query);
    final indices = [
      for (var i = 0; i < items.length; i++)
        if (foldText(
          nasehTranslate(context, _itemLabel(items[i].child)),
        ).contains(query))
          i,
    ];
    return SelectSheet(
      title: widget.title,
      onSearch: items.length > 8
          ? (value) => setState(() => _query = value)
          : null,
      child: indices.isEmpty
          ? const SelectEmpty()
          : SingleChildScrollView(
              padding: const EdgeInsets.only(bottom: 12),
              child: Column(
                children: [for (final index in indices) _row(context, index)],
              ),
            ),
    );
  }

  Widget _row(BuildContext context, int index) {
    final item = widget.items[index];
    final selected = item.value == widget.selected;
    return KeyedSubtree(
      key: selected ? _current : ValueKey(index),
      child: SelectRow(
        selected: selected,
        semanticLabel: nasehTranslate(context, _itemLabel(item.child)),
        onTap: item.enabled ? () => Navigator.pop(context, index) : null,
        child: item.child,
      ),
    );
  }
}
