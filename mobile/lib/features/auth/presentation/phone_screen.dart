import '../../finance/presentation/localized_field_label.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../application/session_controller.dart';

class PhoneScreen extends ConsumerStatefulWidget {
  const PhoneScreen({super.key});

  @override
  ConsumerState<PhoneScreen> createState() => _PhoneScreenState();
}

class _PhoneScreenState extends ConsumerState<PhoneScreen> {
  final _phone = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _phone.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final sent = await ref
          .read(sessionProvider.notifier)
          .requestCode(_phone.text.trim());
      if (mounted) await context.push('/code', extra: sent);
    } on ApiException catch (error) {
      setState(
        () => _error = error.code == 'VALIDATION_FAILED'
            ? 'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678'
            : error.message,
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ready = _phone.text.trim().length >= 10;
    return FormPage(
      title: 'أهلاً بيك',
      subtitle: 'اكتب رقم موبايلك وهنبعتلك كود من 6 أرقام.',
      action: NasehButton(
        label: 'ابعتلي الكود',
        loading: _sending,
        onPressed: ready ? _submit : null,
      ),
      footer: NasehText(
        'بالدخول انت موافق على الشروط وسياسة الخصوصية.',
        textAlign: TextAlign.center,
        style: NasehTextStyles.micro.copyWith(
          color: NasehPalette.of(context).subtle,
        ),
      ),
      children: [
        const LocalizedFieldLabel('رقم الموبايل'),
        Directionality(
          textDirection: TextDirection.ltr,
          child: TextField(
            key: const Key('phone-field'),
            controller: _phone,
            autofocus: true,
            keyboardType: TextInputType.phone,
            autofillHints: const [AutofillHints.telephoneNumberNational],
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => ready ? _submit() : null,
            inputFormatters: [
              FilteringTextInputFormatter.digitsOnly,
              LengthLimitingTextInputFormatter(11),
            ],
            style: NasehTextStyles.h3.copyWith(letterSpacing: 1),
            decoration: InputDecoration(
              hintText: '010 1234 5678',
              prefixIcon: Container(
                margin: const EdgeInsets.all(8),
                padding: const EdgeInsets.symmetric(horizontal: 10),
                alignment: Alignment.center,
                width: 52,
                decoration: BoxDecoration(
                  color: NasehPalette.of(context).soft,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Text('+20', style: NasehTextStyles.bodyStrong),
              ),
            ),
          ),
        ),
        ErrorText(_error),
        const SizedBox(height: 20),
        const _PrivacyNote(),
      ],
    );
  }
}

class _PrivacyNote extends StatelessWidget {
  const _PrivacyNote();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: NasehColors.brand50,
        borderRadius: BorderRadius.circular(NasehRadius.sm),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const LucideIcon(
            Lucide.shield,
            size: 18,
            color: NasehColors.brand600,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: NasehText(
              'عمرنا ما هنطلب منك باسورد البنك أو رقم الكارت. ناصح بيقرا رسايلك بس، ومش بيحرّك فلوسك.',
              style: NasehTextStyles.caption.copyWith(
                color: NasehColors.brand700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
