import '../../finance/presentation/localized_field_label.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../application/session_controller.dart';
import '../application/sign_in_methods.dart';
import '../data/auth_models.dart';
import 'phone_password_form.dart';
import 'phone_sign_in.dart';

class PhoneScreen extends ConsumerStatefulWidget {
  const PhoneScreen({super.key});

  @override
  ConsumerState<PhoneScreen> createState() => _PhoneScreenState();
}

class _PhoneScreenState extends ConsumerState<PhoneScreen> {
  late final _phone = PhoneSignInController(
    request: (phone) => ref.read(sessionProvider.notifier).requestCode(phone),
    onSent: (sent) async {
      if (mounted) await context.push('/code', extra: sent);
    },
  );

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final methods =
        ref.watch(signInMethodsProvider).value ?? SignInMethods.unknown;
    if (methods.phonePasswordOnly) {
      return const FormPage(
        title: 'أهلاً بيك',
        subtitle: 'ادخل برقم موبايلك أو إيميلك وكلمة المرور.',
        action: SizedBox.shrink(),
        children: [PhonePasswordForm()],
      );
    }
    return ListenableBuilder(
      listenable: _phone,
      builder: (context, _) => FormPage(
        title: 'أهلاً بيك',
        subtitle: 'اكتب رقم موبايلك وهنبعتلك كود من 6 أرقام.',
        action: NasehButton(
          label: 'ابعتلي الكود',
          loading: _phone.sending,
          onPressed: _phone.ready ? _phone.submit : null,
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
          PhoneNumberField(
            controller: _phone.text,
            autofocus: true,
            onSubmitted: _phone.submit,
          ),
          ErrorText(_phone.error),
          const SizedBox(height: 20),
          const _PrivacyNote(),
        ],
      ),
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
        color: context.tone(NasehColors.brand50),
        borderRadius: BorderRadius.circular(NasehRadius.sm),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          LucideIcon(
            Lucide.shield,
            size: 18,
            color: context.tone(NasehColors.brand600),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: NasehText(
              'عمرنا ما هنطلب منك باسورد البنك أو رقم الكارت. ناصح بيقرا رسايلك بس، ومش بيحرّك فلوسك.',
              style: NasehTextStyles.caption.copyWith(
                color: context.tone(NasehColors.brand700),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
