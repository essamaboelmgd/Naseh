import '../../finance/data/debt_models.dart';

/// The open debts of one person, with what is left on them together.
class PersonDebts {
  const PersonDebts({required this.person, required this.debts});

  final PersonRef person;
  final List<Debt> debts;

  int get remaining => debts.fold(0, (sum, debt) => sum + debt.remaining);
}

/// Groups the unsettled [debts] by person. The person owed the most comes
/// first, and a person's own debts keep the order the server sent.
List<PersonDebts> groupByPerson(List<Debt> debts) {
  final byPerson = <String, List<Debt>>{};
  for (final debt in debts) {
    if (debt.isSettled) continue;
    byPerson.putIfAbsent(debt.person.id, () => []).add(debt);
  }
  final groups = [
    for (final list in byPerson.values)
      PersonDebts(person: list.first.person, debts: list),
  ]..sort((a, b) => b.remaining.compareTo(a.remaining));
  return groups;
}
