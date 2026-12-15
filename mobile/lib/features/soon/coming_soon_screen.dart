import 'package:material_ui/material_ui.dart';

import '../../core/icons/lucide_icon.dart';
import '../../core/widgets/empty_state.dart';
import '../../core/widgets/naseh_app_bar.dart';

/// Sections the design shows whose data arrives in a later phase.
enum SoonFeature {
  naseh('naseh', 'ناصح', Lucide.chat, 'اسأل ناصح عن فلوسك ويرد عليك.'),
  netWorth(
    'net-worth',
    'صافي الثروة',
    Lucide.trend,
    'الدهب والأسهم والشهادات وكل اللي تملكه في رقم واحد.',
  ),
  safeToSpend(
    'safe-to-spend',
    'تقدر تصرف النهارده',
    Lucide.target,
    'رقم يومي محسوب من دخلك وأهدافك ومدفوعاتك الجاية.',
  ),
  streak('streak', 'أيام ورا بعض', Lucide.fire, 'متابعتك اليومية لمصاريفك.'),
  notifications(
    'notifications',
    'التنبيهات',
    Lucide.bell,
    'تنبيهات بمواعيد الدفع والميزانيات.',
  ),
  capture(
    'capture',
    'التسجيل التلقائي',
    Lucide.sms,
    'سجّل من رسالة البنك أو صورة الإيصال أو بصوتك.',
  ),
  statementShare(
    'statement-share',
    'مشاركة كشف الحساب',
    Lucide.send,
    'ابعت كشف الحساب على واتساب أو احفظه PDF.',
  ),
  dateFilter(
    'date-filter',
    'فلترة بالتاريخ',
    Lucide.calendar,
    'اعرض عمليات يوم أو شهر معين.',
  ),
  splitShare(
    'split-share',
    'مشاركة الفاتورة على واتساب',
    Lucide.send,
    'ابعت الفاتورة لكل صحابك في رسالة واحدة. دلوقتي تقدر تنسخ الرابط.',
  ),
  dataExport(
    'data-export',
    'تصدير بياناتك',
    Lucide.download,
    'نزّل كل عملياتك وحساباتك في ملف Excel.',
  ),
  accountDelete(
    'account-delete',
    'مسح الحساب',
    Lucide.trash,
    'مسح حسابك وكل بياناتك هيبقى متاح من هنا قريب.',
  ),
  socialSignIn(
    'social-sign-in',
    'الدخول بجوجل أو الإيميل',
    Lucide.user,
    'دلوقتي بتدخل برقم موبايلك. باقي الطرق جاية قريب.',
  );

  const SoonFeature(this.slug, this.title, this.icon, this.body);

  final String slug;
  final String title;
  final LucideIconData icon;
  final String body;

  String get location => '/soon/$slug';

  /// Opens the «قريبًا» page without going through the signed-in router,
  /// so it also works during sign-in and setup.
  Future<void> open(BuildContext context) => Navigator.of(context).push<void>(
    MaterialPageRoute(builder: (_) => ComingSoonScreen(feature: this)),
  );
}

class ComingSoonScreen extends StatelessWidget {
  const ComingSoonScreen({super.key, required this.feature});

  final SoonFeature feature;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: NasehAppBar(title: feature.title),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 120),
        children: [
          EmptyState(icon: feature.icon, title: 'قريبًا', body: feature.body),
        ],
      ),
    );
  }
}
