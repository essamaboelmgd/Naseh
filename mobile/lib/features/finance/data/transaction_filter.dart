import 'finance_models.dart';

const transactionsPageSize = 30;

/// What the transactions list is narrowed to. Value equality makes it a provider key.
class TransactionFilter {
  const TransactionFilter({
    this.type,
    this.accountId,
    this.categoryId,
    this.query = '',
  });

  final TransactionType? type;
  final String? accountId;
  final String? categoryId;
  final String query;

  bool get isActive =>
      type != null ||
      accountId != null ||
      categoryId != null ||
      query.trim().isNotEmpty;

  TransactionFilter copyWith({
    TransactionType? Function()? type,
    String? query,
  }) => TransactionFilter(
    type: type == null ? this.type : type(),
    accountId: accountId,
    categoryId: categoryId,
    query: query ?? this.query,
  );

  Map<String, Object?> toQuery({required int page}) => {
    'page': page,
    'pageSize': transactionsPageSize,
    if (type != null) 'type': type!.api,
    if (accountId != null) 'accountId': accountId,
    if (categoryId != null) 'categoryId': categoryId,
    if (query.trim().isNotEmpty) 'q': query.trim(),
  };

  @override
  bool operator ==(Object other) =>
      other is TransactionFilter &&
      other.type == type &&
      other.accountId == accountId &&
      other.categoryId == categoryId &&
      other.query.trim() == query.trim();

  @override
  int get hashCode => Object.hash(type, accountId, categoryId, query.trim());
}
