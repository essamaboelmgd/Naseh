import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../capture/presentation/capture_flow.dart';
import '../../categories/presentation/categories_screen.dart';

/// One destination of the hub.
@immutable
class AppSection {
  const AppSection({
    required this.id,
    required this.label,
    required this.icon,
    required this.open,
  });

  AppSection.page({
    required this.id,
    required this.label,
    required this.icon,
    required String location,
  }) : open = ((context) => context.push<void>(location));

  final String id;
  final String label;
  final LucideIconData icon;
  final Future<void> Function(BuildContext context) open;
}

@immutable
class SectionGroup {
  const SectionGroup({
    required this.title,
    required this.tone,
    required this.sections,
  });

  final String title;

  /// Icon colour shared by the group, by the API's tone names.
  final String tone;
  final List<AppSection> sections;
}

/// Pages with their own place outside the hub. Only a search shows them.
final searchOnlyGroup = SectionGroup(
  title: 'صفحات تانية',
  tone: 'gray',
  sections: [
    AppSection(
      id: 'transactions',
      label: 'العمليات',
      icon: Lucide.list,
      open: (context) async => context.go('/transactions'),
    ),
    AppSection.page(
      id: 'notifications',
      label: 'التنبيهات',
      icon: Lucide.bell,
      location: '/notifications',
    ),
  ],
);

const moneyGroupTitle = 'فلوسك';
const netWorthSectionId = 'net-worth';

final planSection = AppSection.page(
  id: 'plan',
  label: 'خطتك المالية',
  icon: Lucide.chart,
  location: '/planning/plan',
);

final sectionGroups = <SectionGroup>[
  SectionGroup(
    title: moneyGroupTitle,
    tone: 'green',
    sections: [
      AppSection.page(
        id: 'accounts',
        label: 'الحسابات',
        icon: Lucide.wallet,
        location: '/accounts',
      ),
      AppSection.page(
        id: 'budgets',
        label: 'الميزانيات',
        icon: Lucide.pie,
        location: '/planning/budgets',
      ),
      AppSection.page(
        id: 'obligations',
        label: 'الالتزامات والاشتراكات',
        icon: Lucide.calendar,
        location: '/planning/obligations',
      ),
      AppSection.page(
        id: 'goals',
        label: 'الأهداف',
        icon: Lucide.target,
        location: '/planning/goals',
      ),
    ],
  ),
  SectionGroup(
    title: 'ثروتك',
    tone: 'amber',
    sections: [
      AppSection.page(
        id: netWorthSectionId,
        label: 'صافي الثروة',
        icon: Lucide.bank,
        location: '/planning/net-worth',
      ),
      AppSection.page(
        id: 'investments',
        label: 'الاستثمارات',
        icon: Lucide.trend,
        location: '/planning/investments',
      ),
      AppSection.page(
        id: 'gold',
        label: 'الدهب',
        icon: Lucide.gold,
        location: '/gold',
      ),
    ],
  ),
  SectionGroup(
    title: 'الناس',
    tone: 'blue',
    sections: [
      AppSection.page(
        id: 'debts',
        label: 'الديون والسلف',
        icon: Lucide.swap,
        location: '/debts',
      ),
      AppSection.page(
        id: 'splits',
        label: 'تقسيم فاتورة',
        icon: Lucide.split,
        location: '/splits',
      ),
      AppSection.page(
        id: 'family',
        label: 'العيلة',
        icon: Lucide.users,
        location: '/family',
      ),
    ],
  ),
  SectionGroup(
    title: 'يومك',
    tone: 'violet',
    sections: [
      AppSection.page(
        id: 'habits',
        label: 'العادات',
        icon: Lucide.listChecks,
        location: '/habits',
      ),
      AppSection.page(
        id: 'tasks',
        label: 'المهام والمواعيد',
        icon: Lucide.tasks,
        location: '/tasks',
      ),
      AppSection.page(
        id: 'daily-review',
        label: 'المراجعة اليومية',
        icon: Lucide.fire,
        location: '/daily-review',
      ),
    ],
  ),
  SectionGroup(
    title: 'أدوات',
    tone: 'gray',
    sections: [
      const AppSection(
        id: 'capture',
        label: 'التسجيل التلقائي',
        icon: Lucide.sms,
        open: openCapture,
      ),
      const AppSection(
        id: 'categories',
        label: 'الفئات',
        icon: Lucide.tag,
        open: openCategories,
      ),
      AppSection.page(
        id: 'telegram',
        label: 'ناصح على تليجرام',
        icon: Lucide.send,
        location: '/telegram',
      ),
      AppSection.page(
        id: 'settings',
        label: 'الإعدادات',
        icon: Lucide.settings,
        location: '/settings',
      ),
    ],
  ),
];
