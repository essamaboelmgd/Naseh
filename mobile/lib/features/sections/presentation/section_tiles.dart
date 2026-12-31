import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/app_sections.dart';

const _gap = 8.0;
const _tilePadding = 8.0;
const _badge = 32.0;
const _minTileHeight = 52.0;

/// How many tiles sit side by side: two while the longest word of [labels]
/// fits beside its icon, otherwise one, so no word is ever cut in the middle.
int sectionColumns(
  BuildContext context,
  double width,
  Iterable<String> labels,
) {
  final painter = TextPainter(
    textDirection: Directionality.of(context),
    textScaler: MediaQuery.textScalerOf(context),
  );
  final style = DefaultTextStyle.of(context).style.merge(NasehType.bodyStrong);
  var longest = 0.0;
  for (final label in labels) {
    for (final word in nasehTranslate(context, label).split(' ')) {
      painter
        ..text = TextSpan(text: word, style: style)
        ..layout();
      if (painter.width > longest) longest = painter.width;
    }
  }
  painter.dispose();
  final room = (width - _gap) / 2 - _tilePadding * 2 - _badge - _gap;
  return longest.ceil() < room ? 2 : 1;
}

/// A title with the group's sections as tiles under it.
class SectionGroupTiles extends StatelessWidget {
  const SectionGroupTiles({
    super.key,
    required this.group,
    required this.labels,
    required this.onOpen,
    this.tileKeys = const {},
  });

  final SectionGroup group;

  /// Labels of the whole hub, so every group lines up in the same columns.
  final Iterable<String> labels;
  final ValueChanged<AppSection> onOpen;
  final Map<String, Key> tileKeys;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final columns = sectionColumns(context, constraints.maxWidth, labels);
          final sections = group.sections;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: _gap,
            children: [
              Semantics(
                header: true,
                child: NasehText(
                  group.title,
                  style: NasehType.captionMedium.copyWith(
                    color: NasehPalette.of(context).muted,
                  ),
                ),
              ),
              for (var i = 0; i < sections.length; i += columns)
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    spacing: _gap,
                    children: [
                      for (final section in sections.skip(i).take(columns))
                        Expanded(child: _tile(section)),
                      if (columns > 1 && i + 1 == sections.length)
                        const Spacer(),
                    ],
                  ),
                ),
            ],
          );
        },
      ),
    );
  }

  Widget _tile(AppSection section) => SectionTile(
    key: tileKeys[section.id] ?? ValueKey('section-${section.id}'),
    section: section,
    tone: group.tone,
    onTap: () => onOpen(section),
  );
}

class SectionTile extends StatelessWidget {
  const SectionTile({
    super.key,
    required this.section,
    required this.tone,
    required this.onTap,
  });

  final AppSection section;
  final String tone;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      child: Material(
        color: NasehPalette.of(context).surface,
        borderRadius: BorderRadius.circular(NasehShape.field),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(NasehShape.field),
          child: Container(
            constraints: const BoxConstraints(minHeight: _minTileHeight),
            padding: const EdgeInsets.all(_tilePadding),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(NasehShape.field),
              border: Border.all(color: NasehPalette.of(context).line),
            ),
            child: Row(
              spacing: _gap,
              children: [
                IconBadge(icon: section.icon, tone: tone, size: _badge),
                Expanded(
                  child: NasehText(section.label, style: NasehType.bodyStrong),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The wide card of the financial plan, with a line saying what it is.
class PlanSectionCard extends StatelessWidget {
  const PlanSectionCard({super.key, required this.onOpen});

  final ValueChanged<AppSection> onOpen;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Semantics(
      button: true,
      child: NasehCard(
        color: palette.brandSoft,
        onTap: () => onOpen(planSection),
        child: Row(
          spacing: 12,
          children: [
            LucideIcon(planSection.icon, size: 24, color: palette.brandInk),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 2,
                children: [
                  NasehText(planSection.label, style: NasehType.h3),
                  NasehText(
                    'درجة صحتك المالية وتوزيع دخلك.',
                    style: NasehType.caption.copyWith(color: palette.muted),
                  ),
                ],
              ),
            ),
            LucideIcon(
              forwardChevron(context),
              size: 18,
              color: palette.brandInk,
            ),
          ],
        ),
      ),
    );
  }
}
