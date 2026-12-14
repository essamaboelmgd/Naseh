import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../application/session_controller.dart';

const currencies = {
  'EGP': 'جنيه مصري',
  'USD': 'دولار أمريكي',
  'SAR': 'ريال سعودي',
  'AED': 'درهم إماراتي',
  'KWD': 'دينار كويتي',
  'EUR': 'يورو',
};

class SetupScreen extends ConsumerStatefulWidget {
  const SetupScreen({super.key});

  @override
  ConsumerState<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends ConsumerState<SetupScreen> {
  final _name = TextEditingController();
  String _currency = 'EGP';
  int? _salaryDay;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _name.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(sessionProvider.notifier)
          .completeOnboarding(
            name: _name.text.trim(),
            currency: _currency,
            salaryDay: _salaryDay,
          );
    } on ApiException catch (error) {
      setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return FormPage(
      showBack: false,
      eyebrow: 'خطوة واحدة وخلاص',
      title: 'نتعرّف عليك',
      subtitle:
          'ناصح بيحسب الشهر من يوم مرتبك عشان «تقدر تصرف كام» يطلع مظبوط.',
      action: NasehButton(
        label: 'يلا بينا',
        loading: _saving,
        onPressed: _name.text.trim().isEmpty ? null : _save,
      ),
      children: [
        const FieldLabel('اسمك'),
        TextField(
          key: const Key('name-field'),
          controller: _name,
          textInputAction: TextInputAction.next,
          textCapitalization: TextCapitalization.words,
          maxLength: 60,
          decoration: const InputDecoration(counterText: ''),
        ),
        const SizedBox(height: 20),
        const FieldLabel('العملة الأساسية'),
        DropdownButtonFormField<String>(
          initialValue: _currency,
          items: [
            for (final entry in currencies.entries)
              DropdownMenuItem(value: entry.key, child: Text(entry.value)),
          ],
          onChanged: (value) => setState(() => _currency = value ?? 'EGP'),
        ),
        const SizedBox(height: 20),
        const FieldLabel('مرتبك بينزل يوم كام؟'),
        DropdownButtonFormField<int?>(
          initialValue: _salaryDay,
          items: [
            const DropdownMenuItem(child: Text('مش ثابت')),
            for (var day = 1; day <= 31; day++)
              DropdownMenuItem(value: day, child: Text('يوم $day')),
          ],
          onChanged: (value) => setState(() => _salaryDay = value),
        ),
        ErrorText(_error),
      ],
    );
  }
}
