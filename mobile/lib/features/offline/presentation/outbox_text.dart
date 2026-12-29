import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';

const savedOfflineNotice = 'اتحفظت على موبايلك وهتترفع أول ما النت يرجع.';

bool _isEnglish(BuildContext context) =>
    Localizations.localeOf(context).languageCode == 'en';

String _count(int count, {required bool english}) {
  if (english) return count == 1 ? '1 transaction' : '$count transactions';
  return switch (count) {
    1 => 'عملية',
    2 => 'عمليتين',
    >= 3 && <= 10 => '$count عمليات',
    _ => '$count عملية',
  };
}

String waitingLabel(BuildContext context, int count) {
  final english = _isEnglish(context);
  final items = _count(count, english: english);
  return english ? '$items waiting to upload' : '$items في انتظار الرفع';
}

String reviewLabel(BuildContext context, int count) {
  final english = _isEnglish(context);
  final items = _count(count, english: english);
  if (english) return '$items ${count == 1 ? 'needs' : 'need'} your review';
  return '$items ${count == 2 ? 'محتاجين' : 'محتاجة'} مراجعتك';
}

String offlineLabel(BuildContext context, DateTime? shownFrom) {
  final english = _isEnglish(context);
  if (shownFrom == null) return english ? 'No connection.' : 'مفيش نت.';
  final moment = savedAtLabel(context, shownFrom);
  return english
      ? 'No connection. Figures from $moment.'
      : 'مفيش نت. الأرقام من $moment.';
}

String savedAtLabel(BuildContext context, DateTime moment) {
  final local = moment.toLocal();
  final time = formatTime(local);
  if (DateUtils.isSameDay(local, DateTime.now())) {
    return _isEnglish(context) ? 'today $time' : 'النهارده $time';
  }
  final locale = _isEnglish(context) ? 'en' : 'ar_EG';
  return '${DateFormat('d MMMM', locale).format(local)} $time';
}

String signOutWarning(BuildContext context, int count) {
  final english = _isEnglish(context);
  final items = _count(count, english: english);
  return english
      ? 'You have $items not uploaded yet. They stay on this phone and upload when you sign in with the same account.'
      : 'عندك $items لسه ما اترفعتش. هتفضل محفوظة على الموبايل ده وتترفع لما تدخل بنفس الحساب.';
}

String uploadedNotice(int count, {required bool english}) {
  final items = _count(count, english: english);
  if (english) return '$items uploaded.';
  return count == 2
      ? 'اترفعت عمليتين كانوا مستنيين النت.'
      : 'اترفعت $items كانت مستنية النت.';
}
