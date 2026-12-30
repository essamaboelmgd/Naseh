import '../../../core/widgets/naseh_select_field.dart';
import '../../../core/localization/naseh_localizations.dart';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../data/family_repository.dart';
import '../../../core/localization/app_language.dart';

enum FamilyEditMode { create, edit, join }

Future<void> _familySheet(BuildContext context, Widget child) =>
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: child,
            ),
          ),
        ),
      ),
    );

Future<void> showFamilyEditor(
  BuildContext context,
  FamilyEditMode mode, {
  Family? family,
}) => _familySheet(context, _FamilyEditor(mode: mode, family: family));

Future<void> showFamilyManagement(BuildContext context) =>
    _familySheet(context, const _FamilyManagement());

Future<void> showFamilyInvite(BuildContext context) =>
    _familySheet(context, const _InviteSheet());

Future<void> showFamilyExpenses(BuildContext context, Family family) =>
    _familySheet(context, _ExpensesSheet(family: family));

class _FamilyEditor extends ConsumerStatefulWidget {
  const _FamilyEditor({required this.mode, this.family});
  final FamilyEditMode mode;
  final Family? family;

  @override
  ConsumerState<_FamilyEditor> createState() => _FamilyEditorState();
}

class _FamilyEditorState extends ConsumerState<_FamilyEditor> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.family?.name);
  late final _budget = TextEditingController(
    text: widget.family == null ? '' : toInputText(widget.family!.budget),
  );
  final _code = TextEditingController();
  String _currency = 'EGP';
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _budget.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_busy || !_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = ref.read(familyRepositoryProvider);
    try {
      if (widget.mode == FamilyEditMode.join) {
        await repo.join(_code.text.trim());
      } else {
        final body = <String, Object?>{
          'name': _name.text.trim(),
          'budget': parsePiastres(_budget.text)!,
          if (widget.mode == FamilyEditMode.create) 'currency': _currency,
        };
        if (widget.mode == FamilyEditMode.create) {
          await repo.create(body);
        } else {
          await repo.update(body);
        }
      }
      if (!mounted) return;
      ref.invalidate(familyProvider);
      Navigator.of(context).pop();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final joining = widget.mode == FamilyEditMode.join;
    return Form(
      key: _form,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(switch (widget.mode) {
            FamilyEditMode.create => tr('عيلة جديدة', 'New family'),
            FamilyEditMode.edit => tr(
              'تعديل ميزانية العيلة',
              'Edit family budget',
            ),
            FamilyEditMode.join => tr('انضم للعيلة', 'Join family'),
          }, style: NasehType.h2),
          const SizedBox(height: 16),
          if (joining)
            TextFormField(
              controller: _code,
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'كود الدعوة'),
              ),
              textDirection: TextDirection.ltr,
              validator: (v) =>
                  RegExp(r'^[a-f0-9]{64}$').hasMatch(v?.trim() ?? '')
                  ? null
                  : tr('اكتب كود دعوة صحيح.', 'Enter a valid invite code.'),
            )
          else ...[
            TextFormField(
              controller: _name,
              maxLength: 60,
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'اسم العيلة'),
              ),
              validator: (v) => (v?.trim().length ?? 0) < 2
                  ? tr(
                      'اكتب اسم من حرفين على الأقل.',
                      'Enter a name with at least two characters.',
                    )
                  : null,
            ),
            TextFormField(
              controller: _budget,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: InputDecoration(
                labelText: nasehTranslate(context, 'الميزانية الشهرية'),
              ),
              validator: (v) => parsePiastres(v ?? '') == null
                  ? tr('اكتب ميزانية صحيحة.', 'Enter a valid budget.')
                  : null,
            ),
            if (widget.mode == FamilyEditMode.create) ...[
              const SizedBox(height: 12),
              NasehSelectField<String>(
                isExpanded: true,
                menuMaxHeight: MediaQuery.sizeOf(context).height * 0.6,
                initialValue: _currency,
                decoration: InputDecoration(
                  labelText: nasehTranslate(context, 'العملة'),
                ),
                items: [
                  for (final code in ['EGP', 'USD', 'EUR', 'SAR'])
                    DropdownMenuItem(
                      value: code,
                      child: Text(currencyLabel(code)),
                    ),
                ],
                onChanged: _busy ? null : (v) => setState(() => _currency = v!),
              ),
              const SizedBox(height: 12),
              NasehText(
                'مشاركة مصروفاتك مقفولة افتراضيًا.',
                style: NasehType.caption,
              ),
            ],
          ],
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(
              _error!,
              style: TextStyle(color: context.tone(NasehColors.danger600)),
            ),
          ],
          const SizedBox(height: 20),
          NasehButton(
            label: joining ? tr('انضم', 'Join') : tr('احفظ', 'Save'),
            loading: _busy,
            onPressed: _save,
          ),
        ],
      ),
    );
  }
}

class _FamilyManagement extends ConsumerStatefulWidget {
  const _FamilyManagement();

  @override
  ConsumerState<_FamilyManagement> createState() => _FamilyManagementState();
}

class _FamilyManagementState extends ConsumerState<_FamilyManagement> {
  bool _busy = false;
  String? _error;

  Future<void> _run(
    Future<void> Function() action, {
    bool close = false,
  }) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
      if (!mounted) return;
      ref.invalidate(familyProvider);
      if (close) Navigator.of(context).pop();
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _sharing(bool value) async {
    if (value) {
      final confirmed = await showNasehConfirm(
        context,
        title: 'تشارك مصروفاتك؟',
        message:
            'كل أعضاء العيلة هيقدروا يشوفوا مبالغ مصروفاتك وعناوينها خلال الشهر ده. تقدر تقفل المشاركة في أي وقت.',
        confirmLabel: 'فعّل المشاركة',
        destructive: false,
      );
      if (!mounted || !confirmed) return;
    }
    await _run(() => ref.read(familyRepositoryProvider).sharing(value));
  }

  Future<void> _remove(FamilyMember member) async {
    final confirmed = await showNasehConfirm(
      context,
      title: 'تشيل العضو؟',
      message: tr(
        'هيتم إزالة ${member.name} من العيلة.',
        '${member.name} will be removed from the family.',
      ),
      confirmLabel: 'شيل العضو',
    );
    if (!mounted || !confirmed) return;
    await _run(
      () => ref.read(familyRepositoryProvider).removeMember(member.id),
    );
  }

  Future<void> _exit(bool owner) async {
    final confirmed = await showNasehConfirm(
      context,
      title: owner
          ? tr('تمسح العيلة؟', 'Delete this family?')
          : tr('تسيب العيلة؟', 'Leave this family?'),
      message: owner
          ? tr(
              'هيتم حذف ميزانية العيلة وإزالة كل الأعضاء.',
              'The family budget and all members will be removed.',
            )
          : tr(
              'مصروفاتك هتتوقف عن المشاركة مع العيلة.',
              'Your expenses will no longer be shared with the family.',
            ),
      confirmLabel: owner
          ? tr('امسح العيلة', 'Delete family')
          : tr('سيب العيلة', 'Leave family'),
    );
    if (!mounted || !confirmed) return;
    final repo = ref.read(familyRepositoryProvider);
    await _run(owner ? repo.delete : repo.leave, close: true);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(familyProvider);
    final family = state.value;
    if (state.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (family == null || state.hasError) {
      return TextButton(
        onPressed: () => ref.invalidate(familyProvider),
        child: const NasehText('جرّب تاني'),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        NasehText('إدارة العيلة', style: NasehType.h2),
        SwitchRow(
          title: 'شارك مصروفاتك',
          subtitle:
              'لما تفعّلها، أعضاء العيلة يشوفوا مبالغ مصروفاتك وعناوينها للشهر ده.',
          value: family.shareSpending,
          onChanged: _busy ? null : _sharing,
        ),
        Text(
          family.memberLimit == null
              ? tr(
                  'الأعضاء · ${family.members.length}',
                  'Members · ${family.members.length}',
                )
              : tr(
                  'الأعضاء · ${family.members.length} من ${family.memberLimit}',
                  'Members · ${family.members.length} of ${family.memberLimit}',
                ),
          style: NasehType.bodyStrong,
        ),
        for (final member in family.members)
          Row(
            children: [
              Expanded(
                child: Text(
                  '${member.name}${member.isMe ? tr(' (أنت)', ' (you)') : ''}',
                  style: NasehType.body,
                ),
              ),
              if (family.owner && !member.isMe && !member.owner)
                TextButton(
                  onPressed: _busy ? null : () => _remove(member),
                  child: const NasehText('شيل'),
                ),
            ],
          ),
        if (family.owner) ...[
          TextButton(
            onPressed: _busy ? null : () => showFamilyInvite(context),
            child: const NasehText('ادعي عضو'),
          ),
          TextButton(
            onPressed: _busy
                ? null
                : () => showFamilyEditor(
                    context,
                    FamilyEditMode.edit,
                    family: family,
                  ),
            child: const NasehText('تعديل الميزانية'),
          ),
        ],
        if (_error != null)
          Text(
            _error!,
            style: TextStyle(color: context.tone(NasehColors.danger600)),
          ),
        NasehButton(
          label: family.owner
              ? tr('امسح العيلة', 'Delete family')
              : tr('سيب العيلة', 'Leave family'),
          variant: NasehButtonVariant.danger,
          loading: _busy,
          onPressed: () => _exit(family.owner),
        ),
      ],
    );
  }
}

class _InviteSheet extends ConsumerStatefulWidget {
  const _InviteSheet();

  @override
  ConsumerState<_InviteSheet> createState() => _InviteSheetState();
}

class _InviteSheetState extends ConsumerState<_InviteSheet> {
  FamilyInvite? _invite;
  bool _busy = false;
  bool _copied = false;
  String? _error;

  Future<void> _generate() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final invite = await ref.read(familyRepositoryProvider).invite();
      if (mounted) {
        ref.invalidate(familyProvider);
        setState(() {
          _invite = invite;
          _copied = false;
        });
      }
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: _invite!.code));
    if (mounted) setState(() => _copied = true);
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    mainAxisSize: MainAxisSize.min,
    children: [
      NasehText('دعوة للعيلة', style: NasehType.h2),
      const SizedBox(height: 8),
      NasehText(
        'الكود صالح لمرة واحدة لمدة 24 ساعة. إنشاء كود جديد يلغي القديم.',
        style: NasehType.body,
      ),
      if (_invite case final invite?) ...[
        const SizedBox(height: 12),
        SelectableText(invite.code, textDirection: TextDirection.ltr),
        Text(
          tr(
            'ينتهي في ${formatDate(invite.expiresAt)} · ${formatTime(invite.expiresAt)}',
            'Expires ${formatDate(invite.expiresAt)} · ${formatTime(invite.expiresAt)}',
          ),
          style: NasehType.caption,
        ),
        const SizedBox(height: 8),
        NasehButton(
          label: _copied
              ? tr('اتنسخ', 'Copied')
              : tr('انسخ الكود', 'Copy code'),
          onPressed: _copy,
        ),
      ],
      if (_error != null)
        Text(
          _error!,
          style: TextStyle(color: context.tone(NasehColors.danger600)),
        ),
      const SizedBox(height: 12),
      NasehButton(
        label: _invite == null
            ? tr('اعمل كود دعوة', 'Create invite code')
            : tr('اعمل كود جديد', 'Create new code'),
        loading: _busy,
        onPressed: _generate,
      ),
    ],
  );
}

class _ExpensesSheet extends StatelessWidget {
  const _ExpensesSheet({required this.family});
  final Family family;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    mainAxisSize: MainAxisSize.min,
    children: [
      NasehText('المصروفات المشتركة', style: NasehType.h2),
      if (family.recent.isEmpty)
        const NasehText('مفيش مصروفات مشتركة الشهر ده.')
      else
        for (final expense in family.recent)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(
              expense.title ??
                  (expense.type == 'REFUND'
                      ? tr('استرداد', 'Refund')
                      : tr('مصروف', 'Expense')),
            ),
            subtitle: Text(
              joinDetails([
                for (final member in family.members)
                  if (member.id == expense.memberId) member.name,
                if (expense.type == 'REFUND') tr('استرداد', 'Refund'),
                formatDate(expense.occurredAt),
              ]),
            ),
            trailing: Text(
              formatMoney(expense.amount, currency: family.currency),
            ),
          ),
    ],
  );
}
