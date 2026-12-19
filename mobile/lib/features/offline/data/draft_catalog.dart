import '../../../core/network/api_client.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/data/finance_repository.dart';
import 'transaction_drafts.dart';

class DraftAccount {
  const DraftAccount(this.id, this.name, this.currency);
  final String id;
  final String name;
  final String currency;
  Json toJson() => {'id': id, 'name': name, 'currency': currency};
  factory DraftAccount.fromJson(Json json) => DraftAccount(
    json['id']! as String,
    json['name']! as String,
    json['currency']! as String,
  );
}

class DraftCategory {
  const DraftCategory(this.id, this.name, this.kind);
  final String id;
  final String name;
  final CategoryKind kind;
  Json toJson() => {'id': id, 'name': name, 'kind': kind.api};
  factory DraftCategory.fromJson(Json json) => DraftCategory(
    json['id']! as String,
    json['name']! as String,
    CategoryKind.parse(json['kind']),
  );
}

class DraftCatalog {
  const DraftCatalog(this.accounts, this.categories);
  final List<DraftAccount> accounts;
  final List<DraftCategory> categories;

  factory DraftCatalog.fromApi(
    List<Account> accounts,
    List<Category> categories,
  ) => DraftCatalog(
    [
      for (final a in accounts)
        if (!a.archived) DraftAccount(a.id, a.name, a.currency),
    ],
    [
      for (final c in categories)
        if (!c.archived) DraftCategory(c.id, c.ref.name, c.kind),
    ],
  );

  Json toJson() => {
    'accounts': accounts.map((a) => a.toJson()).toList(),
    'categories': categories.map((c) => c.toJson()).toList(),
  };

  factory DraftCatalog.fromJson(Json json) => DraftCatalog(
    [
      for (final a in json['accounts']! as List)
        DraftAccount.fromJson(Map<String, Object?>.from(a as Map)),
    ],
    [
      for (final c in json['categories']! as List)
        DraftCategory.fromJson(Map<String, Object?>.from(c as Map)),
    ],
  );
}

/// Refreshes only the account and category labels needed for offline entry.
Future<void> refreshDraftCatalog({
  required String userId,
  required FinanceRepository finance,
  required TransactionDraftStore store,
  required bool Function() isCurrent,
}) async {
  final accounts = await finance.accounts();
  final categories = await finance.categories();
  if (!isCurrent()) return;
  await store.saveCatalog(
    userId,
    DraftCatalog.fromApi(accounts.accounts, categories).toJson(),
  );
}
