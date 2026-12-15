import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/widgets/naseh_app_bar.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/plan_limit_snack.dart';
import '../../debts/presentation/person_picker.dart';
import '../../finance/application/finance_actions.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/finance_repository.dart';
import '../../finance/data/split_models.dart';
import '../../record/presentation/record_fields.dart';
import '../application/split_form.dart';
import 'split_builder_parts.dart';

const _noAccount = AccountChoice(id: '', name: 'مش محدد', currency: '');
const _splitCurrency = 'EGP';
const _previewDelay = Duration(milliseconds: 350);

/// Builds a bill split: who is in, what was ordered, tax and service.
class SplitBuilderScreen extends ConsumerStatefulWidget {
  const SplitBuilderScreen({super.key});

  @override
  ConsumerState<SplitBuilderScreen> createState() => _SplitBuilderScreenState();
}

class _SplitBuilderScreenState extends ConsumerState<SplitBuilderScreen> {
  SplitDraft _draft = const SplitDraft();
  SplitErrors _errors = const {};
  String? _serverError;
  bool _saving = false;
  int _itemCounter = 0;
  SplitPreview? _preview;
  Timer? _previewTimer;
  String? _previewedBody;

  @override
  void dispose() {
    _previewTimer?.cancel();
    super.dispose();
  }

  void _update(SplitDraft Function(SplitDraft draft) change) {
    setState(() => _draft = change(_draft));
    _schedulePreview();
  }

  void _schedulePreview() {
    _previewTimer?.cancel();
    _previewTimer = Timer(_previewDelay, _loadPreview);
  }

  /// The server does the arithmetic; the card shows its latest answer.
  Future<void> _loadPreview() async {
    final body = toPreviewSplitBody(_draft);
    final encoded = body == null ? null : jsonEncode(body);
    if (encoded == _previewedBody) return;
    _previewedBody = encoded;
    if (body == null) {
      setState(() => _preview = null);
      return;
    }
    try {
      final preview = await ref
          .read(financeRepositoryProvider)
          .previewSplit(body);
      if (mounted && _previewedBody == encoded) {
        setState(() => _preview = preview);
      }
    } on ApiException {
      if (mounted && _previewedBody == encoded) {
        setState(() => _preview = null);
      }
    }
  }

  ItemDraft _newItem() => ItemDraft(key: 'i${_itemCounter++}');

  void _setMethod(SplitMethod method) => _update((draft) {
    final next = draft.copyWith(method: method);
    return method == SplitMethod.items && next.items.isEmpty
        ? next.withItem(_newItem())
        : next;
  });

  Future<void> _addParticipant() async {
    final taken = {
      for (final p in _draft.participants)
        if (p.personId != null) p.personId!,
    };
    final choice = await showPersonPicker(
      context,
      title: 'مين معاك؟',
      excludeIds: taken,
    );
    if (choice == null || !mounted) return;
    _update(
      (draft) => draft.withParticipant(
        ParticipantDraft(
          key: nextParticipantKey(draft),
          name: choice.name,
          personId: choice.personId,
        ),
      ),
    );
  }

  Future<void> _submit() async {
    final errors = validateSplit(_draft);
    setState(() {
      _errors = errors;
      _serverError = null;
    });
    if (errors.isNotEmpty) return;

    setState(() => _saving = true);
    final messenger = ScaffoldMessenger.of(context);
    final router = GoRouter.of(context);
    try {
      final created = await ref
          .read(financeActionsProvider)
          .createSplit(toCreateSplitBody(_draft));
      unawaited(router.pushReplacement('/splits/${created.id}'));
    } on ApiException catch (error) {
      if (error.isPlanLimit) {
        showErrorSnack(messenger, router, error);
      }
      if (mounted) {
        setState(() {
          _saving = false;
          _serverError = error.isPlanLimit ? null : error.message;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final accounts = ref.watch(accountsProvider).value?.accounts;
    final categories = ref.watch(categoriesProvider).value;

    return Scaffold(
      appBar: const NasehAppBar(),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
              children: [
                const Text('فاتورة جديدة', style: NasehTextStyles.h1),
                const SizedBox(height: 16),
                DraftField(
                  label: 'اسم الفاتورة',
                  initialValue: _draft.title,
                  hint: 'مثلاً: عشا الجمعة',
                  maxLength: 60,
                  error: _errors[SplitField.title],
                  onChanged: (value) =>
                      _update((draft) => draft.copyWith(title: value)),
                ),
                const SizedBox(height: 16),
                SegmentedButton<SplitMethod>(
                  showSelectedIcon: false,
                  segments: const [
                    ButtonSegment(
                      value: SplitMethod.equal,
                      label: Text('بالتساوي'),
                    ),
                    ButtonSegment(
                      value: SplitMethod.items,
                      label: Text('بالأصناف'),
                    ),
                  ],
                  selected: {_draft.method},
                  onSelectionChanged: (values) => _setMethod(values.first),
                ),
                const SizedBox(height: 16),
                ParticipantsSection(
                  participants: _draft.participants,
                  error: _errors[SplitField.participants],
                  onAdd: _addParticipant,
                  onRemove: (key) =>
                      _update((draft) => draft.withoutParticipant(key)),
                ),
                if (_draft.isByItems)
                  ItemsSection(
                    items: _draft.items,
                    participants: _draft.participants,
                    error: _errors[SplitField.items],
                    onAdd: () => _update((draft) => draft.withItem(_newItem())),
                    onChanged: (item) =>
                        _update((draft) => draft.updatedItem(item)),
                    onRemove: (key) =>
                        _update((draft) => draft.withoutItem(key)),
                  )
                else
                  SectionCard(
                    title: 'إجمالي الفاتورة',
                    children: [
                      DraftField(
                        label: 'قبل الضريبة والخدمة',
                        initialValue: _draft.subtotal,
                        hint: '0',
                        suffix: 'ج.م',
                        number: true,
                        error: _errors[SplitField.subtotal],
                        onChanged: (value) =>
                            _update((draft) => draft.copyWith(subtotal: value)),
                      ),
                    ],
                  ),
                SectionCard(
                  title: 'الضريبة والخدمة',
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: DraftField(
                            label: 'ضريبة',
                            initialValue: _draft.taxPercent,
                            hint: '0',
                            suffix: '%',
                            number: true,
                            error: _errors[SplitField.tax],
                            onChanged: (value) => _update(
                              (draft) => draft.copyWith(taxPercent: value),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: DraftField(
                            label: 'خدمة',
                            initialValue: _draft.servicePercent,
                            hint: '0',
                            suffix: '%',
                            number: true,
                            error: _errors[SplitField.service],
                            onChanged: (value) => _update(
                              (draft) => draft.copyWith(servicePercent: value),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                PreviewCard(
                  participants: _draft.participants,
                  preview: _preview,
                ),
                _PaymentSection(
                  draft: _draft,
                  accounts: accounts,
                  categories: categories,
                  onChanged: (change) => _update(change),
                ),
                ErrorText(_serverError),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
              child: NasehButton(
                label: 'احفظ الفاتورة',
                variant: NasehButtonVariant.brand,
                loading: _saving,
                onPressed: _submit,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PaymentSection extends StatelessWidget {
  const _PaymentSection({
    required this.draft,
    required this.accounts,
    required this.categories,
    required this.onChanged,
  });

  final SplitDraft draft;
  final List<Account>? accounts;
  final List<Category>? categories;
  final void Function(SplitDraft Function(SplitDraft draft) change) onChanged;

  @override
  Widget build(BuildContext context) {
    final choices = [
      _noAccount,
      for (final account in accounts ?? const <Account>[])
        if (account.currency == _splitCurrency)
          AccountChoice(
            id: account.id,
            name: account.name,
            currency: account.currency,
          ),
    ];
    final expenseCategories = [
      for (final category in categories ?? const <Category>[])
        if (category.kind == CategoryKind.expense && !category.archived)
          category,
    ];
    return SectionCard(
      title: 'مين دفع الفاتورة؟',
      children: [
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('أنا اللي دفعت'),
          subtitle: const Text(
            'هنسجّل نصيب كل واحد دين ليك. لو مش مفعّل هنحسب الأنصبة بس.',
          ),
          value: draft.paidByMe,
          onChanged: (value) =>
              onChanged((draft) => draft.copyWith(paidByMe: value)),
        ),
        if (draft.paidByMe) ...[
          const SizedBox(height: 12),
          AccountDropdown(
            label: 'الحساب اللي اتدفع منه',
            choices: choices,
            selectedId: draft.accountId,
            hint: 'مش محدد',
            error: null,
            onChanged: (id) =>
                onChanged((draft) => draft.copyWith(accountId: id)),
          ),
          if (expenseCategories.isNotEmpty) ...[
            const SizedBox(height: 16),
            CategoryChips(
              categories: expenseCategories,
              selectedId: draft.categoryId,
              error: null,
              onSelected: (id) => onChanged(
                (draft) => draft.copyWith(
                  categoryId: id == draft.categoryId ? '' : id,
                ),
              ),
            ),
          ],
        ],
      ],
    );
  }
}
