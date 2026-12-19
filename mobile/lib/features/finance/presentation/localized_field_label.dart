import 'package:material_ui/material_ui.dart';

import '../../../core/localization/naseh_localizations.dart';
import '../../../core/widgets/form_page.dart';

/// Translates field captions while leaving field values untouched.
class LocalizedFieldLabel extends StatelessWidget {
  const LocalizedFieldLabel(this.label, {super.key});

  final String label;

  @override
  Widget build(BuildContext context) =>
      FieldLabel(nasehTranslate(context, label));
}
