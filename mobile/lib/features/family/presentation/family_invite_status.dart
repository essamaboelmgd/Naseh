import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/format.dart';
import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../../core/widgets/sheet_parts.dart';
import '../data/family_repository.dart';

/// Until when the invitation works, and the way to take it back.
class FamilyInviteStatus extends ConsumerStatefulWidget {
  const FamilyInviteStatus({super.key, required this.expiresAt});

  final DateTime expiresAt;

  @override
  ConsumerState<FamilyInviteStatus> createState() => _FamilyInviteStatusState();
}

class _FamilyInviteStatusState extends ConsumerState<FamilyInviteStatus> {
  bool _busy = false;
  String? _error;

  Future<void> _cancel() async {
    final confirmed = await showNasehConfirm(
      context,
      title: tr('تلغي الدعوة؟', 'Cancel the invitation?'),
      message: tr(
        'الكود اللي بعتّه هيبطل يشتغل.',
        'The code you sent will stop working.',
      ),
      confirmLabel: tr('إلغاء الدعوة', 'Cancel invite'),
      cancelLabel: tr('رجوع', 'Back'),
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(familyRepositoryProvider).cancelInvite();
      if (mounted) ref.invalidate(familyProvider);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final until =
        '${formatDate(widget.expiresAt)} · ${formatTime(widget.expiresAt)}';
    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: NasehCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 10,
          children: [
            Text(
              tr(
                'الدعوة شغالة لحد $until',
                'The invitation works until $until',
              ),
              style: NasehType.body,
            ),
            if (_error != null)
              Text(
                _error!,
                style: NasehType.caption.copyWith(
                  color: context.tone(NasehColors.danger600),
                ),
              ),
            NasehButton(
              label: tr('إلغاء الدعوة', 'Cancel invite'),
              variant: NasehButtonVariant.danger,
              size: NasehButtonSize.medium,
              loading: _busy,
              onPressed: _cancel,
            ),
          ],
        ),
      ),
    );
  }
}
