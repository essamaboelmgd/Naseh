import 'package:dio/dio.dart';
import 'package:naseh/core/network/api_client.dart';

class Phase10Api extends ApiClient {
  Phase10Api() : super(Dio());

  final calls = <String>[];
  bool fail = false;
  bool reviewed = false;
  final readIds = <String>{};

  Json get review => {
    'date': '2026-12-18',
    'streak': 12,
    'reviewed': reviewed,
    'days': [
      for (var day = 12; day <= 18; day++)
        {'date': '2026-12-$day', 'reviewed': day <= 16 || reviewed},
    ],
    'transactions': [
      {
        'id': 't1',
        'title': 'طلبات',
        'type': 'EXPENSE',
        'amount': 18500,
        'currency': 'EGP',
        'categoryName': 'أكل',
        'categoryIcon': 'food',
        'categoryTone': 'orange',
        'accountName': 'إنستاباي',
      },
      {
        'id': 't2',
        'title': 'بنزين',
        'type': 'EXPENSE',
        'amount': 35000,
        'currency': 'EGP',
        'categoryName': 'مواصلات',
        'categoryIcon': 'car',
        'categoryTone': 'amber',
        'accountName': 'نقدي',
      },
      {
        'id': 't3',
        'title': 'كافيه',
        'type': 'EXPENSE',
        'amount': 6500,
        'currency': 'EGP',
        'categoryName': 'أكل',
        'categoryIcon': 'food',
        'categoryTone': 'orange',
        'accountName': 'نقدي',
      },
    ],
  };

  Json notification(
    String id,
    String title,
    String body,
    String kind,
    String time, {
    bool read = false,
  }) => {
    'id': id,
    'title': title,
    'body': body,
    'kind': kind,
    'read': read || readIds.contains(id),
    'createdAt': time,
  };

  List<Json> get notifications => [
    notification(
      'n1',
      'المواصلات عدّت الميزانية',
      'صرفت 1,080 من 1,000. نعدّل الحد ولا نسحب من التسوق؟',
      'BUDGET',
      '2026-12-18T10:12:00',
    ),
    notification(
      'n2',
      'اتسجلت 3 عمليات لوحدها',
      'من رسايل CIB وإنستاباي. راجعهم في ثانية.',
      'GENERAL',
      '2026-12-18T09:40:00',
    ),
    notification(
      'n3',
      'الدهب طلع 2.4%',
      'عيار 21 بقى 3,990. دهبك زاد 3,900 ج.م.',
      'PRICE',
      '2026-12-18T08:00:00',
      read: true,
    ),
    notification(
      'n4',
      'النت بعد 3 أيام',
      'فاتورة WE 450 ج.م يوم 17. هتتسجل لوحدها لما تدفع.',
      'REMINDER',
      '2026-12-17T18:30:00',
      read: true,
    ),
    notification(
      'n5',
      'منى رجّعت 200',
      'الرصيد اللي ليك عندها بقى 500 ج.م.',
      'GENERAL',
      '2026-12-17T14:15:00',
      read: true,
    ),
  ];

  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    calls.add('GET $path');
    if (fail) throw StateError('offline');
    if (path == '/daily-review') return review;
    if (path == '/notifications') {
      return {
        'items': notifications,
        'unreadCount': notifications
            .where((item) => item['read'] == false)
            .length,
      };
    }
    throw StateError(path);
  }

  @override
  Future<Json> post(String path, [Object? body]) async {
    calls.add('POST $path');
    if (fail) throw StateError('offline');
    if (path == '/daily-review/complete') {
      reviewed = true;
      return review;
    }
    if (path == '/notifications/read-all') {
      readIds.addAll(['n1', 'n2', 'n3', 'n4', 'n5']);
      return {'unreadCount': 0};
    }
    throw StateError(path);
  }

  @override
  Future<Json> patch(String path, Object body) async {
    calls.add('PATCH $path');
    if (fail) throw StateError('offline');
    final id = path.split('/')[2];
    readIds.add(id);
    return notifications.firstWhere((item) => item['id'] == id);
  }
}
