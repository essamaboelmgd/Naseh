import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/theme/naseh_palette.dart';
import '../../../core/theme/tokens.g.dart';

/// Asks the user to type DELETE before the account goes.
class DeleteAccountDialog extends StatefulWidget {
  const DeleteAccountDialog({super.key, required this.english});
  final bool english;

  @override
  State<DeleteAccountDialog> createState() => _DeleteAccountDialogState();
}

class _DeleteAccountDialogState extends State<DeleteAccountDialog> {
  String _input = '';
  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(
      widget.english
          ? 'Delete account?'
          : tr('تمسح حسابك؟', 'Delete your account?'),
    ),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          widget.english
              ? 'This permanently deletes your account and data. Type DELETE to confirm.'
              : 'ده هيمسح حسابك وبياناتك نهائيًا. اكتب DELETE للتأكيد.',
        ),
        const SizedBox(height: 12),
        TextField(
          textDirection: TextDirection.ltr,
          onChanged: (value) => setState(() => _input = value),
          decoration: const InputDecoration(hintText: 'DELETE'),
        ),
      ],
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(widget.english ? 'Cancel' : tr('إلغاء', 'Cancel')),
      ),
      TextButton(
        onPressed: _input == 'DELETE'
            ? () => Navigator.pop(context, true)
            : null,
        child: Text(
          widget.english ? 'Delete' : tr('امسح', 'Delete'),
          style: TextStyle(color: context.tone(NasehColors.danger600)),
        ),
      ),
    ],
  );
}
