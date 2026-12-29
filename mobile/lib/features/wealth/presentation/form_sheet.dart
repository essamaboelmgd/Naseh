import '../../finance/presentation/localized_field_label.dart';
import '../../../core/theme/naseh_palette.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/localization/app_language.dart';

/// Opens [builder] as the tall sheet every form of this feature uses.
Future<T?> showFormSheet<T>(BuildContext context, WidgetBuilder builder) =>
    showModalBottomSheet<T>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: builder,
    );

/// The frame of a form sheet: header, scrolling fields, and the ink button.
class FormSheet extends StatelessWidget {
  const FormSheet({
    super.key,
    required this.title,
    required this.children,
    required this.submitLabel,
    required this.onSubmit,
    this.subtitle,
    this.saving = false,
    this.error,
    this.fullHeight = true,
  });

  final String title;
  final String? subtitle;
  final List<Widget> children;
  final String submitLabel;
  final VoidCallback? onSubmit;
  final bool saving;
  final String? error;
  final bool fullHeight;

  @override
  Widget build(BuildContext context) {
    final body = Column(
      mainAxisSize: fullHeight ? MainAxisSize.max : MainAxisSize.min,
      children: [
        SheetHeader(
          title: title,
          subtitle: subtitle,
          onClose: () => Navigator.pop(context),
        ),
        Flexible(
          fit: fullHeight ? FlexFit.tight : FlexFit.loose,
          child: ListView(
            shrinkWrap: !fullHeight,
            padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
            children: [...children, ErrorText(error)],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
          child: SubmitButton(
            label: submitLabel,
            loading: saving,
            onPressed: onSubmit,
          ),
        ),
      ],
    );
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: fullHeight
          ? FractionallySizedBox(heightFactor: 1, child: body)
          : body,
    );
  }
}

/// A tappable field showing a date, with a clear button when [onClear] is set.
class DateField extends StatelessWidget {
  const DateField({
    super.key,
    required this.label,
    required this.text,
    required this.onPick,
    this.error,
  });

  final String label;
  final String? text;
  final VoidCallback onPick;
  final String? error;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        LocalizedFieldLabel(label),
        InkWell(
          onTap: onPick,
          borderRadius: BorderRadius.circular(NasehRadius.sm),
          child: InputDecorator(
            decoration: InputDecoration(
              suffixIcon: const FieldIcon(Lucide.calendar),
              errorText: error,
            ),
            child: Text(
              text ?? tr('اختار التاريخ', 'Select date'),
              style: NasehTextStyles.body.copyWith(
                color: text == null
                    ? NasehPalette.of(context).subtle
                    : NasehPalette.of(context).ink,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// A label above a row of choices.
class ChoiceRow extends StatelessWidget {
  const ChoiceRow({super.key, required this.label, required this.children});

  final String label;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      LocalizedFieldLabel(label),
      Wrap(spacing: 8, runSpacing: 8, children: children),
    ],
  );
}
