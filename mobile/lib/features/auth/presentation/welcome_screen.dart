import '../../../core/platform/web_pages.dart';
import '../../../core/localization/naseh_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/google_mark.dart';
import '../../../core/widgets/logo.dart';
import '../../../core/widgets/naseh_button.dart';
import '../data/onboarding_store.dart';
import '../application/google_proof.dart';
import '../application/session_controller.dart';
import '../application/sign_in_methods.dart';
import '../data/auth_models.dart';
import '../../../core/network/api_exception.dart';
import 'credential_screen.dart';
import 'phone_password_form.dart';
import 'phone_sign_in.dart';
import '../../waitlist/application/launch_provider.dart';
import 'onboarding/onboarding_screen.dart';
import '../../../core/localization/app_language.dart';

/// The first screen of a signed-out user: the intro slides once, then sign-in.
class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final seen = ref.watch(onboardingSeenProvider);
    if (!seen.hasValue) return const Scaffold();
    if (seen.requireValue) return const LoginScreen();
    return OnboardingScreen(onDone: () => markOnboardingSeen(ref));
  }
}

/// A5: phone-first sign-in with Google, email and password as alternatives.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  bool _googleBusy = false;
  bool _passwordBusy = false;
  bool _useCode = false;
  late final _phone = PhoneSignInController(
    request: (phone) => ref.read(sessionProvider.notifier).requestCode(phone),
    onSent: (sent) async {
      if (mounted) await context.push('/code', extra: sent);
    },
    onWaitlistOnly: (phone) async {
      if (mounted) await context.push('/waitlist', extra: phone);
    },
  );

  void _openWaitlist() =>
      context.push('/waitlist', extra: _phone.text.text.trim());

  bool get _busy => _googleBusy || _passwordBusy || _phone.sending;

  @override
  void initState() {
    super.initState();
    _phone.addListener(_refresh);
  }

  @override
  void dispose() {
    _phone
      ..removeListener(_refresh)
      ..dispose();
    super.dispose();
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  Future<void> _signInGoogle() async {
    if (_busy) return;
    setState(() => _googleBusy = true);
    try {
      final token = await acquireGoogleProof(ref, isActive: () => mounted);
      if (token == null || !mounted) return;
      final session = ref.read(sessionProvider.notifier);
      try {
        await session.googleLogin(token);
      } on ApiException catch (error) {
        if (error.code != 'TOTP_REQUIRED') rethrow;
        if (!mounted) return;
        final code = await showAuthenticatorCode(context);
        if (code != null && mounted) {
          await session.googleLogin(token, totp: code);
        }
      }
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: NasehText(error.message)));
      }
    } finally {
      if (mounted) setState(() => _googleBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final methods =
        ref.watch(signInMethodsProvider).value ?? SignInMethods.unknown;
    final passwordOnly = methods.phonePasswordOnly && !_useCode;
    final offerPassword = methods.password && !passwordOnly;
    final hasAlternatives = methods.google || methods.email || offerPassword;
    final waitlist = ref.watch(waitlistModeProvider).value ?? false;
    return Scaffold(
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) => SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(24, 48, 24, 20),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: constraints.maxHeight - 68,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const _Header(),
                      const SizedBox(height: 40),
                      if (passwordOnly || methods.phone) ...[
                        if (passwordOnly) ...[
                          PhonePasswordForm(
                            enabled: !_googleBusy,
                            onBusy: (busy) =>
                                setState(() => _passwordBusy = busy),
                          ),
                          if (methods.phone)
                            TextButton(
                              onPressed: _busy
                                  ? null
                                  : () => setState(() => _useCode = true),
                              child: const NasehText('عندي كود دخول'),
                            ),
                        ] else
                          _PhoneSection(
                            controller: _phone,
                            busy: _busy,
                            onWaitlist: waitlist ? _openWaitlist : null,
                          ),
                        if (hasAlternatives) ...[
                          const SizedBox(height: 24),
                          const _OrDivider(),
                          const SizedBox(height: 24),
                        ],
                      ] else
                        const _PhoneUnavailable(),
                      _Alternatives(
                        methods: methods,
                        offerPassword: offerPassword,
                        busy: _busy,
                        googleLoading: _googleBusy,
                        leadPrimary: !methods.phone && !passwordOnly,
                        onGoogle: _signInGoogle,
                      ),
                    ],
                  ),
                  const Padding(
                    padding: EdgeInsets.only(top: 24),
                    child: _Terms(),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header();

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Column(
      children: [
        const LogoMark(size: 64),
        const SizedBox(height: 20),
        NasehText(
          'أهلاً بيك في ناصح',
          textAlign: TextAlign.center,
          style: NasehType.h1,
        ),
        const SizedBox(height: 8),
        NasehText(
          'سجّل دخولك أو ابدأ حساب جديد في دقيقة',
          textAlign: TextAlign.center,
          style: NasehType.body.copyWith(color: palette.muted),
        ),
      ],
    );
  }
}

class _PhoneSection extends StatelessWidget {
  const _PhoneSection({
    required this.controller,
    required this.busy,
    this.onWaitlist,
  });

  final PhoneSignInController controller;
  final bool busy;

  /// Set while the server is in waitlist mode.
  final VoidCallback? onWaitlist;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const FieldLabel('رقم الموبايل'),
        PhoneNumberField(
          controller: controller.text,
          enabled: !busy,
          onSubmitted: busy ? () {} : controller.submit,
        ),
        ErrorText(controller.error),
        const SizedBox(height: 16),
        NasehButton(
          label: 'ابعتلي كود',
          variant: NasehButtonVariant.brand,
          loading: controller.sending,
          onPressed: controller.ready && !busy ? controller.submit : null,
        ),
        const SizedBox(height: 10),
        NasehText(
          onWaitlist == null
              ? tr(
                  'لو أول مرة، هنعملّك حساب تلقائي.',
                  'First time here? We will create your account automatically.',
                )
              : tr(
                  'لو معندكش حساب، انضم لقايمة الانتظار.',
                  'No account yet? Join the waitlist.',
                ),
          textAlign: TextAlign.center,
          style: NasehType.caption.copyWith(color: palette.muted),
        ),
        if (onWaitlist != null) ...[
          const SizedBox(height: 12),
          NasehButton(
            label: 'انضم لقايمة الانتظار',
            variant: NasehButtonVariant.soft,
            onPressed: busy ? null : onWaitlist,
          ),
        ],
      ],
    );
  }
}

class _PhoneUnavailable extends StatelessWidget {
  const _PhoneUnavailable();

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 24),
    child: NasehText(
      'الدخول برقم الموبايل مش متاح دلوقتي. اختار طريقة تانية.',
      textAlign: TextAlign.center,
      style: NasehType.body.copyWith(color: NasehPalette.of(context).muted),
    ),
  );
}

class _OrDivider extends StatelessWidget {
  const _OrDivider();

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    final line = Expanded(child: Divider(height: 1, color: palette.line));
    return Row(
      children: [
        line,
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          child: NasehText(
            'أو',
            style: NasehType.caption.copyWith(color: palette.muted),
          ),
        ),
        line,
      ],
    );
  }
}

class _Alternatives extends StatelessWidget {
  const _Alternatives({
    required this.methods,
    required this.offerPassword,
    required this.busy,
    required this.googleLoading,
    required this.leadPrimary,
    required this.onGoogle,
  });

  final SignInMethods methods;

  /// False when the main form already asks for a password.
  final bool offerPassword;
  final bool busy;
  final bool googleLoading;

  /// Phone sign-in is off, so the first alternative is the main action.
  final bool leadPrimary;
  final VoidCallback onGoogle;

  @override
  Widget build(BuildContext context) {
    final variant = leadPrimary
        ? NasehButtonVariant.primary
        : NasehButtonVariant.secondary;
    final size = leadPrimary ? NasehButtonSize.large : NasehButtonSize.medium;
    var first = true;
    NasehButtonVariant next() {
      final current = first ? variant : NasehButtonVariant.secondary;
      first = false;
      return current;
    }

    final buttons = [
      if (methods.google)
        NasehButton(
          label: 'كمّل بـ Google',
          leading: const GoogleMark(),
          variant: next(),
          size: size,
          loading: googleLoading,
          onPressed: busy ? null : onGoogle,
        ),
      if (methods.email)
        NasehButton(
          label: 'كمّل بالإيميل',
          icon: Lucide.mail,
          variant: next(),
          size: size,
          onPressed: busy ? null : () => context.push('/email'),
        ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (index, button) in buttons.indexed) ...[
          if (index > 0) const SizedBox(height: 12),
          button,
        ],
        if (offerPassword)
          Padding(
            padding: EdgeInsets.only(top: buttons.isEmpty ? 0 : 8),
            child: TextButton(
              onPressed: busy ? null : () => context.push('/password'),
              child: const NasehText('عندك كلمة مرور؟ ادخل بيها'),
            ),
          ),
      ],
    );
  }
}

class _Terms extends StatelessWidget {
  const _Terms();

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Column(
      children: [
        NasehText(
          'بالمتابعة انت موافق على شروط الاستخدام وسياسة الخصوصية.',
          textAlign: TextAlign.center,
          style: NasehType.micro.copyWith(color: palette.muted),
        ),
        Wrap(
          alignment: WrapAlignment.center,
          children: [
            _link('اقرا الشروط', '/terms'),
            _link('اقرا سياسة الخصوصية', '/privacy'),
          ],
        ),
      ],
    );
  }

  Widget _link(String label, String path) => TextButton(
    onPressed: () => openNasehPage(path),
    child: NasehText(label, style: NasehType.captionMedium),
  );
}
