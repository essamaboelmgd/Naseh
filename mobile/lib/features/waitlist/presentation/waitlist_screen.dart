import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/validation/email.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/naseh_select_field.dart';
import '../../auth/presentation/phone_sign_in.dart';
import '../data/governorates.dart';
import '../data/waitlist_repository.dart';
import '../../../core/localization/app_language.dart';

const _minNameLength = 2;
const _inviteLink =
    'https://naseh.shift-agency.net/waitlist/?utm_source=app&utm_campaign=invite';

/// Asks for a name, number, email and governorate, then shows the person's place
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
  String? _governorate;
  WaitlistPlace? _place;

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

  bool get _emailOk => isValidEmailInput(_email.text);

  bool get _ready =>
      _name.text.trim().length >= _minNameLength &&
      isValidPhoneInput(_phone.text) &&
      _emailOk &&
      _governorate != null;

  Future<void> _submit() async {
    final governorate = _governorate;
    if (_busy || !_ready || governorate == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final place = await ref
          .read(waitlistRepositoryProvider)
          .join(
            name: _name.text.trim(),
            phone: _phone.text.trim(),
            email: _email.text.trim(),
            governorate: governorate,
          );
      if (mounted) setState(() => _place = place);
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _error =
              error.code == 'VALIDATION_FAILED' &&
                  error.details['field'] == 'phone'
              ? tr(
                  'اكتب رقم موبايل مصري صحيح، زي 010 1234 5678',
                  'Enter a valid Egyptian mobile number, like 010 1234 5678',
                )
              : error.message,
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final place = _place;
    if (place != null) return WaitlistJoined(place: place);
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
          decoration: pageFieldDecoration(context).copyWith(counterText: ''),
        ),
        const SizedBox(height: 16),
        const FieldLabel('رقم الموبايل'),
        PhoneNumberField(
          controller: _phone,
          enabled: !_busy,
          onSubmitted: () {},
        ),
        const SizedBox(height: 16),
        const FieldLabel('الإيميل'),
        TextField(
          key: const Key('waitlist-email'),
          controller: _email,
          enabled: !_busy,
          keyboardType: TextInputType.emailAddress,
          textDirection: TextDirection.ltr,
          autocorrect: false,
          textInputAction: TextInputAction.next,
          autofillHints: const [AutofillHints.email],
          decoration: pageFieldDecoration(context).copyWith(
            errorText: _email.text.trim().isEmpty || _emailOk
                ? null
                : nasehTranslate(
                    context,
                    'اكتب إيميل صحيح، زي name@gmail.com.',
                  ),
          ),
        ),
        const SizedBox(height: 16),
        const FieldLabel('المحافظة'),
        NasehSelectField<String>(
          key: const Key('waitlist-governorate'),
          title: 'المحافظة',
          hint: const NasehText('اختار محافظتك'),
          initialValue: _governorate,
          decoration: pageFieldDecoration(context),
          items: [
            for (final MapEntry(:key, :value) in governorates.entries)
              DropdownMenuItem(value: key, child: NasehText(value)),
          ],
          onChanged: _busy
              ? null
              : (value) => setState(() => _governorate = value),
        ),
        ErrorText(_error),
      ],
    );
  }
}

/// The confirmation: the person's place in line and what happens next.
class WaitlistJoined extends StatelessWidget {
  const WaitlistJoined({super.key, required this.place});

  final WaitlistPlace place;

  String get _title {
    if (place.alreadyJoined) {
      return tr('إنت مسجل قبل كده', 'You are already on the list');
    }
    return place.founder
        ? tr('إنت عضو مؤسس', 'You are a founding member')
        : tr('اتسجلت في القايمة', 'You are on the list');
  }

  Future<void> _copyInvite(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    await Clipboard.setData(
      ClipboardData(
        text:
            '${nasehTranslate(context, 'سجّلت في ناصح، تطبيق مصري بيرتّب مصاريفك ويقولك كل يوم تقدر تصرف كام. احجز مكانك:')} $_inviteLink',
      ),
    );
    messenger.showSnackBar(
      const SnackBar(content: NasehText('الدعوة اتنسخت. ابعتها لصاحبك.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return FormPage(
      title: _title,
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
                '${place.position}',
                key: const Key('waitlist-position'),
                style: NasehType.h1.copyWith(color: palette.brandInk),
              ),
              const SizedBox(height: 12),
              if (place.founder) ...[
                NasehText(
                  'ليك 3 شهور بريميوم مجانًا وخصم 50% بعدها.',
                  textAlign: TextAlign.center,
                  style: NasehType.bodyStrong,
                ),
                const SizedBox(height: 8),
              ],
              NasehText(
                'هنبعتلك أول ما نفتح.',
                textAlign: TextAlign.center,
                style: NasehType.body.copyWith(color: palette.muted),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        NasehButton(
          label: 'انسخ دعوة لصاحبك',
          variant: NasehButtonVariant.soft,
          onPressed: () => _copyInvite(context),
        ),
      ],
    );
  }
}
