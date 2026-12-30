import '../../../../core/localization/naseh_localizations.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/format/money.dart';
import '../../../../core/icons/lucide_icon.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/tokens.g.dart';
import '../../../../core/widgets/naseh_button.dart';
import '../../../finance/application/finance_providers.dart';
import '../../../finance/data/finance_models.dart';
import '../../../finance/presentation/finance_style.dart';
import '../../../finance/presentation/finance_widgets.dart';
import 'setup_widgets.dart';
import '../../../../core/format/digit_formatters.dart';

/// One account the user can start with: a bank or wallet, or plain cash.
class AccountChoice {
  const AccountChoice({
    required this.key,
    required this.name,
    required this.kind,
    this.institution,
    this.currency,
  });

  final String key;
  final String name;
  final AccountKind kind;
  final String? institution;
  final String? currency;
}

const cashChoice = AccountChoice(
  key: 'cash',
  name: 'نقدي',
  kind: AccountKind.cash,
);

/// Cash comes first: it is the one account everybody has.
List<AccountChoice> choicesFor(List<Institution> institutions) => [
  cashChoice,
  for (final institution in institutions)
    AccountChoice(
      key: institution.code,
      name: institution.name,
      kind: institution.kind,
      institution: institution.code,
      currency: institution.currency,
    ),
];

/// A9: pick the banks and wallets the user has, with a rough balance for each.
class AccountsStep extends ConsumerStatefulWidget {
  const AccountsStep({
    super.key,
    required this.selected,
    required this.balances,
    required this.currency,
    required this.locked,
    required this.saving,
    required this.error,
    required this.onToggle,
    required this.onNext,
    required this.onBack,
  });

  final Set<String> selected;
  final Map<String, TextEditingController> balances;

  /// For the accounts that do not have a currency of their own.
  final String currency;

  /// The accounts were already created, so the list only shows them.
  final bool locked;
  final bool saving;
  final String? error;
  final ValueChanged<AccountChoice> onToggle;
  final VoidCallback onNext;
  final VoidCallback onBack;

  @override
  ConsumerState<AccountsStep> createState() => _AccountsStepState();
}

class _AccountsStepState extends ConsumerState<AccountsStep> {
  /// The account just picked, whose balance field takes the keyboard once.
  String? _justPicked;

  void _toggle(AccountChoice choice) {
    setState(
      () => _justPicked = widget.selected.contains(choice.key)
          ? null
          : choice.key,
    );
    widget.onToggle(choice);
    WidgetsBinding.instance.addPostFrameCallback((_) => _justPicked = null);
  }

  @override
  Widget build(BuildContext context) {
    final AccountsStep(
      :selected,
      :balances,
      :currency,
      :locked,
      :saving,
      :error,
      :onNext,
      :onBack,
    ) = widget;
    final choices = choicesFor(
      ref.watch(institutionsProvider).value ?? const [],
    );
    return SetupStepPage(
      step: 2,
      gap: 14,
      scrollContent: true,
      title: 'فلوسك فين؟',
      subtitle: 'اختار البنوك والمحافظ اللي معاك، وحط رصيد كل واحد تقريبًا.',
      onBack: onBack,
      content: ListView.separated(
        padding: EdgeInsets.zero,
        itemCount: choices.length,
        separatorBuilder: (_, _) => const SizedBox(height: 8),
        itemBuilder: (context, index) {
          final choice = choices[index];
          return _ChoiceRow(
            choice: choice,
            selected: selected.contains(choice.key),
            balance: balances[choice.key],
            currency: choice.currency ?? currency,
            enabled: !locked && !saving,
            focusBalance: _justPicked == choice.key,
            onTap: () => _toggle(choice),
          );
        },
      ),
      actions: [
        if (error != null) ...[
          Text(
            error,
            style: NasehType.caption.copyWith(
              color: context.tone(NasehColors.danger600),
            ),
          ),
          const SizedBox(height: 8),
        ],
        NasehButton(
          label: 'التالي',
          icon: forwardChevron(context),
          loading: saving,
          onPressed: onNext,
        ),
      ],
    );
  }
}

class _ChoiceRow extends StatelessWidget {
  const _ChoiceRow({
    required this.choice,
    required this.selected,
    required this.balance,
    required this.currency,
    required this.enabled,
    required this.focusBalance,
    required this.onTap,
  });

  final AccountChoice choice;
  final bool selected;
  final TextEditingController? balance;
  final String currency;
  final bool enabled;
  final bool focusBalance;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: NasehPalette.of(context).surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.tile),
          side: BorderSide(
            color: selected
                ? NasehColors.brand500
                : NasehPalette.of(context).line,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: InkWell(
          onTap: enabled ? onTap : null,
          customBorder: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NasehShape.tile),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Column(
              children: [
                Row(
                  children: [
                    IconBadge(
                      icon: accountKindIcon(choice.kind),
                      tone: accountKindTones[choice.kind]!,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: NasehText(
                        choice.name,
                        style: NasehType.bodyStrong.copyWith(
                          color: NasehPalette.of(context).ink,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    _Check(selected: selected),
                  ],
                ),
                if (selected && balance != null)
                  _BalanceField(
                    controller: balance!,
                    currency: currency,
                    enabled: enabled,
                    autofocus: focusBalance,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _BalanceField extends StatefulWidget {
  const _BalanceField({
    required this.controller,
    required this.currency,
    required this.enabled,
    required this.autofocus,
  });

  final TextEditingController controller;
  final String currency;
  final bool enabled;
  final bool autofocus;

  @override
  State<_BalanceField> createState() => _BalanceFieldState();
}

class _BalanceFieldState extends State<_BalanceField> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: widget.enabled ? () => _focus.requestFocus() : null,
      child: Container(
        margin: const EdgeInsets.only(top: 10, bottom: 4),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: NasehPalette.of(context).soft,
          borderRadius: BorderRadius.circular(NasehRadius.sm),
        ),
        child: Row(
          children: [
            NasehText(
              'الرصيد',
              style: NasehType.caption.copyWith(
                color: NasehPalette.of(context).muted,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: TextField(
                focusNode: _focus,
                autofocus: widget.autofocus,
                controller: widget.controller,
                enabled: widget.enabled,
                textAlign: TextAlign.end,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                inputFormatters: [
                  const WesternDigitsFormatter(),
                  FilteringTextInputFormatter.allow(RegExp(r'[0-9.]')),
                ],
                style: NasehType.bodyStrong.copyWith(
                  color: NasehPalette.of(context).ink,
                ),
                decoration: InputDecoration(
                  isDense: true,
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  disabledBorder: InputBorder.none,
                  contentPadding: EdgeInsets.zero,
                  hintText: '0',
                  hintStyle: NasehType.bodyStrong.copyWith(
                    color: NasehPalette.of(context).subtle,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 4),
            Text(
              currencyLabel(widget.currency),
              style: NasehType.bodyStrong.copyWith(
                color: NasehPalette.of(context).ink,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Check extends StatelessWidget {
  const _Check({required this.selected});

  final bool selected;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 24,
      height: 24,
      decoration: BoxDecoration(
        color: selected ? NasehColors.brand500 : NasehPalette.of(context).soft,
        borderRadius: BorderRadius.circular(8),
        border: selected
            ? null
            : Border.all(color: NasehPalette.of(context).subtle, width: 1.5),
      ),
      alignment: Alignment.center,
      child: selected
          ? const LucideIcon(Lucide.check, size: 14, color: Colors.white)
          : null,
    );
  }
}
