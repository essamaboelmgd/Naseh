import 'package:material_ui/material_ui.dart';

import '../theme/tokens.g.dart';
import '../theme/naseh_palette.dart';

/// The design's 46×28 switch.
class NasehToggle extends StatelessWidget {
  const NasehToggle({super.key, required this.value, required this.onChanged});

  final bool value;
  final ValueChanged<bool> onChanged;

  static const _duration = Duration(milliseconds: 160);

  @override
  Widget build(BuildContext context) {
    return Semantics(
      toggled: value,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onChanged(!value),
        child: AnimatedContainer(
          duration: _duration,
          width: 46,
          height: 28,
          padding: const EdgeInsets.all(3),
          decoration: BoxDecoration(
            color: value ? NasehColors.brand500 : NasehPalette.of(context).line,
            borderRadius: BorderRadius.circular(NasehRadius.pill),
          ),
          child: AnimatedAlign(
            duration: _duration,
            alignment: value
                ? AlignmentDirectional.centerEnd
                : AlignmentDirectional.centerStart,
            child: const DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
              ),
              child: SizedBox.square(dimension: 22),
            ),
          ),
        ),
      ),
    );
  }
}
