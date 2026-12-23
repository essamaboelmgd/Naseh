import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../auth/presentation/phone_sign_in.dart';
import '../data/waitlist_repository.dart';

const _minNameLength = 2;
final _emailShape = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

/// Asks for a name, number and optional email, then shows the person's place
/// in line. [initialPhone] is the number they already typed on sign-in.
class WaitlistScreen extends ConsumerStatefulWidget {
  const WaitlistScreen({super.key, this.initialPhone});

  final String? initialPhone;

  @override
  ConsumerState<WaitlistScreen> createState() => _WaitlistScreenState();
}

class _WaitlistScreenState extends ConsumerState<WaitlistScreen> {
  final _name = TextEditingController();
  final _email = TextEditingController();
  late final _phone = TextEditingController(text: widget.initialPhone);
  bool _busy = false;
  String? _error;
  int? _position;

  @override
  void initState() {
    super.initState();
    for (final controller in [_name, _phone, _email]) {
      controller.addListener(_refresh);
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _email.dispose();
    super.dispose();
  }

  void _refresh() => setState(() {});

  bool get _emailOk =>
      _email.text.trim().isEmpty || _emailShape.hasMatch(_email.text.trim());

  bool get _ready =>
      _name.text.trim().length >= _minNameLength &&
      isValidPhoneInput(_phone.text) &&
      _emailOk;

  Future<void> _submit() async {
    if (_busy || !_ready) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final position = await ref
          .read(waitlistRepositoryProvider)
          .join(
            name: _name.text.trim(),
            phone: _phone.text.trim(),
            email: _email.text.trim(),
          );
      if (mounted) setState(() => _position = position);
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _error = error.code == 'VALIDATION_FAILED'
              ? 'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678'
              : error.message,
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final position = _position;
    if (position != null) return WaitlistJoined(position: position);
    return FormPage(
      title: 'انضم لقايمة الانتظار',
      subtitle:
          'ناصح لسه في مرحلة قايمة الانتظار. سجّل بياناتك وهنبعتلك أول ما نفتح.',
      action: NasehButton(
        label: 'انضم لقايمة الانتظار',
        variant: NasehButtonVariant.brand,
        loading: _busy,
        onPressed: _ready ? _submit : null,
      ),
      children: [
        const FieldLabel('الاسم'),
        TextField(
          key: const Key('waitlist-name'),
          controller: _name,
          enabled: !_busy,
          maxLength: 80,
          textInputAction: TextInputAction.next,
          autofillHints: const [AutofillHints.name],
          decoration: const InputDecoration(counterText: ''),
        ),
        const SizedBox(height: 16),
        const FieldLabel('رقم الموبايل'),
        PhoneNumberField(
          controller: _phone,
          enabled: !_busy,
          onSubmitted: () {},
        ),
        const SizedBox(height: 16),
        const FieldLabel('الإيميل (اختياري)'),
        TextField(
          key: const Key('waitlist-email'),
          controller: _email,
          enabled: !_busy,
          keyboardType: TextInputType.emailAddress,
          textDirection: TextDirection.ltr,
          autocorrect: false,
          textInputAction: TextInputAction.done,
          autofillHints: const [AutofillHints.email],
          onSubmitted: (_) => _submit(),
          decoration: InputDecoration(
            errorText: _emailOk
                ? null
                : nasehTranslate(context, 'اكتب إيميل صحيح أو سيبه فاضي.'),
          ),
        ),
        ErrorText(_error),
      ],
    );
  }
}

/// The confirmation: the person's place in line and what happens next.
class WaitlistJoined extends StatelessWidget {
  const WaitlistJoined({super.key, required this.position});

  final int position;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return FormPage(
      title: 'اتسجلت في القايمة',
      subtitle: 'شكرًا إنك مهتم بناصح.',
      action: NasehButton(
        label: 'تمام',
        variant: NasehButtonVariant.brand,
        onPressed: () =>
            context.canPop() ? context.pop() : context.go('/welcome'),
      ),
      children: [
        NasehCard(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              LucideIcon(Lucide.check, size: 40, color: palette.brandInk),
              const SizedBox(height: 12),
              NasehText('ترتيبك', style: NasehType.caption),
              const SizedBox(height: 4),
              Text(
                '$position',
                key: const Key('waitlist-position'),
                style: NasehType.h1.copyWith(color: palette.brandInk),
              ),
              const SizedBox(height: 12),
              NasehText(
                'هنبعتلك أول ما نفتح.',
                textAlign: TextAlign.center,
                style: NasehType.body.copyWith(color: palette.muted),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
