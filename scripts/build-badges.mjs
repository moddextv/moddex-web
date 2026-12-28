import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

import { INK, MARK } from './mark.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'badges');

const PAPER = '#FFFFFF';

const mark = (fill) =>
  `<g transform="translate(28 28) scale(2.25)" fill="${fill}">` +
  MARK.map((d) => `<path d="${d}"/>`).join('') +
  `</g>`;

const glyphs = {
  diamond: (ink, fill) =>
    `<path d="M44 38 H84 L102 58 L64 101 L26 58 Z" fill="${ink}"/>` +
    `<g fill="none" stroke="${fill}" stroke-width="4.5" stroke-linejoin="round">` +
    `<path d="M26 58 H102"/><path d="M44 38 L52 58 L64 101 L76 58 L84 38"/></g>`,

  check: (ink) =>
    `<path d="M40 66 L57 83 L89 47" fill="none" stroke="${ink}" stroke-width="14" ` +
    `stroke-linecap="round" stroke-linejoin="round"/>`,

  wrench: (ink) =>
    `<g transform="rotate(45 64 64)" fill="${ink}">` +
    `<path d="M47.15 27.86 A22 22 0 1 0 80.85 27.86 L72.43 34.93 A11 11 0 1 1 55.57 34.93 Z"/>` +
    `<rect x="56" y="52" width="16" height="48" rx="8"/>` +
    `</g>`,

  heart: (ink) =>
    `<path d="M64 93 C64 93 33 74 33 53 C33 42 42 34 52 34 C58 34 63 37 64 43 ` +
    `C65 37 70 34 76 34 C86 34 95 42 95 53 C95 74 64 93 64 93 Z" fill="${ink}"/>`,

  crown: (ink) =>
    `<path d="M34 79 V43 L50 59 L64 34 L78 59 L94 43 V79 Z" fill="${ink}"/>` +
    `<rect x="34" y="84" width="60" height="11" rx="5" fill="${ink}"/>`,

  robot: (ink, fill) =>
    `<g fill="${ink}">` +
    `<circle cx="64" cy="34" r="7"/>` +
    `<rect x="61" y="38" width="6" height="12"/>` +
    `<rect x="30" y="64" width="8" height="20" rx="4"/>` +
    `<rect x="90" y="64" width="8" height="20" rx="4"/>` +
    `<rect x="36" y="48" width="56" height="52" rx="14"/>` +
    `</g>` +
    `<g fill="${fill}">` +
    `<circle cx="52" cy="68" r="7"/>` +
    `<circle cx="76" cy="68" r="7"/>` +
    `<rect x="50" y="83" width="28" height="8" rx="4"/>` +
    `</g>`,

  // the bot with its face replaced by a tick: a bot somebody vouches for
  botCheck: (ink, fill) =>
    `<g fill="${ink}">` +
    `<circle cx="64" cy="34" r="7"/>` +
    `<rect x="61" y="38" width="6" height="12"/>` +
    `<rect x="30" y="64" width="8" height="20" rx="4"/>` +
    `<rect x="90" y="64" width="8" height="20" rx="4"/>` +
    `<rect x="36" y="48" width="56" height="52" rx="14"/>` +
    `</g>` +
    `<path d="M49 75 L60 86 L80 63" fill="none" stroke="${fill}" stroke-width="10" ` +
    `stroke-linecap="round" stroke-linejoin="round"/>`,

  boost: (ink) =>
    `<g fill="none" stroke="${ink}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M40 62 L64 40 L88 62"/><path d="M40 92 L64 70 L88 92"/></g>`,

  // carved rather than drawn: the grid is wide negative space, so it holds at 16px
  globe: (ink, fill) =>
    `<circle cx="64" cy="64" r="36" fill="${ink}"/>` +
    `<g fill="none" stroke="${fill}" stroke-width="11">` +
    `<path d="M28 64 H100"/><ellipse cx="64" cy="64" rx="18" ry="36"/></g>`,

  // a fingerprint: a real person, ridges and a whorl
  fingerprint: (ink) =>
    `<g fill="none" stroke="${ink}" stroke-width="9" stroke-linecap="round">` +
    `<path d="M34 96 V62 A30 30 0 0 1 94 62 V80"/>` +
    `<path d="M50 100 V64 A14 14 0 0 1 78 64 V96"/>` +
    `<path d="M64 100 V70"/>` +
    `</g>`,

  star: (ink) =>
    `<path d="M64 32 L72.8 54.9 L97.3 56.2 L78.3 71.6 L84.6 95.3 L64 82 L43.4 95.3 L49.7 71.6 ` +
    `L30.7 56.2 L55.2 54.9 Z" fill="${ink}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>`,

  // a flag planted: there first
  flag: (ink) =>
    `<rect x="36" y="28" width="10" height="72" rx="5" fill="${ink}"/>` +
    `<path d="M46 32 H94 L82 51 L94 70 H46 Z" fill="${ink}" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>`,

  // a four-point spark with a small one beside it, the early patron's gleam
  spark: (ink) =>
    `<path d="M58 22 C61 46 66 52 90 56 C66 60 61 66 58 90 C55 66 50 60 26 56 C50 52 55 46 58 22 Z" fill="${ink}"/>` +
    `<path d="M88 74 C89 84 91 86 101 87 C91 88 89 90 88 100 C87 90 85 88 75 87 C85 86 87 84 88 74 Z" fill="${ink}"/>`,

  mark: (ink) => mark(ink)
};

// the slug names the directory, the api row and the url. `name` is display text
const BADGES = [
  { slug: 'affiliate', fill: '#E800FF', ink: PAPER, glyph: 'diamond' },
  { slug: 'partner', fill: '#8E4AFF', ink: PAPER, glyph: 'check' },
  { slug: 'staff', fill: '#2E2E2E', ink: PAPER, glyph: 'wrench' },
  {
    slug: 'supporter',
    fill: '#15803D',
    ink: PAPER,
    glyph: 'heart',
    neon: { bg: '#04110A', dim: '#0B2A17', tube: '#22C55E', core: '#86EFAC' }
  },
  {
    slug: 'top-supporter',
    fill: '#FACC15',
    ink: INK,
    glyph: 'crown',
    neon: { bg: '#141003', dim: '#3A2E05', tube: '#FACC15', core: '#FDE68A' }
  },
  {
    slug: 'admin',
    fill: '#F87171',
    ink: INK,
    glyph: 'mark'
  },
  { slug: 'bot', fill: '#008585', ink: PAPER, glyph: 'robot' },
  { slug: 'verified-bot', fill: '#008585', ink: PAPER, glyph: 'botCheck' },
  { slug: 'booster', fill: '#FF73FA', ink: INK, glyph: 'boost' },
  { slug: 'translator', fill: '#2563EB', ink: PAPER, glyph: 'globe' },
  { slug: 'verified', fill: '#0EA5E9', ink: INK, glyph: 'fingerprint' },
  {
    slug: 'patron',
    fill: '#0F766E',
    ink: PAPER,
    glyph: 'star',
    neon: { bg: '#021314', dim: '#083436', tube: '#2DD4BF', core: '#99F6E4' }
  },
  {
    slug: 'early-patron',
    fill: '#1C1405',
    ink: '#F1B84A',
    glyph: 'spark',
    gold: true,
    chat: () =>
      tube({
        dim: '#3A2606',
        bg: '#120A01',
        frame: '#F5B83D',
        line: '#FFE7B0',
        glow: '#FCD58A',
        ink: [PAPER, PAPER]
      })
  },

  // color variants are worn in chat only, so no discord emoji is ever uploaded for one
  {
    slug: 'supporter-sky',
    fill: '#0369A1',
    ink: PAPER,
    glyph: 'heart',
    variant: true,
    neon: { bg: '#03111C', dim: '#0A2A40', tube: '#38BDF8', core: '#7DD3FC' }
  },
  {
    slug: 'supporter-violet',
    fill: '#6D28D9',
    ink: PAPER,
    glyph: 'heart',
    variant: true,
    neon: { bg: '#0B0518', dim: '#24104A', tube: '#A855F7', core: '#D8B4FE' }
  },
  {
    slug: 'supporter-rose',
    fill: '#BE123C',
    ink: PAPER,
    glyph: 'heart',
    variant: true,
    neon: { bg: '#16040A', dim: '#3A0A18', tube: '#F43F5E', core: '#FDA4AF' }
  },
  {
    slug: 'supporter-ember',
    fill: '#C2410C',
    ink: PAPER,
    glyph: 'heart',
    variant: true,
    neon: { bg: '#160803', dim: '#3A1606', tube: '#F97316', core: '#FDBA74' }
  },
  {
    slug: 'supporter-fuchsia',
    fill: '#A21CAF',
    ink: PAPER,
    glyph: 'heart',
    variant: true,
    neon: { bg: '#14031A', dim: '#3B0A45', tube: '#D946EF', core: '#F5D0FE' }
  },
  {
    slug: 'top-supporter-onyx',
    fill: '#18181B',
    ink: '#FACC15',
    glyph: 'crown',
    variant: true,
    neon: { bg: '#000000', dim: '#141416', tube: '#FDE047', core: '#FDE68A', frame: '#52525B' }
  },
  {
    slug: 'top-supporter-platinum',
    fill: '#E4E4E7',
    ink: INK,
    glyph: 'crown',
    variant: true,
    neon: { bg: '#0E0E11', dim: '#2A2A30', tube: '#E4E4E7', core: '#FFFFFF' }
  }
];

// shop designs and every animated twin are drawn by render-badges.mjs, which needs chrome
const DESIGNS = join(dirname(fileURLToPath(import.meta.url)), 'designs');
const LOOPS = JSON.parse(readFileSync(join(DESIGNS, 'loops.json'), 'utf8'));
const designs = readdirSync(DESIGNS)
  .filter((file) => file.endsWith('.svg'))
  .map((file) => file.replace(/\.svg$/, ''));

for (const slug of designs.filter((one) => !LOOPS[one])) {
  BADGES.push({ slug, design: readFileSync(join(DESIGNS, `${slug}.svg`), 'utf8'), variant: true });
}

// a twin wears its static badge's icon; only the chat mark moves
for (const slug of Object.keys(LOOPS)) {
  // a loop named after a badge itself replaces its chat mark, which then always moves
  const own = !slug.endsWith('-animated') && BADGES.find((one) => one.slug === slug);
  if (own) {
    own.moving = true;
    continue;
  }
  const of = BADGES.find((one) => one.slug === slug.replace(/-animated$/, ''));
  if (!of) throw new Error(`${slug} has no static badge`);
  BADGES.push({ ...of, slug, variant: true, twin: true });
}

// a dark tile with the mark and the frame lit like a tube
const neon = ({ neon: n }) => {
  const frame = n.frame ?? n.tube;
  const halo = (color, wide) =>
    `<feDropShadow dx="0" dy="0" stdDeviation="${wide ? 5 : 1.5}" flood-color="${color}" flood-opacity="${wide ? 0.85 : 1}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">\n` +
    `  <defs><radialGradient id="bg" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="${n.dim}"/><stop offset="1" stop-color="${n.bg}"/></radialGradient>` +
    `<filter id="tube" x="-50%" y="-50%" width="200%" height="200%">${halo(n.tube)}${halo(n.tube, true)}</filter>` +
    `<filter id="frame" x="-50%" y="-50%" width="200%" height="200%">${halo(frame)}${halo(frame, true)}</filter></defs>\n` +
    `  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>\n` +
    `  <rect x="6.5" y="6.5" width="115" height="115" rx="25.5" fill="none" stroke="${frame}" stroke-width="3" filter="url(#frame)"/>\n` +
    `  <rect x="6.5" y="6.5" width="115" height="115" rx="25.5" fill="none" stroke="${n.frame ? '#A1A1AA' : n.core}" stroke-width="1"/>\n` +
    `  <g filter="url(#tube)">${mark(n.core)}</g>\n` +
    `</svg>\n`
  );
};

// flat tiles reach 4..124 like the neon tiles and the designs, so a row reads one size
const GROW = 'translate(64 64) scale(1.153846) translate(-64 -64)';

// a dark tile with the drawing in gold leaf, the founders' badge
const GOLD_STOPS = [
  ['0', '#FDE68A'],
  ['.35', '#F1B84A'],
  ['.6', '#C98A1C'],
  ['1', '#F6D27A']
];

const goldTile = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">\n` +
  `  <defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">${GOLD_STOPS.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient></defs>\n` +
  `  <g transform="${GROW}">\n` +
  `  <rect x="12" y="12" width="104" height="104" rx="22" fill="#1C1405"/>\n` +
  `  <rect x="15" y="15" width="98" height="98" rx="19" fill="none" stroke="url(#gold)" stroke-width="3"/>\n` +
  `  ${inner}\n` +
  `  </g>\n` +
  `</svg>\n`;

// a neon tile whose mark may carry a colour per half, the logo's own green and pink
const tube = ({ dim, bg, frame, line, glow, ink, halo = [glow, glow] }) => {
  const shine = (id, color, wide = 5) =>
    `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0" stdDeviation="1.5" flood-color="${color}"/><feDropShadow dx="0" dy="0" stdDeviation="${wide}" flood-color="${color}" flood-opacity="0.85"/></filter>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">\n` +
    `  <defs><radialGradient id="bg" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="${dim}"/><stop offset="1" stop-color="${bg}"/></radialGradient>` +
    `${shine('frame', frame)}${shine('a', halo[0], 3)}${shine('b', halo[1], 3)}</defs>\n` +
    `  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bg)"/>\n` +
    `  <rect x="6.5" y="6.5" width="115" height="115" rx="25.5" fill="none" stroke="${frame}" stroke-width="3" filter="url(#frame)"/>\n` +
    `  <rect x="6.5" y="6.5" width="115" height="115" rx="25.5" fill="none" stroke="${line}" stroke-width="1"/>\n` +
    `  <g transform="translate(28 28) scale(2.25)"><path d="${MARK[0]}" fill="${ink[0]}" filter="url(#a)"/><path d="${MARK[1]}" fill="${ink[1]}" filter="url(#b)"/></g>\n` +
    `</svg>\n`
  );
};

const srgb = (v) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};

const luminance = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * srgb((n >> 16) & 255) + 0.7152 * srgb((n >> 8) & 255) + 0.0722 * srgb(n & 255);
};

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const svgFor = (badge, glyphName) => {
  const ink = badge.ink;
  const draw = glyphs[glyphName];

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">\n` +
    `  <g transform="${GROW}">\n` +
    `  <rect x="12" y="12" width="104" height="104" rx="22" fill="${badge.fill}"/>\n` +
    `  ${draw(ink, badge.fill)}\n` +
    `  </g>\n` +
    `</svg>\n`
  );
};

// what FFZ means by 1, 2 and 4: it draws a badge at 1.8rem and feeds the three
// urls to a css image-set as dpi descriptors
const SIZES = { 1: 18, 2: 36, 4: 72 };

// the website draws the icon from 16px to 46px and always from the vector, so
// this raster has exactly one consumer: the discord application emoji, uploaded
// by hand, which takes png and never svg
const ICON_PNG_SIZE = 128;

// rasterising at the target size beats rendering 128 and shrinking it, and these
// glyphs were drawn to survive 18px rather than to be reduced to it
const svgAt = (svg, size) =>
  svg.replace('width="128" height="128"', `width="${size}" height="${size}"`);

// a directory per badge, the way twitch, 7tv and ffz all lay assets out
const dirFor = (name) => join(OUT, name);

/**
 * Two drawings, and the names say which rather than how big. `icon` is the
 * badge's own face — a crown, a heart, a wrench — and the numbered files are the
 * moddex mark, which is a different picture and not a larger one.
 *
 * The densities need no noun because a density is already a name; the icon needs
 * one because it has no density. That asymmetry is what stops the two being
 * confused, and it is why this is not `full.svg` beside `4x.webp`.
 */
const iconPaths = (slug) => ({
  svg: join(dirFor(slug), 'icon.svg'),
  png: join(dirFor(slug), 'icon.png')
});

const markPaths = (slug) =>
  Object.entries(SIZES).map(([factor, size]) => ({
    path: join(dirFor(slug), `${factor}x.webp`),
    size
  }));

const check = process.argv.includes('--check');
mkdirSync(OUT, { recursive: true });

let drift = 0;
const report = [];
const expected = [];

for (const badge of BADGES) {
  // a design brings its own drawing, which is both its icon and its chat mark
  const drawn = badge.design ?? null;
  const ratio = drawn ? null : contrast(badge.fill, badge.ink);
  if (ratio !== null && ratio < 3) drift++;

  const glyph =
    drawn ??
    (badge.gold ? goldTile(glyphs[badge.glyph]('url(#gold)')) : svgFor(badge, badge.glyph));
  const chrome = Boolean(drawn || badge.twin || badge.moving);
  const mark = chrome
    ? null
    : badge.chat
      ? badge.chat()
      : badge.neon
        ? neon(badge)
        : svgFor(badge, 'mark');

  const icon = iconPaths(badge.slug);
  const marks = markPaths(badge.slug);

  if (check) {
    const same = existsSync(icon.svg) && readFileSync(icon.svg, 'utf8') === glyph;
    const wrong = same ? [] : ['icon.svg DRIFT'];

    if (!badge.variant && !existsSync(icon.png)) wrong.push('icon.png missing');

    // presence alone would pass three copies of one file, which is exactly the
    // mistake three densities exist to avoid
    for (const { path, size } of marks) {
      if (!existsSync(path)) {
        wrong.push(`${basename(path)} missing${chrome ? ', run: npm run badges:render' : ''}`);
        continue;
      }

      const meta = await sharp(path, { animated: true }).metadata();
      const height = meta.pageHeight ?? meta.height;

      if (meta.width !== size || height !== size) {
        wrong.push(`${basename(path)} is ${meta.width}x${height}, wants ${size}`);
      }
      const moves = Boolean(badge.twin || badge.moving);
      if (moves !== (meta.pages ?? 1) > 1) {
        wrong.push(`${basename(path)} ${moves ? 'does not move' : 'moves'}`);
      }
    }

    drift += wrong.length;

    report.push(
      `  ${badge.slug.padEnd(28)} ${drawn ? 'design ' : `${badge.fill}`}  ` +
        (ratio === null
          ? ''
          : `glyph ${badge.ink}  ${ratio.toFixed(2)}:1  ${ratio >= 3 ? 'ok ' : 'LOW'}  `) +
        `${wrong.length ? `${wrong.length} PROBLEM` : 'files ok'}` +
        (wrong.length ? `\n               ${wrong.join('\n               ')}` : '')
    );

    expected.push(
      ...[
        'icon.svg',
        ...(badge.variant ? [] : ['icon.png']),
        ...marks.map((one) => basename(one.path))
      ].map((file) => `${badge.slug}/${file}`)
    );
  } else {
    mkdirSync(dirFor(badge.slug), { recursive: true });

    writeFileSync(icon.svg, glyph);

    if (!badge.variant) {
      await sharp(Buffer.from(svgAt(glyph, ICON_PNG_SIZE)))
        .png({ compressionLevel: 9 })
        .toFile(icon.png);
    }

    if (!mark) continue;

    for (const { path, size } of marks) {
      await sharp(Buffer.from(svgAt(mark, size)))
        .webp({ quality: 92 })
        .toFile(path);
    }
  }
}

if (check) {
  // the set changed shape twice on 2026-08-26, so a tree that generated an older
  // one keeps serving files nothing references any more
  const stale = readdirSync(OUT, { recursive: true })
    .map((entry) => String(entry).replaceAll('\\', '/'))
    .filter((entry) => entry.includes('/') && !expected.includes(entry));

  drift += stale.length;

  console.log('badges --check');
  report.forEach((line) => console.log(line));

  if (stale.length) {
    console.log(`\n  STALE, nothing references these: ${stale.join(' ')}`);
  }

  console.log(drift ? `\n${drift} file(s) differ. Run: npm run badges` : '\nall ok');
  process.exit(drift ? 1 : 0);
} else {
  console.log(
    `wrote ${BADGES.length} badge directories to public/badges; chat marks of designs and twins: npm run badges:render`
  );
}
