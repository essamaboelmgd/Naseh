import 'debt_models.dart';

/// What the debts list asks the server for. Equal filters share one cache entry.
class DebtFilter {
  const DebtFilter({this.direction, this.status, this.personId, this.group});

  final DebtDirection? direction;
  final DebtStatus? status;
  final String? personId;
  final String? group;

  Map<String, Object?> toQuery() => {
    'direction': ?direction?.api,
    'status': ?status?.api,
    'personId': ?personId,
    'group': ?group,
  };

  @override
  bool operator ==(Object other) =>
      other is DebtFilter &&
      other.direction == direction &&
      other.status == status &&
      other.personId == personId &&
      other.group == group;

  @override
  int get hashCode => Object.hash(direction, status, personId, group);
}
