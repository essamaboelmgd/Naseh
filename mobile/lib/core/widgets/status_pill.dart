import 'package:material_ui/material_ui.dart';

import '../theme/tokens.g.dart';

/// A small coloured label for a status.
class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.label,
    required this.color,
    required this.background,
  });

  final String label;
  final Color color;
  final Color background;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(NasehRadius.pill),
      ),
      child: Text(label, style: NasehTextStyles.micro.copyWith(color: color)),
    );
  }
}
