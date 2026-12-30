// Writes lib/core/icons/lucide_icons.dart from the Lucide icons installed for the web app.
// Run from mobile/: node tool/generate_icons.mjs && dart format lib/core/icons
import { readFileSync, writeFileSync } from 'node:fs';

const source = new URL('../../node_modules/lucide-react/dist/esm/icons/', import.meta.url);

const icons = {
  home: 'house', list: 'list', target: 'target', chat: 'message-square', plus: 'plus',
  bell: 'bell', search: 'search', wallet: 'wallet', bank: 'landmark', cash: 'banknote',
  card: 'credit-card', swap: 'arrow-left-right', arrowUp: 'arrow-up-right',
  arrowDown: 'arrow-down-left', users: 'users', user: 'user', chart: 'chart-line',
  pie: 'chart-pie', spark: 'sparkle', fire: 'flame', eye: 'eye', eyeOff: 'eye-off',
  food: 'utensils', car: 'car', bag: 'shopping-bag', bolt: 'zap', game: 'gamepad-2',
  heart: 'heart', homeBill: 'receipt', gift: 'gift', gold: 'cone', trend: 'trending-up',
  calendar: 'calendar', clock: 'clock', check: 'check', close: 'x',
  chevronDown: 'chevron-down', chevronLeft: 'chevron-left', chevronRight: 'chevron-right',
  arrowRight: 'arrow-right', arrowLeft: 'arrow-left', more: 'ellipsis', filter: 'funnel',
  settings: 'settings', lock: 'lock', finger: 'fingerprint-pattern', shield: 'shield', mail: 'mail',
  phone: 'smartphone', sms: 'message-square-text', mic: 'mic', camera: 'camera',
  receipt: 'receipt-text', upload: 'upload', download: 'download', send: 'send',
  edit: 'pen-line', trash: 'trash-2', globe: 'globe', moon: 'moon', logout: 'log-out',
  help: 'circle-question-mark', crown: 'crown', link: 'link', tasks: 'square-check-big',
  info: 'info', alert: 'triangle-alert', repeat: 'repeat', tag: 'tag', scan: 'scan-line',
  grid: 'layout-grid', coin: 'circle-dollar-sign', cart: 'shopping-cart', book: 'book-open',
  briefcase: 'briefcase', coffee: 'coffee', plane: 'plane', shirt: 'shirt', baby: 'baby',
  paw: 'paw-print', tools: 'wrench', sliders: 'sliders-horizontal', undo: 'undo-2',
  archive: 'archive', archiveRestore: 'archive-restore', scale: 'scale', copy: 'copy',
  laptop: 'laptop', ring: 'gem', split: 'split', savings: 'piggy-bank', backspace: 'delete', externalLink: 'external-link',
  shieldCheck: 'shield-check', bitcoin: 'bitcoin', trendDown: 'trending-down',
  mosque: 'mosque', water: 'glass-water', dumbbell: 'dumbbell', footprints: 'footprints',
  moonStar: 'moon-star', graduation: 'graduation-cap', star: 'star', listChecks: 'list-checks',
  grip: 'grip-vertical',
};

const n = Number;
const circle = (cx, cy, rx, ry = rx) =>
  `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;

function rect({ x = 0, y = 0, width, height, rx = 0, ry = rx }) {
  [x, y, width, height, rx, ry] = [x, y, width, height, rx, ry].map(n);
  if (!rx) return `M${x} ${y}H${x + width}V${y + height}H${x}Z`;
  const corner = (ex, ey) => `A${rx} ${ry} 0 0 1 ${ex} ${ey}`;
  return (
    `M${x + rx} ${y}H${x + width - rx}${corner(x + width, y + ry)}` +
    `V${y + height - ry}${corner(x + width - rx, y + height)}` +
    `H${x + rx}${corner(x, y + height - ry)}V${y + ry}${corner(x + rx, y)}Z`
  );
}

function toPath([tag, a]) {
  if (tag === 'path') return a.d;
  if (tag === 'circle') return circle(n(a.cx), n(a.cy), n(a.r));
  if (tag === 'ellipse') return circle(n(a.cx), n(a.cy), n(a.rx), n(a.ry));
  if (tag === 'rect') return rect(a);
  if (tag === 'line') return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  const points = a.points.trim().split(/[\s,]+/).map(n);
  const d = points.reduce((s, v, i) => s + (i % 2 ? ` ${v}` : `${i ? 'L' : 'M'}${v}`), '');
  return tag === 'polygon' ? `${d}Z` : d;
}

const sizes = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Absolute M, L, C, Q, A and Z only, space separated, so Dart can read it by splitting. */
function normalise(d) {
  let i = 0;
  const skip = () => { while (/[\s,]/.test(d[i] ?? '')) i += 1; };
  const number = () => {
    skip();
    const match = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(d.slice(i));
    i += match[0].length;
    return n(match[0]);
  };
  const flag = () => { skip(); return n(d[i++]); };
  const out = [];
  const round = (v) => Math.round(v * 1000) / 1000;
  let [x, y, sx, sy, cx, cy] = [0, 0, 0, 0, 0, 0];
  let command = '';
  let previous = '';
  for (skip(); i < d.length; skip()) {
    if (/[a-z]/i.test(d[i])) command = d[i++];
    const kind = command.toUpperCase();
    const relative = command !== kind;
    const args = [];
    for (let k = 0; k < sizes[kind]; k += 1) {
      args.push(kind === 'A' && (k === 3 || k === 4) ? flag() : number());
    }
    const [ox, oy] = [relative ? x : 0, relative ? y : 0];
    const push = (op, values) => out.push([op, ...values.map(round)].join(' '));
    if (kind === 'Z') {
      push('Z', []);
      [x, y] = [sx, sy];
    } else if (kind === 'M' || kind === 'L') {
      [x, y] = [ox + args[0], oy + args[1]];
      push(kind, [x, y]);
      if (kind === 'M') { [sx, sy] = [x, y]; command = relative ? 'l' : 'L'; }
    } else if (kind === 'H' || kind === 'V') {
      if (kind === 'H') x = ox + args[0];
      else y = oy + args[0];
      push('L', [x, y]);
    } else if (kind === 'C' || kind === 'S') {
      const smooth = /[CS]/.test(previous);
      const first = kind === 'C'
        ? [ox + args[0], oy + args[1]]
        : [smooth ? 2 * x - cx : x, smooth ? 2 * y - cy : y];
      const rest = args.slice(kind === 'C' ? 2 : 0).map((v, k) => v + (k % 2 ? oy : ox));
      push('C', [...first, ...rest]);
      [cx, cy, x, y] = rest;
    } else if (kind === 'Q' || kind === 'T') {
      const smooth = /[QT]/.test(previous);
      const control = kind === 'Q'
        ? [ox + args[0], oy + args[1]]
        : [smooth ? 2 * x - cx : x, smooth ? 2 * y - cy : y];
      const end = args.slice(-2).map((v, k) => v + (k ? oy : ox));
      push('Q', [...control, ...end]);
      [cx, cy] = control;
      [x, y] = end;
    } else {
      [x, y] = [ox + args[5], oy + args[6]];
      push('A', [...args.slice(0, 5), x, y]);
    }
    previous = kind;
  }
  return out.join(' ');
}

/** Some names only re-export another file, so follow the re-export. */
async function load(file) {
  const url = new URL(`${file}.mjs`, source);
  const { __iconData } = await import(url);
  if (__iconData) return __iconData;
  const target = /from '\.\/(.+)\.mjs'/.exec(readFileSync(url, 'utf8'))[1];
  return load(target);
}

const lines = [];
for (const [name, file] of Object.entries(icons)) {
  const __iconData = await load(file);
  const d = __iconData.node.map((node) => normalise(toPath(node))).join(' ');
  lines.push(`  /// Lucide \`${file}\`.\n  static const ${name} = LucideIconData('${d}');`);
}

writeFileSync(
  new URL('../lib/core/icons/lucide_icons.dart', import.meta.url),
  `// Generated by tool/generate_icons.mjs from Lucide (ISC licence). Do not edit by hand.
import 'lucide_icon.dart';

abstract final class Lucide {
${lines.join('\n\n')}
}
`,
);
