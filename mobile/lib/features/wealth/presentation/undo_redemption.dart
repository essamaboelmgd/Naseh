import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/form_page.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../../finance/application/wealth_actions.dart';
import '../../finance/presentation/correction_parts.dart';

/// Opens a redeemed certificate again when the redemption was a mistake.
class UndoRedemption extends ConsumerStatefulWidget {
  const UndoRedemption({super.key, required this.holdingId});

  final String holdingId;

  @override
  ConsumerState<UndoRedemption> createState() => _UndoRedemptionState();
}

class _UndoRedemptionState extends ConsumerState<UndoRedemption> {
  bool _busy = false;
  String? _error;

  Future<void> _undo() async {
    final confirmed = await showNasehConfirm(
      context,
      title: tr('ترجع في الاسترداد؟', 'Undo the redemption?'),
      message: tr(
        'الشهادة هترجع مفتوحة، ولو الفلوس دخلت حساب هتخرج منه.',
        'The certificate opens again, and any money added to an account is taken back out.',
      ),
      confirmLabel: tr('ارجع فيه', 'Undo it'),
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(wealthActionsProvider).undoRedemption(widget.holdingId);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = correctionMessage(error));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const SizedBox(height: 8),
      NasehButton(
        label: tr('ارجع في الاسترداد', 'Undo the redemption'),
        variant: NasehButtonVariant.secondary,
        loading: _busy,
        onPressed: _undo,
      ),
      if (_error != null) ErrorText(_error),
    ],
  );
}
