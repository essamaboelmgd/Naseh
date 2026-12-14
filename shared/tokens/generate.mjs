const HEADER = 'Generated from shared/tokens/tokens.json. Run `npm run tokens` to update.';

const kebab = (value) => value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const camel = (...parts) =>
  parts
    .map((part, index) => {
      const word = String(part);
      return index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join('');

const colorEntries = (tokens) =>
  Object.entries(tokens.color).flatMap(([group, shades]) =>
    Object.entries(shades).map(([shade, hex]) => ({ group, shade, hex })),
  );

export function toCss(tokens) {
  const lines = [`/* ${HEADER} */`, '@theme {'];
  for (const { group, shade, hex } of colorEntries(tokens)) {
    lines.push(`  --color-${group}-${shade}: ${hex};`);
  }
  for (const [name, px] of Object.entries(tokens.radius)) {
    lines.push(`  --radius-${name}: ${px}px;`);
  }
  lines.push(
    `  --font-ui: '${tokens.font.ui} Variable', '${tokens.font.ui}', system-ui, sans-serif;`,
  );
  lines.push(`  --font-wordmark: '${tokens.font.wordmark}', '${tokens.font.ui}', sans-serif;`);
  for (const [name, style] of Object.entries(tokens.text)) {
    const key = kebab(name);
    lines.push(`  --text-${key}: ${style.size}px;`);
    lines.push(`  --text-${key}--line-height: ${style.lineHeight};`);
    lines.push(`  --text-${key}--font-weight: ${style.weight};`);
  }
  lines.push('}', '');
  return lines.join('\n');
}

const dartColor = (hex) => `Color(0xFF${hex.replace('#', '').toUpperCase()})`;

export function toDart(tokens) {
  const lines = [
    `// ${HEADER}`,
    '// ignore_for_file: constant_identifier_names',
    '',
    "import 'package:flutter/painting.dart';",
    '',
  ];

  lines.push('abstract final class NasehColors {');
  for (const { group, shade, hex } of colorEntries(tokens)) {
    lines.push(`  static const ${camel(group, shade)} = ${dartColor(hex)};`);
  }
  for (const [name, [from, to]] of Object.entries(tokens.gradient)) {
    lines.push(
      `  static const ${camel('gradient', name)} = [${dartColor(from)}, ${dartColor(to)}];`,
    );
  }
  lines.push('}', '');

  lines.push('abstract final class NasehRadius {');
  for (const [name, px] of Object.entries(tokens.radius)) {
    lines.push(`  static const double ${name} = ${px};`);
  }
  lines.push('}', '');

  lines.push('abstract final class NasehSpace {');
  for (const [name, px] of Object.entries(tokens.space)) {
    lines.push(`  static const double s${name} = ${px};`);
  }
  lines.push('}', '');

  lines.push('abstract final class NasehFonts {');
  lines.push(`  static const ui = '${tokens.font.ui}';`);
  lines.push(`  static const wordmark = '${tokens.font.wordmark}';`);
  lines.push('}', '');

  lines.push('abstract final class NasehTextStyles {');
  for (const [name, style] of Object.entries(tokens.text)) {
    lines.push(
      `  static const ${name} = TextStyle(fontFamily: NasehFonts.ui, fontSize: ${style.size}, fontWeight: FontWeight.w${style.weight}, height: ${style.lineHeight});`,
    );
  }
  lines.push('}', '');
  return lines.join('\n');
}
