import '../../../core/localization/naseh_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_button.dart';
import '../../../core/widgets/sheet_parts.dart';

/// Shown when the free plan has no room for another asset.
Future<void> showHoldingsLimitSheet(BuildContext context) {
  final router = GoRouter.maybeOf(context);
  return showModalBottomSheet<void>(
    context: context,
    useRootNavigator: true,
    useSafeArea: true,
    showDragHandle: true,
    builder: (sheetContext) => Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SheetHeader(
          title: 'وصلت للحد الأقصى',
          onClose: () => Navigator.pop(sheetContext),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
          child: Column(
            spacing: 14,
            children: [
              Container(
                width: 72,
                height: 72,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: NasehColors.accent50,
                  shape: BoxShape.circle,
                ),
                child: const LucideIcon(
                  Lucide.crown,
                  size: 32,
                  color: NasehColors.warning700,
                ),
              ),
              NasehText(
                'الباقة المجانية بتسمح بـ 5 أصول مفتوحة. اقفل أصل مش محتاجه، '
                'أو رقّي باقتك علشان تتابع كل ثروتك من غير حد.',
                textAlign: TextAlign.center,
                style: NasehType.body.copyWith(
                  color: NasehPalette.of(context).muted,
                ),
              ),
              NasehButton(
                label: 'شوف الباقات',
                icon: Lucide.crown,
                onPressed: () {
                  Navigator.pop(sheetContext);
                  router?.push('/subscription');
                },
              ),
            ],
          ),
        ),
      ],
    ),
  );
}
