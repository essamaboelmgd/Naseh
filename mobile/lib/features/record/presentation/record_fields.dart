import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_chip.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';

/// An account a transaction can be recorded on.
class AccountChoice {
  const AccountChoice({
    required this.id,
    required this.name,
    required this.currency,
    this.balance,
  });

  final String id;
  final String name;
  final String currency;
  final int? balance;
}

class FieldError extends StatelessWidget {
  const FieldError(this.message, {super.key});

  final String? message;

  @override
  Widget build(BuildContext context) {
    if (message == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Text(
        message!,
        style: NasehTextStyles.caption.copyWith(
          color: context.tone(NasehColors.danger600),
        ),
      ),
    );
  }
}

class AmountField extends StatelessWidget {
  const AmountField({
    super.key,
    required this.controller,
    required this.currency,
    required this.error,
  });

  final TextEditingController controller;
  final String currency;
  final String? error;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          controller: controller,
          autofocus: true,
          textAlign: TextAlign.center,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          style: NasehTextStyles.numberXl,
          decoration: InputDecoration(
            hintText: '0',
            hintStyle: NasehTextStyles.numberXl.copyWith(
              color: NasehPalette.of(context).subtle,
            ),
            suffixText: currencyLabel(currency),
            suffixStyle: NasehTextStyles.h3.copyWith(
              color: NasehPalette.of(context).muted,
            ),
            errorText: error == null ? null : '',
            errorStyle: const TextStyle(height: 0, fontSize: 0),
          ),
        ),
        FieldError(error),
      ],
    );
  }
}

class CategoryChips extends StatelessWidget {
  const CategoryChips({
    super.key,
    required this.categories,
    required this.selectedId,
    required this.onSelected,
    required this.error,
  });

  final List<Category> categories;
  final String selectedId;
  final ValueChanged<String> onSelected;
  final String? error;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FieldLabel(nasehTranslate(context, 'الفئة')),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final category in categories)
              NasehChip(
                icon: categoryIcon(category.ref.icon),
                label: category.ref.name,
                selected: category.id == selectedId,
                onTap: () => onSelected(category.id),
              ),
          ],
        ),
        FieldError(error),
      ],
    );
  }
}

class AccountDropdown extends StatelessWidget {
  const AccountDropdown({
    super.key,
    required this.label,
    required this.choices,
    required this.selectedId,
    required this.onChanged,
    required this.error,
    this.hint = 'اختار حساب',
  });

  final String label;
  final List<AccountChoice> choices;
  final String selectedId;
  final ValueChanged<String> onChanged;
  final String? error;
  final String hint;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FieldLabel(nasehTranslate(context, label)),
        NasehDropdown<String>(
          value: choices.any((c) => c.id == selectedId) ? selectedId : null,
          hint: hint,
          errorText: error,
          items: [
            for (final choice in choices)
              DropdownMenuItem(
                value: choice.id,
                child: Text(
                  storedName(choice.name),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
          ],
          onChanged: (id) {
            if (id != null) onChanged(id);
          },
        ),
      ],
    );
  }
}

class LabeledField extends StatelessWidget {
  const LabeledField({
    super.key,
    required this.label,
    required this.controller,
    this.hint,
    this.helper,
    this.error,
    this.suffix,
    this.number = false,
    this.maxLength,
    this.lines = 1,
  });

  final String label;
  final TextEditingController controller;
  final String? hint;
  final String? helper;
  final String? error;
  final String? suffix;
  final bool number;
  final int? maxLength;
  final int lines;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FieldLabel(label),
        TextField(
          controller: controller,
          maxLength: maxLength,
          maxLines: lines,
          keyboardType: number
              ? const TextInputType.numberWithOptions(decimal: true)
              : TextInputType.text,
          decoration: InputDecoration(
            hintText: hint == null ? null : nasehTranslate(context, hint!),
            helperText: helper == null
                ? null
                : nasehTranslate(context, helper!),
            helperMaxLines: 2,
            errorText: error,
            suffixText: suffix,
            counterText: '',
          ),
        ),
      ],
    );
  }
}
