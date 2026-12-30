import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/config/app_config.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../data/billing_copy.dart';
import '../data/plan_copy.dart';
import '../data/subscription_models.dart';
import '../data/subscription_repository.dart';

Future<void> showBuyPlanDialog(
  BuildContext context, {
  required Plan plan,
  required String person,
  VoidCallback? onPending,
}) async {
  if (!AppConfig.manualBilling || soldTerms(plan).isEmpty) return;
  await showDialog<void>(
    context: context,
    builder: (_) =>
        BuySubscriptionDialog(plan: plan, person: person, onPending: onPending),
  );
}

class BuySubscriptionDialog extends ConsumerStatefulWidget {
  const BuySubscriptionDialog({
    super.key,
    required this.plan,
    required this.person,
    this.onPending,
  });

  final Plan plan;
  final String person;
  final VoidCallback? onPending;

  @override
  ConsumerState<BuySubscriptionDialog> createState() =>
      _BuySubscriptionDialogState();
}

class _BuySubscriptionDialogState extends ConsumerState<BuySubscriptionDialog> {
  final _codeController = TextEditingController();
  final _referenceController = TextEditingController();
  final _noteController = TextEditingController();
  late final List<PlanTerm> _terms;
  late String _term;
  String _appliedCode = '';
  String _methodId = '';
  String? _copiedMethodId;
  String? _notice;
  String? _quoteError;
  Quote? _quote;
  bool _quoteLoading = true;
  bool _busy = false;
  bool _sent = false;
  int _quoteRequest = 0;
  int _step = 1;

  @override
  void initState() {
    super.initState();
    _terms = soldTerms(widget.plan);
    _term = _terms.first.value;
    Future<void>.microtask(_loadQuote);
  }

  @override
  void dispose() {
    _codeController.dispose();
    _referenceController.dispose();
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _loadQuote() async {
    final request = ++_quoteRequest;
    setState(() {
      _quoteLoading = true;
      _quoteError = null;
      _quote = null;
    });
    try {
      final quote = await ref
          .read(subscriptionRepositoryProvider)
          .quote(
            planCode: widget.plan.code,
            term: _term,
            promoCode: _appliedCode,
          );
      if (!mounted || request != _quoteRequest) return;
      setState(() {
        _quote = quote;
        _quoteLoading = false;
      });
    } catch (error) {
      if (!mounted || request != _quoteRequest) return;
      setState(() {
        _quoteError = billingErrorMessage(error);
        _quoteLoading = false;
      });
    }
  }

  bool get _codeWaiting => _codeController.text.trim() != _appliedCode;

  void _applyCode() {
    _appliedCode = _codeController.text.trim();
    _loadQuote();
  }

  void _continue() {
    if (_codeWaiting) {
      _applyCode();
      return;
    }
    final quote = _quote;
    if (quote == null || _quoteLoading) return;
    if (quote.amount == 0) {
      setState(() => _step = 3);
    } else {
      setState(() => _step = 2);
    }
  }

  Future<void> _copyAccount(BillingMethod method) async {
    await Clipboard.setData(ClipboardData(text: method.account));
    if (mounted) setState(() => _copiedMethodId = method.id);
  }

  Future<void> _submit() async {
    final quote = _quote;
    if (_busy || quote == null) return;
    if (quote.amount > 0 &&
        (_methodId.isEmpty || _referenceController.text.trim().isEmpty)) {
      return;
    }
    setState(() {
      _busy = true;
      _notice = null;
    });
    try {
      await ref
          .read(subscriptionRepositoryProvider)
          .placeOrder(
            planCode: widget.plan.code,
            term: _term,
            expectedAmount: quote.amount,
            promoCode: quote.promoCode,
            methodId: quote.amount > 0 ? _methodId : null,
            reference: quote.amount > 0
                ? _referenceController.text.trim()
                : null,
            note: _noteController.text.trim(),
          );
      if (!mounted) return;
      ref.invalidate(billingOrdersProvider);
      setState(() => _sent = true);
    } catch (error) {
      if (!mounted) return;
      if (error case ApiException(code: 'PRICE_CHANGED')) {
        setState(() {
          _step = 1;
          _notice = billingErrorMessage(error);
        });
        await _loadQuote();
      } else if (error case ApiException(code: 'ORDER_PENDING')) {
        setState(() => _notice = billingErrorMessage(error));
        widget.onPending?.call();
        ref.invalidate(billingOrdersProvider);
      } else if (error is ApiException &&
          error.code == 'VALIDATION_FAILED' &&
          error.details['field'] == 'methodId') {
        setState(() {
          _methodId = '';
          _step = 2;
          _notice = billingErrorMessage(error);
        });
        ref.invalidate(billingMethodsProvider);
      } else {
        setState(() => _notice = billingErrorMessage(error));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final methods = _step == 2 ? ref.watch(billingMethodsProvider) : null;
    final size = MediaQuery.sizeOf(context);
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 520,
          maxHeight: size.height * .88,
        ),
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: _sent
              ? _success()
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      localizedPlanName(widget.plan.name, widget.plan.nameEn),
                      style: NasehType.h2,
                    ),
                    const SizedBox(height: 16),
                    _steps(),
                    if (_notice != null) ...[
                      const SizedBox(height: 14),
                      _MessageBox(message: _notice!, warning: true),
                    ],
                    const SizedBox(height: 16),
                    if (_step == 1) _termAndCode(),
                    if (_step == 2) _paymentMethods(methods!),
                    if (_step == 3) _confirmation(),
                    const SizedBox(height: 12),
                    if (_quoteLoading)
                      Text(tr('بنحسب السعر…', 'Checking the price…'))
                    else if (_quoteError != null) ...[
                      _MessageBox(message: _quoteError!, warning: true),
                      if (_appliedCode.isEmpty)
                        TextButton(
                          onPressed: _loadQuote,
                          child: Text(tr('جرّب تاني', 'Try again')),
                        ),
                    ],
                    if (_quote != null) ...[
                      const SizedBox(height: 12),
                      _QuoteSummary(quote: _quote!),
                    ],
                    if (_step == 1) ...[
                      const SizedBox(height: 16),
                      NasehButton(
                        label: tr('كمّل', 'Continue'),
                        onPressed:
                            _quoteLoading || (_quote == null && !_codeWaiting)
                            ? null
                            : _continue,
                      ),
                    ],
                    if (_step == 2) ...[
                      const SizedBox(height: 16),
                      NasehButton(
                        label: tr(
                          'حوّلت الفلوس، كمّل',
                          'I sent the transfer, continue',
                        ),
                        onPressed: _methodId.isEmpty
                            ? null
                            : () => setState(() => _step = 3),
                      ),
                    ],
                    if (_step == 3) ...[
                      const SizedBox(height: 16),
                      NasehButton(
                        key: const Key('subscription.submit-order'),
                        label: tr(
                          'أكّد وابعت الطلب',
                          'Confirm and send request',
                        ),
                        loading: _busy,
                        onPressed: _canSubmit ? _submit : null,
                      ),
                    ],
                    if (_step > 1) ...[
                      const SizedBox(height: 4),
                      TextButton(
                        onPressed: _busy
                            ? null
                            : () => setState(
                                () => _step = _step == 3 && _quote?.amount == 0
                                    ? 1
                                    : _step - 1,
                              ),
                        child: Text(tr('ارجع', 'Back')),
                      ),
                    ],
                    const SizedBox(height: 6),
                    TextButton(
                      onPressed: _busy
                          ? null
                          : () => Navigator.maybePop(context),
                      child: Text(tr('اقفل', 'Close')),
                    ),
                  ],
                ),
        ),
      ),
    );
  }

  bool get _canSubmit {
    final quote = _quote;
    return !_busy &&
        quote != null &&
        !_quoteLoading &&
        (quote.amount == 0 ||
            (_methodId.isNotEmpty &&
                _referenceController.text.trim().isNotEmpty));
  }

  Widget _steps() => Row(
    children: [
      for (final (index, label) in [
        tr('المدة والكود', 'Term and code'),
        tr('حوّل الفلوس', 'Send payment'),
        tr('ابعت الطلب', 'Send request'),
      ].indexed) ...[
        if (index > 0) const SizedBox(width: 8),
        Expanded(
          child: Container(
            padding: const EdgeInsets.only(top: 8),
            decoration: BoxDecoration(
              border: Border(
                top: BorderSide(
                  color: index + 1 <= _step
                      ? context.tone(NasehColors.brand500)
                      : NasehPalette.of(context).line,
                  width: 3,
                ),
              ),
            ),
            child: Text(label, maxLines: 2, style: NasehType.captionMedium),
          ),
        ),
      ],
    ],
  );

  Widget _termAndCode() => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      RadioGroup<String>(
        groupValue: _term,
        onChanged: (value) {
          if (value == null) return;
          setState(() {
            _term = value;
            _methodId = '';
          });
          _loadQuote();
        },
        child: Column(
          children: [
            for (final term in _terms)
              RadioListTile<String>(
                value: term.value,
                title: Text(planTermLabel(term)),
                subtitle: Text(formatMoney(term.price)),
                contentPadding: EdgeInsets.zero,
              ),
          ],
        ),
      ),
      const SizedBox(height: 8),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: TextField(
              key: const Key('subscription.promo-code'),
              controller: _codeController,
              maxLength: 32,
              textDirection: TextDirection.ltr,
              textCapitalization: TextCapitalization.characters,
              autocorrect: false,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                labelText: tr('كود خصم (اختياري)', 'Promo code (optional)'),
                counterText: '',
              ),
            ),
          ),
          const SizedBox(width: 8),
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: NasehButton(
              key: const Key('subscription.apply-code'),
              label: tr('طبّق الكود', 'Apply code'),
              variant: NasehButtonVariant.secondary,
              size: NasehButtonSize.medium,
              expand: false,
              onPressed: _quoteLoading || !_codeWaiting ? null : _applyCode,
            ),
          ),
        ],
      ),
    ],
  );

  Widget _paymentMethods(
    AsyncValue<List<BillingMethod>> methods,
  ) => methods.when(
    loading: () => Center(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: CircularProgressIndicator(
          color: context.tone(NasehColors.brand500),
        ),
      ),
    ),
    error: (error, _) => Column(
      children: [
        _MessageBox(message: billingErrorMessage(error), warning: true),
        TextButton(
          onPressed: () => ref.invalidate(billingMethodsProvider),
          child: Text(tr('جرّب تاني', 'Try again')),
        ),
      ],
    ),
    data: (items) {
      if (items.isEmpty) {
        return _MessageBox(
          message: tr(
            'الاشتراك بيفتح قريب. مفيش طرق دفع متاحة دلوقتي.',
            'Subscriptions open soon. There are no payment methods right now.',
          ),
          warning: false,
        );
      }
      final selected = items.where((item) => item.id == _methodId).firstOrNull;
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          RadioGroup<String>(
            groupValue: _methodId,
            onChanged: (value) => setState(() => _methodId = value ?? ''),
            child: Column(
              children: [
                for (final method in items)
                  RadioListTile<String>(
                    value: method.id,
                    title: Text(method.name),
                    contentPadding: EdgeInsets.zero,
                  ),
              ],
            ),
          ),
          if (selected != null) ...[
            const SizedBox(height: 6),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: NasehPalette.of(context).canvas,
                borderRadius: BorderRadius.circular(NasehRadius.md),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: SelectableText(
                            selected.account,
                            textDirection: TextDirection.ltr,
                            style: NasehType.h3,
                          ),
                        ),
                      ),
                      NasehButton(
                        key: const Key('subscription.copy-account'),
                        label: _copiedMethodId == selected.id
                            ? tr('اتنسخ', 'Copied')
                            : tr('انسخ', 'Copy'),
                        variant: NasehButtonVariant.secondary,
                        size: NasehButtonSize.medium,
                        expand: false,
                        onPressed: () => _copyAccount(selected),
                      ),
                    ],
                  ),
                  if (selected.instructions.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Text(selected.instructions, style: NasehType.body),
                  ],
                ],
              ),
            ),
          ],
        ],
      );
    },
  );

  Widget _confirmation() => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text.rich(
        TextSpan(
          children: [
            TextSpan(text: '${tr('الطلب باسم', 'Request for')} '),
            TextSpan(text: widget.person, style: NasehType.bodyStrong),
          ],
        ),
        style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
      ),
      if ((_quote?.amount ?? 0) > 0) ...[
        const SizedBox(height: 14),
        TextField(
          key: const Key('subscription.reference'),
          controller: _referenceController,
          maxLength: 120,
          decoration: InputDecoration(
            labelText: tr(
              'الرقم أو الاسم اللي حوّلت منه',
              'Name or number you sent the money from',
            ),
            counterText: '',
            hintText: tr(
              'عشان نلاقي تحويلك ونفعّل الاشتراك أسرع.',
              'So we can find your transfer and activate your plan sooner.',
            ),
          ),
          onChanged: (_) => setState(() {}),
        ),
      ],
      const SizedBox(height: 12),
      TextField(
        key: const Key('subscription.note'),
        controller: _noteController,
        maxLength: 500,
        maxLines: 2,
        decoration: InputDecoration(
          labelText: tr('ملاحظة (اختياري)', 'Note (optional)'),
          counterText: '',
        ),
      ),
      const SizedBox(height: 8),
      Text(
        tr(
          'حد من فريق ناصح هيراجع التحويل ويفعّل الباقة يدويًا. مفيش تجديد تلقائي.',
          'Someone on the Naseh team will check the transfer and activate the plan manually. Nothing renews automatically.',
        ),
        style: NasehType.caption.copyWith(
          color: NasehPalette.of(context).muted,
        ),
      ),
    ],
  );

  Widget _success() => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(
        Icons.check_circle,
        size: 48,
        color: context.tone(NasehColors.brand600),
      ),
      const SizedBox(height: 14),
      Text(
        tr(
          'طلبك وصل، بنراجعه ونفعّله',
          'Your request arrived. We will review and activate it.',
        ),
        textAlign: TextAlign.center,
        style: NasehType.h3,
      ),
      const SizedBox(height: 10),
      Text(
        tr(
          'هتلاقي حالة الطلب في صفحة الاشتراك، وهيوصلك إشعار لما يتفعّل.',
          'You can check the request status on this page. We will notify you when it is active.',
        ),
        textAlign: TextAlign.center,
        style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
      ),
      const SizedBox(height: 10),
      Text(
        tr(
          'حد من فريق ناصح هيراجع التحويل ويفعّل الباقة يدويًا. مفيش تجديد تلقائي.',
          'Someone on the Naseh team will check the transfer and activate the plan manually. Nothing renews automatically.',
        ),
        textAlign: TextAlign.center,
        style: NasehType.caption.copyWith(
          color: NasehPalette.of(context).muted,
        ),
      ),
      const SizedBox(height: 18),
      NasehButton(
        label: tr('اقفل', 'Close'),
        onPressed: () => Navigator.maybePop(context),
      ),
    ],
  );
}

class _QuoteSummary extends StatelessWidget {
  const _QuoteSummary({required this.quote});

  final Quote quote;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: palette.canvas,
        borderRadius: BorderRadius.circular(NasehRadius.md),
      ),
      child: Column(
        children: [
          if (quote.discount > 0) ...[
            _QuoteLine(
              label: tr('السعر قبل الخصم', 'Price before discount'),
              value: formatMoney(quote.listPrice),
            ),
            const SizedBox(height: 7),
            _QuoteLine(
              label: tr('الخصم', 'Discount'),
              value: formatMoney(-quote.discount),
              color: context.tone(NasehColors.brand600),
            ),
            const SizedBox(height: 7),
          ],
          _QuoteLine(
            label: tr('المدة', 'Duration'),
            value: daysWord(quote.days),
          ),
          const SizedBox(height: 8),
          Divider(height: 1, color: palette.line),
          const SizedBox(height: 8),
          _QuoteLine(
            label: tr('الإجمالي', 'Total'),
            value: formatMoney(quote.amount),
            strong: true,
          ),
        ],
      ),
    );
  }
}

class _QuoteLine extends StatelessWidget {
  const _QuoteLine({
    required this.label,
    required this.value,
    this.color,
    this.strong = false,
  });

  final String label;
  final String value;
  final Color? color;
  final bool strong;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Flexible(
        child: Text(
          label,
          style: NasehType.body.copyWith(
            color: color ?? NasehPalette.of(context).muted,
          ),
        ),
      ),
      const SizedBox(width: 12),
      Text(
        value,
        style: (strong ? NasehType.bodyStrong : NasehType.body).copyWith(
          color: color,
        ),
      ),
    ],
  );
}

class _MessageBox extends StatelessWidget {
  const _MessageBox({required this.message, required this.warning});

  final String message;
  final bool warning;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: warning
          ? context.tone(NasehColors.warning50)
          : NasehPalette.of(context).canvas,
      borderRadius: BorderRadius.circular(NasehRadius.sm),
    ),
    child: Text(message, style: NasehType.captionMedium),
  );
}
