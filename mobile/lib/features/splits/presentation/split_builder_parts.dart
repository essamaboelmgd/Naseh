import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../debts/presentation/debt_style.dart';
import '../../debts/presentation/debt_widgets.dart';
import '../../finance/data/split_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../record/presentation/record_fields.dart';
import '../application/split_form.dart';

/// A text field that reports each edit; the builder keeps the value.
class DraftField extends StatelessWidget {
  const DraftField({
    super.key,
    required this.label,
    required this.initialValue,
    required this.onChanged,
    this.hint,
    this.suffix,
    this.error,
    this.number = false,
    this.maxLength,
  });

  final String label;
  final String initialValue;
  final ValueChanged<String> onChanged;
  final String? hint;
  final String? suffix;
  final String? error;
  final bool number;
  final int? maxLength;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FieldLabel(label),
        TextFormField(
          initialValue: initialValue,
          onChanged: onChanged,
          maxLength: maxLength,
          keyboardType: number
              ? const TextInputType.numberWithOptions(decimal: true)
              : TextInputType.text,
          decoration: InputDecoration(
            hintText: hint,
            suffixText: suffix,
            errorText: error,
            counterText: '',
          ),
        ),
      ],
    );
  }
}

/// A white card with a heading, the frame of each builder section.
class SectionCard extends StatelessWidget {
  const SectionCard({
    super.key,
    required this.title,
    required this.children,
    this.error,
    this.trailing,
  });

  final String title;
  final List<Widget> children;
  final String? error;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(child: Text(title, style: NasehTextStyles.h3)),
                  ?trailing,
                ],
              ),
              const SizedBox(height: 12),
              ...children,
              FieldError(error),
            ],
          ),
        ),
      ),
    );
  }
}

class ParticipantsSection extends StatelessWidget {
  const ParticipantsSection({
    super.key,
    required this.participants,
    required this.error,
    required this.onAdd,
    required this.onRemove,
  });

  final List<ParticipantDraft> participants;
  final String? error;
  final VoidCallback onAdd;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: 'مين معاك؟',
      error: error,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final p in participants)
              Chip(
                key: ValueKey('participant-${p.key}'),
                avatar: PersonAvatar(name: p.name, size: 24),
                label: Text(p.name),
                onDeleted: p.isMe ? null : () => onRemove(p.key),
                deleteButtonTooltipMessage: 'شيل ${p.name}',
                backgroundColor: p.isMe
                    ? NasehColors.brand50
                    : NasehColors.bgSoft,
                side: BorderSide.none,
                shape: const StadiumBorder(),
                labelStyle: NasehTextStyles.captionMedium,
              ),
            if (participants.length < maxParticipants)
              ActionChip(
                avatar: const LucideIcon(Lucide.plus, size: 18),
                label: const Text('ضيف شخص'),
                onPressed: onAdd,
                backgroundColor: NasehColors.bgSurface,
                side: const BorderSide(color: NasehColors.lineDefault),
                shape: const StadiumBorder(),
                labelStyle: NasehTextStyles.captionMedium,
              ),
          ],
        ),
      ],
    );
  }
}

class ItemsSection extends StatelessWidget {
  const ItemsSection({
    super.key,
    required this.items,
    required this.participants,
    required this.error,
    required this.onAdd,
    required this.onChanged,
    required this.onRemove,
  });

  final List<ItemDraft> items;
  final List<ParticipantDraft> participants;
  final String? error;
  final VoidCallback onAdd;
  final ValueChanged<ItemDraft> onChanged;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      title: 'الأصناف',
      error: error,
      children: [
        for (final item in items)
          ItemEditor(
            key: ValueKey('item-${item.key}'),
            item: item,
            participants: participants,
            onChanged: onChanged,
            onRemove: () => onRemove(item.key),
          ),
        if (items.length < maxItems)
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton.icon(
              onPressed: onAdd,
              icon: const LucideIcon(Lucide.plus, size: 18),
              label: const Text('ضيف صنف'),
            ),
          ),
      ],
    );
  }
}

class ItemEditor extends StatelessWidget {
  const ItemEditor({
    super.key,
    required this.item,
    required this.participants,
    required this.onChanged,
    required this.onRemove,
  });

  final ItemDraft item;
  final List<ParticipantDraft> participants;
  final ValueChanged<ItemDraft> onChanged;
  final VoidCallback onRemove;

  void _toggle(String key) {
    final next = {...item.assignees};
    if (!next.remove(key)) next.add(key);
    onChanged(item.copyWith(assignees: next));
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: NasehColors.bgSoft,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: DraftField(
                  key: ValueKey('item-name-${item.key}'),
                  label: 'الصنف',
                  initialValue: item.name,
                  hint: 'مثلاً: بيتزا',
                  maxLength: 60,
                  onChanged: (value) => onChanged(item.copyWith(name: value)),
                ),
              ),
              IconButton(
                tooltip: 'شيل الصنف',
                onPressed: onRemove,
                icon: const LucideIcon(Lucide.trash, color: NasehColors.ink400),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: DraftField(
                  key: ValueKey('item-price-${item.key}'),
                  label: 'السعر',
                  initialValue: item.price,
                  hint: '0',
                  suffix: 'ج.م',
                  number: true,
                  onChanged: (value) => onChanged(item.copyWith(price: value)),
                ),
              ),
              const SizedBox(width: 12),
              _QuantityStepper(
                quantity: item.quantity,
                onChanged: (value) => onChanged(item.copyWith(quantity: value)),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const FieldLabel('مين بيدفع فيه؟'),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final p in participants)
                FilterChip(
                  key: ValueKey('assign-${item.key}-${p.key}'),
                  label: Text(p.name),
                  selected: item.assignees.contains(p.key),
                  showCheckmark: false,
                  onSelected: (_) => _toggle(p.key),
                  selectedColor: NasehColors.ink900,
                  backgroundColor: NasehColors.bgSurface,
                  side: BorderSide.none,
                  shape: const StadiumBorder(),
                  labelStyle: NasehTextStyles.captionMedium.copyWith(
                    color: item.assignees.contains(p.key)
                        ? Colors.white
                        : NasehColors.ink900,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _QuantityStepper extends StatelessWidget {
  const _QuantityStepper({required this.quantity, required this.onChanged});

  final int quantity;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton.outlined(
          tooltip: 'قلّل العدد',
          onPressed: quantity > 1 ? () => onChanged(quantity - 1) : null,
          icon: const LucideIcon(Lucide.close),
        ),
        SizedBox(
          width: 32,
          child: Text(
            formatCount(quantity),
            textAlign: TextAlign.center,
            style: NasehTextStyles.bodyStrong,
          ),
        ),
        IconButton.outlined(
          tooltip: 'زوّد العدد',
          onPressed: quantity < maxQuantity
              ? () => onChanged(quantity + 1)
              : null,
          icon: const LucideIcon(Lucide.plus),
        ),
      ],
    );
  }
}

/// What each person pays, recalculated on every edit.
class PreviewCard extends StatelessWidget {
  const PreviewCard({
    super.key,
    required this.participants,
    required this.preview,
  });

  final List<ParticipantDraft> participants;
  final SplitPreview? preview;

  @override
  Widget build(BuildContext context) {
    final data = preview;
    return SectionCard(
      title: 'نصيب كل واحد',
      children: [
        if (data == null)
          const QuietText('اكتب المبلغ عشان تشوف نصيب كل واحد.')
        else ...[
          for (var i = 0; i < participants.length; i++)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  PersonAvatar(name: participants[i].name, size: 32),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      participants[i].name,
                      style: NasehTextStyles.bodyStrong,
                    ),
                  ),
                  MoneyText(data.shareOf(participants[i].key) ?? 0),
                ],
              ),
            ),
          const Divider(height: 24, color: NasehColors.lineDefault),
          _Line('قبل الضريبة', data.subtotal),
          if (data.taxAmount > 0) _Line('الضريبة', data.taxAmount),
          if (data.serviceAmount > 0) _Line('الخدمة', data.serviceAmount),
          _Line('الإجمالي', data.total, strong: true),
        ],
      ],
    );
  }
}

class _Line extends StatelessWidget {
  const _Line(this.label, this.value, {this.strong = false});

  final String label;
  final int value;
  final bool strong;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: strong
                  ? NasehTextStyles.bodyStrong
                  : NasehTextStyles.caption.copyWith(color: NasehColors.ink600),
            ),
          ),
          MoneyText(
            value,
            style: strong ? NasehTextStyles.h3 : NasehTextStyles.bodyStrong,
          ),
        ],
      ),
    );
  }
}
