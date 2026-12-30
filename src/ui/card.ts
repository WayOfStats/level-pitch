/** The shareable card: up to four careers in one picture, drawn on a canvas so that it can be copied or saved. */
import { FMT_KEYS, FMT_NAMES, matchesOf, type Fmt } from '../core/data.ts';
import type { Config } from '../core/config.ts';
import { career, type Career } from '../core/career.ts';
import { enough, verdict, type Metric } from '../core/compare.ts';
import { levelYears, type Levels } from '../core/levels.ts';
import { FAB, FOURS } from '../core/fours.ts';
import { D, find, levelsFor, once, slugOf, type Kind } from './store.ts';
import { better, parOf, ticks } from './charts.tsx';
import { code, digits, int, num, stat, surname } from './words.ts';
import { artOf, creditOf } from './art.ts';

export type Show = 'bat' | 'bowl' | 'both';
/** `part` numbers a picture that is one slide of a set. */
export interface Spec { ids: number[]; fmts: Fmt[]; show: Show; cfg: Config; dark: boolean; part?: [number, number] }
export const W = 1080, H = 1350;

/** `u` is the distance from par as a share of it, up being better. */
interface Figure { m: Metric; raw: number; lev: number; u: number; par: number; lead: boolean; ok: boolean }
interface Year { y: number; u: number; thin: boolean }
interface Cell { c: Career | null; pid: number; head: string; figs: Figure[]; vol: string; volUnit: string; count: string; note: string; years: Year[]; gap: string; level: number }
interface Row { kind: Kind; fmt: Fmt; label: string; cells: Cell[]; close: Record<Metric, boolean> }
export interface Model { rows: Row[]; levels: number[]; one: boolean; gone: string[] }

const HEAD: Record<Kind, Metric[]> = { bat: ['avg', 'sr'], bowl: ['avg', 'econ'] };
const TAG: Record<Kind, Record<Metric, string>> = { bat: { avg: 'average', sr: 'strike rate', econ: '' }, bowl: { avg: 'average', econ: 'economy', sr: 'strike rate' } };

const levelsOf = (cfg: Config, fmt: Fmt): Levels => { const c = { ...cfg, fmt, sameLength: false }, ys = levelYears(levelsFor(c)); if (!ys.includes(c.level)) c.level = ys.reduce((b, y) => (Math.abs(y - c.level) < Math.abs(b - c.level) ? y : b)); return levelsFor(c); };
const range = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}–${b}`);
/** Calendar years inside a career with no match in the format, in words. */
function blank(c: Career, fmt: Fmt): string {
  const on = new Set(matchesOf(D, c.pid, fmt).map((m) => D.mYear[m])), runs: [number, number][] = [];
  for (let y = c.span[0]; y <= c.span[1]; y++) if (!on.has(y)) { const z = runs.at(-1); if (z && z[1] === y - 1) z[1] = y; else runs.push([y, y]); }
  const many = runs.reduce((t, [a, b]) => t + b - a + 1, 0);
  return !runs.length ? '' : runs.length === 1 ? `none in ${range(runs[0])}` : `${many} years without`;
}

/** Everything the card says, worked out once and shared by the picture and its text version. */
export function model({ ids, fmts, show, cfg }: Spec): Model {
  return once(`card${JSON.stringify(cfg)}${ids}|${fmts}|${show}`, () => {
    const kinds: Kind[] = show === 'both' ? ['bat', 'bowl'] : [show], one = ids.length === 1, rows: Row[] = [], levels = new Set<number>(), gone: string[] = [];
    const make = (kind: Kind, fmt: Fmt): { cells: Cell[]; close: Record<Metric, boolean> } | null => {
      const L = levelsOf(cfg, fmt), cs = ids.map((p) => career(D, L, p, kind)), here = cs.filter((c) => c !== null);
      if (!here.length) { gone.push(`${FMT_NAMES[fmt]} ${kind === 'bat' ? 'batting' : 'bowling'}`); return null; }
      levels.add(L.cfg.level);
      const type = L.cfg.byType && kind === 'bowl' ? D.players[here[0].pid].type : 0, able = (m: Metric) => here.filter((c) => enough(c, m));
      const best = Object.fromEntries(HEAD[kind].map((m) => {
        const ok = able(m); if (ok.length < 2) return [m, -1];
        const top = ok.reduce((a, b) => ((kind === 'bat' ? stat(b, m, 'lev') > stat(a, m, 'lev') : stat(b, m, 'lev') < stat(a, m, 'lev')) ? b : a));
        return [m, ok.every((c) => { if (c === top) return true; const v = verdict(top, c, L, m); return v.ahead === 'a' && (v.call === 'lean' || v.call === 'clear'); }) ? top.pid : -1];
      }));
      const cells = cs.map((c, i): Cell => {
        const pid = ids[i], head = FMT_NAMES[fmt], level = L.cfg.level;
        if (!c) return { c, pid, head, figs: [], vol: '', volUnit: '', count: '', note: `no ${FMT_NAMES[fmt]}${kind === 'bat' ? ' batting' : ' bowling'}`, years: [], gap: '', level };
        const made = c.kind === 'bat' ? c.raw.runs : c.raw.wkts, thin = !enough(c, 'avg');
        const figs = thin ? [] : HEAD[kind].map((m): Figure => { const lev = stat(c, m, 'lev'), par = parOf(L, kind, m, level, type); return { m, raw: stat(c, m, 'raw'), lev, par, ok: enough(c, m) && Number.isFinite(lev), lead: best[m] === pid, u: better(kind, lev, par) }; });
        const parL = parOf(L, kind, 'avg', level, type);
        const years = c.kind === 'bat' ? c.years.map((y): Year => ({ y: y.year, thin: y.outs < 4, u: better(kind, y.lRuns / y.outs, parL) })) : c.years.map((y): Year => ({ y: y.year, thin: y.wkts < 5, u: better(kind, y.lRuns / y.lWkts, parL) }));
        const unit = kind === 'bat' ? 'run' : ids.length > 2 ? 'wkt' : 'wicket';
        return { c, pid, head, figs, vol: int(made), volUnit: `${unit}${made === 1 ? '' : 's'}`, count: `${int(c.raw.matches)} ${FMT_NAMES[fmt]}${c.raw.matches === 1 ? '' : 's'}`, note: thin ? 'too few for a fair average' : '', years, gap: blank(c, fmt), level };
      });
      return { cells, close: Object.fromEntries(HEAD[kind].map((m) => [m, able(m).length > 1 && best[m] < 0])) as Record<Metric, boolean> };
    };
    if (one) for (const k of kinds) {
      const cells = fmts.flatMap((f) => make(k, f)?.cells ?? []);
      if (cells.length) rows.push({ kind: k, fmt: fmts[0], label: k === 'bat' ? 'Batting' : 'Bowling', cells, close: { avg: false, sr: false, econ: false } });
    } else for (const f of fmts) for (const k of kinds) { const x = make(k, f); if (x) rows.push({ kind: k, fmt: f, label: `${FMT_NAMES[f]} ${k === 'bat' ? 'batting' : 'bowling'}`, ...x }); }
    return { rows, one, gone, levels: [...levels] };
  });
}
/** The first and last year a player took the field in the formats on the card. */
const spanOf = (m: Model, pid: number): string => { const s = m.rows.flatMap((r) => r.cells).flatMap((x) => (x.pid === pid && x.c ? [x.c.span] : [])); return s.length ? range([Math.min(...s.map((x) => x[0])), Math.max(...s.map((x) => x[1]))]) : ''; };
/** Career totals, one line for each format: "9,230 runs · 123 Tests". */
const totalsOf = (m: Model, pid: number): { head: string; made: [string, string][]; count: string }[] => {
  const out = new Map<string, { head: string; made: [string, string][]; count: string }>();
  for (const x of m.rows.flatMap((r) => r.cells)) if (x.pid === pid) { const z = out.get(x.head) ?? { head: x.head, made: [], count: '' }; if (x.vol) { z.made.push([x.vol, x.volUnit]); z.count = x.count; } out.set(x.head, z); }
  return [...out.values()];
};
/** One slide for each format, for those who post a set. */
export const slides = (s: Spec): Spec[] => { const f = s.fmts.filter((x) => model({ ...s, fmts: [x] }).rows.length); return f.length > 1 ? f.map((x, i) => ({ ...s, fmts: [x], part: [i + 1, f.length] })) : []; };

/** The name of a ready-made four, where the players on the card are one. */
export function presetName(ids: number[], show: Show): string {
  if (ids.length !== 4) return '';
  const is = (n: string[]) => n.every((x) => ids.includes(find(x)?.id));
  if (show !== 'bowl' && is(FAB)) return 'The Fab Four';
  const four = FOURS.find((f) => (show !== 'bowl' && is(f.bat)) || (show !== 'bat' && is(f.bowl)));
  return four ? `${is(four.bat) ? 'Batters' : 'Bowlers'} of the ${four.from}s` : '';
}
export const titleOf = (ids: number[], show: Show) => presetName(ids, show) || (ids.length === 1 ? D.players[ids[0]].name : ids.map(surname).join(' v '));
const list = (x: string[]) => (x.length < 2 ? x[0] ?? '' : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`);
export const subOf = (s: Spec, m: Model) => `${list(s.fmts.filter((f) => m.one || m.rows.some((r) => r.fmt === f)).map((f) => FMT_NAMES[f]))} ${s.show === 'both' ? 'batting and bowling' : s.show === 'bat' ? 'batting' : 'bowling'}${s.part ? `, ${s.part[0]} of ${s.part[1]}` : ''}`;
export const fileName = (s: Spec) => `level-pitch-${s.ids.map((i) => slugOf(i).replace(/-\d{4}$/, '')).join('-v-')}-${s.fmts.map((f) => FMT_KEYS[f]).join('-')}-${s.show}${s.part ? `-${s.part.join('-of-')}` : ''}.png`;

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const blend = (a: RGB, b: RGB, t: number): RGB => a.map((x, i) => Math.round(x + (b[i] - x) * t)) as RGB;
const css = (c: RGB, a = 1) => `rgba(${c.join()},${a})`;
interface Look { bg: [string, string, string]; ink: RGB; dim: RGB; panel: string; edge: string; par: string; players: RGB[]; glow: number; dark: boolean }
const NIGHT: Look = { dark: true, bg: ['#120d22', '#231a3d', '#0f0b1b'], ink: hex('#f6f2ec'), dim: hex('#bdb6cf'), panel: 'rgba(255,255,255,.045)', edge: 'rgba(255,255,255,.11)', par: 'rgba(240,233,255,.55)', players: ['#67e8f9', '#ffb26b', '#ff86bd', '#a5ec9d'].map(hex), glow: 0.34 };
const DAY: Look = { dark: false, bg: ['#fbf6ee', '#f1e9dc', '#f7f1e7'], ink: hex('#2a2335'), dim: hex('#5b5367'), panel: 'rgba(255,255,255,.72)', edge: 'rgba(42,35,53,.12)', par: 'rgba(75,63,102,.6)', players: ['#0b6b80', '#a8420c', '#a3206a', '#2c6a2b'].map(hex), glow: 0.17 };
export const lookOf = (dark: boolean) => (dark ? NIGHT : DAY);
export const playerColour = (dark: boolean, i: number) => css(lookOf(dark).players[i]);

const BIG = '"Space Grotesk"', MONO = '"IBM Plex Mono"', SERIF = 'Newsreader', SANS = '"Hanken Grotesk"';
let fonts: Promise<unknown> | null = null;
const ready = () => (fonts ??= Promise.all([`500 40px ${BIG}`, `600 40px ${BIG}`, `400 18px ${MONO}`, `italic 400 28px ${SERIF}`, `400 20px ${SANS}`, `600 20px ${SANS}`].map((f) => document.fonts.load(f))).catch(() => 0));

const picture = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
/** The drawings hold five flat tones. Each is enlarged on its own, so the edges stay clean at any size, then painted in the player's colour. */
interface Bust { art: HTMLCanvasElement; top: number; foot: number; wide: number; mid: number }
async function bust(pid: number, look: Look, c: RGB, T: number): Promise<Bust | null> {
  const src = artOf(pid), img = src ? await picture(src) : null;
  if (!img) return null;
  const n = img.width, a = document.createElement('canvas'); a.width = a.height = n;
  const g = a.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, n, n).data, tone = (i: number) => (px[i * 4 + 3] < 128 ? 0 : px[i * 4] < 50 ? 1 : px[i * 4] < 140 ? 2 : px[i * 4] < 200 ? 3 : 4);
  const paint: RGB[] = look.dark ? [[0, 0, 0], hex('#150f22'), blend(c, hex('#1d1533'), 0.66), blend(c, hex('#1d1533'), 0.24), blend(c, [255, 255, 255], 0.66)] : [[0, 0, 0], hex('#2a2335'), blend(c, hex('#2a2335'), 0.12), blend(c, [255, 255, 255], 0.48), blend(c, [255, 255, 255], 0.86)];
  const mass = new Float32Array(T * T * 5), big = document.createElement('canvas'); big.width = big.height = T;
  const b = big.getContext('2d', { willReadFrequently: true })!; b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
  const mask = g.createImageData(n, n);
  for (let t = 0; t < 5; t++) {
    for (let i = 0; i < n * n; i++) mask.data[i * 4 + 3] = tone(i) === t ? 255 : 0;
    g.clearRect(0, 0, n, n); g.putImageData(mask, 0, 0); b.clearRect(0, 0, T, T); b.drawImage(a, 0, 0, T, T);
    const q = b.getImageData(0, 0, T, T).data;
    for (let i = 0; i < T * T; i++) mass[i * 5 + t] = (q[i * 4 + 3] / 255) ** 4;
  }
  const out = b.createImageData(T, T);
  for (let i = 0; i < T * T; i++) {
    let s = 0, r = 0, gg = 0, bb = 0; for (let t = 0; t < 5; t++) s += mass[i * 5 + t];
    let on = 0; for (let t = 1; t < 5; t++) { const w = mass[i * 5 + t]; on += w; r += w * paint[t][0]; gg += w * paint[t][1]; bb += w * paint[t][2]; }
    if (on) { out.data[i * 4] = r / on; out.data[i * 4 + 1] = gg / on; out.data[i * 4 + 2] = bb / on; out.data[i * 4 + 3] = (255 * on) / s; }
  }
  b.putImageData(out, 0, 0);
  // where the figure sits inside its square, as shares of it, so that every head can stand on the same ground at the same size
  let y0 = n, y9 = 0, x0 = n, x9 = 0, sx = 0, sn = 0;
  for (let i = 0; i < n * n; i++) if (tone(i)) { const y = (i / n) | 0, x = i % n; if (y < y0) y0 = y; if (y > y9) y9 = y; if (x < x0) x0 = x; if (x > x9) x9 = x; }
  for (let y = y0; y < y0 + (y9 - y0) * 0.5; y++) for (let x = 0; x < n; x++) if (tone(y * n + x)) { sx += x; sn++; }
  return { art: big, top: y0 / n, foot: (y9 + 1) / n, wide: (x9 - x0 + 1) / n, mid: sn ? sx / sn / n : 0.5 };
}
const kept = new Map<string, Promise<Bust | null>>();
const bustOf = (pid: number, dark: boolean, i: number, T: number) => { const k = `${pid}|${dark}|${i}|${T}`; if (!kept.has(k)) { if (kept.size > 24) kept.delete(kept.keys().next().value!); kept.set(k, bust(pid, lookOf(dark), lookOf(dark).players[i], T)); } return kept.get(k)!; };

/** Draws the card. `scale` is 1 on screen and 2 for the saved picture. */
export async function paint(canvas: HTMLCanvasElement, spec: Spec, scale: number, stillWanted: () => boolean = () => true): Promise<boolean> {
  const look = lookOf(spec.dark), m = model(spec), N = spec.ids.length, T = 640;
  const [faces] = await Promise.all([Promise.all(spec.ids.map((p, i) => bustOf(p, spec.dark, i, T))), ready()]);
  if (!stillWanted()) return false;
  canvas.width = W * scale; canvas.height = H * scale;
  const g = canvas.getContext('2d')!; g.setTransform(scale, 0, 0, scale, 0, 0); g.textBaseline = 'alphabetic';
  const text = (s: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = 'left', max = Infinity, space = '0px') => {
    const [, w, size, f] = /^(.*?)(\d+(?:\.\d+)?)px (.*)$/.exec(font)!; let z = Number(size); g.letterSpacing = space; g.textAlign = align; g.fillStyle = fill;
    g.font = `${w}${z}px ${f}, sans-serif`; while (z > 11 && g.measureText(s).width > max) { z -= 0.5; g.font = `${w}${z}px ${f}, sans-serif`; }
    g.fillText(s, x, y); const width = g.measureText(s).width; g.letterSpacing = '0px'; return width;
  };
  const round = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const halo = (x: number, y: number, r: number, c: RGB, a: number) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, css(c, a)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const star = (x: number, y: number, r: number, fill: string) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, q = i % 2 ? r * 0.34 : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } g.closePath(); g.fillStyle = fill; g.fill(); };
  const ink = css(look.ink), dim = css(look.dim), M = 44, inner = W - 2 * M, C = (i: number) => look.players[i];
  const at4 = m.levels.join(' / '), R = m.rows.length, single = N === 1, tall = R === 1;

  // ground
  const sky = g.createLinearGradient(0, 0, W * 0.25, H); sky.addColorStop(0, look.bg[0]); sky.addColorStop(0.45, look.bg[1]); sky.addColorStop(1, look.bg[2]); g.fillStyle = sky; g.fillRect(0, 0, W, H);

  // how the height is shared out
  const portrait = single ? 380 : R <= 1 ? [0, 0, 312, 300, 262][N] : R === 2 ? [0, 0, 320, 292, 244][N] : R === 3 ? [0, 0, 268, 248, 218][N] : R === 4 ? 196 : 150;
  const top = 166, foot = 134, sums = spec.ids.map((p) => totalsOf(m, p)), deep = Math.max(...sums.map((x) => x.length)), sz = single ? 24 : R > 4 ? 16 : tall ? 20 : 18, sg = sz * 1.3, names = single ? 0 : (R > 4 ? 82 : 97) + deep * sg, col = inner / N, y1 = top + portrait, mid = (i: number) => (single ? M + 210 : M + col * (i + 0.5));
  for (let i = 0; i < N; i++) halo(mid(i), top + portrait * 0.52, Math.max(portrait * 1.15, col * 0.9), C(i), look.glow);

  // header
  text('LEVEL PITCH', M, 62, `500 20px ${BIG}`, ink, 'left', 400, '5px');
  { const s = `ERA-ADJUSTED TO ${at4}`; g.font = `500 17px ${MONO}`; g.letterSpacing = '1.5px'; const w = g.measureText(s).width + 34; g.letterSpacing = '0px'; round(W - M - w, 37, w, 38, 19); g.strokeStyle = look.edge; g.lineWidth = 1.5; g.fillStyle = look.panel; g.fill(); g.stroke(); text(s, W - M - w / 2 + 1, 62, `500 17px ${MONO}`, ink, 'center', 560, '1.5px'); }
  text(single ? 'One career, era by era' : titleOf(spec.ids, spec.show), M - 2, 124, `500 ${single ? 44 : 54}px ${BIG}`, ink, 'left', inner);
  text(subOf(spec, m), M, 156, `italic 400 25px ${SERIF}`, dim, 'left', inner);

  const totals = (i: number, x: number, y: number, max: number, align: 'left' | 'center') => sums[i].forEach((t, k) => {
    const A = `600 ${sz}px ${SANS}`, B = `400 ${sz}px ${SANS}`, bits: [string, string, string][] = t.count ? [...t.made.flatMap(([n, u]): [string, string, string][] => [[`${n} `, A, css(C(i))], [u, B, dim], ['  ·  ', B, dim]]), [t.count, B, dim]] : [[`no ${t.head}s`, B, dim]];
    g.letterSpacing = '0px'; const wd = bits.map(([s, f]) => { g.font = `${f}, sans-serif`; return g.measureText(s).width; }), all = wd.reduce((p, q) => p + q, 0), f = Math.min(1, max / all); let at = align === 'left' ? x : x - (all * f) / 2;
    bits.forEach(([s, ft, fill], j) => { text(s, at, y + k * sg, ft.replace(/[\d.]+px/, `${sz * f}px`), fill); at += wd[j] * f; });
  });

  // portraits: each ray behind a head is one innings
  const lead = m.rows[0]?.cells ?? [];
  for (let i = 0; i < N; i++) {
    const c = C(i), cx = mid(i), size = Math.min(portrait, col * 1.16 + (N > 2 ? 14 : 60)), cy = y1 - size * 0.5, r0 = size * 0.34, r1 = Math.min(size * 0.54, col * 0.56);
    const src = single ? (lead.find((x) => x.c)?.c ?? null) : m.rows.map((r) => r.cells[i].c).filter((x) => x !== null).sort((a, b) => b.inns.length - a.inns.length)[0] ?? null;
    if (src) {
      const n = src.inns.length, full = src.kind === 'bat' ? (spec.fmts.includes(0) ? 200 : 130) : 7;
      g.save(); g.beginPath(); g.rect(cx - col, y1 - portrait * 1.2, col * 2, portrait * 1.2 - 2); g.clip(); g.lineCap = 'round';
      for (const lit of [false, true]) {
        g.beginPath(); g.lineWidth = Math.max(1, Math.min(3, ((2 * Math.PI * r0) / n) * 0.55)) * (lit ? 1.35 : 1); g.strokeStyle = css(c, lit ? 0.95 : 0.42);
        src.inns.forEach((z, k) => { const v = src.kind === 'bat' ? z.runs : (z as { wkts: number }).wkts, hot = src.kind === 'bat' ? v >= 100 : v >= 5; if (hot !== lit || v <= 0) return; const a = (k / n) * 2 * Math.PI - Math.PI / 2, r = r0 + (r1 - r0) * Math.min(1, 0.08 + v / full); g.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)); g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); });
        g.stroke();
      }
      g.restore();
    }
    // a quiet disc keeps the rays away from the face
    { const q = g.createRadialGradient(cx, cy, r0 * 0.2, cx, cy, r0); q.addColorStop(0, css(blend(hex(look.bg[1]), c, 0.3))); q.addColorStop(1, css(blend(hex(look.bg[1]), c, 0.12))); g.beginPath(); g.arc(cx, cy, r0, 0, 7); g.fillStyle = q; g.fill(); g.strokeStyle = css(c, 0.55); g.lineWidth = 1.5; g.stroke(); }
    const f = faces[i];
    if (f) {
      g.save(); if (look.dark) { g.shadowColor = css(c, 0.55); g.shadowBlur = 26 * scale; }
      const z = Math.max(0.8 * size, Math.min(1.3 * size, (size * 0.95) / (f.foot - f.top), (Math.min(col, single ? 400 : 330) * 1.04) / f.wide)), left = (cx - z * f.mid) * 0.7 + (cx - z / 2) * 0.3;
      g.beginPath(); g.rect(cx - size, cy - size, size * 2, y1 - cy + size); g.clip(); g.drawImage(f.art, left, y1 - z * f.foot + 1, z, z); g.restore();
    } else {
      const p = D.players[spec.ids[i]].name.split(' ');
      text(`${p[0][0]}${p.length > 1 ? surname(spec.ids[i]).replace(/^(de|van|von) /i, '')[0] : ''}`, cx, cy + r0 * 0.32, `600 ${Math.round(r0 * 0.92)}px ${BIG}`, css(c), 'center');
    }
    // the ground they stand on
    const q = g.createLinearGradient(cx - col * 0.5, 0, cx + col * 0.5, 0); q.addColorStop(0, css(c, 0)); q.addColorStop(0.5, css(c, 0.95)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(cx - Math.min(size, col) * 0.5, y1 - 1.5, Math.min(size, col), 3);
    const pl = D.players[spec.ids[i]], yrs = spanOf(m, pl.id), s = pl.name.endsWith(' Khan') ? pl.name : surname(pl.id), first = s === pl.name ? '' : pl.name.replace(s, '').trim();
    if (single) {
      const x = M + 448, w = W - M - x;
      text(first || ' ', x, top + 92, `400 34px ${SANS}`, dim, 'left', w); text(s, x - 3, top + 174, `600 88px ${BIG}`, css(c), 'left', w); text(`${D.teams[pl.team]}  ${yrs}`, x, top + 222, `400 24px ${MONO}`, ink, 'left', w);
      totals(i, x, top + 264, w, 'left');
      text('Each ray behind the head is one innings.', x, top + 374, `400 18px ${SANS}`, dim, 'left', w);
    } else {
      const k = R > 4 ? 0.88 : 1;
      text(first || ' ', cx, y1 + 26 * k, `400 ${19 * k}px ${SANS}`, dim, 'center', col - 14); text(s, cx, y1 + 59 * k, `600 ${36 * k}px ${BIG}`, css(c), 'center', col - 14); text(`${code(D.teams[pl.team])} ${yrs}`, cx, y1 + 82 * k, `400 ${17 * k}px ${MONO}`, ink, 'center', col - 14); totals(i, cx, y1 + 82 * k + sg + (tall ? 4 : R > 4 ? 1 : 4), col - 16, 'center');
    }
  }

  // the key, in one line above the figures
  const some = m.rows.some((r) => r.cells.some((c) => c.figs.some((f) => f.lead))), keyY = y1 + names + (single ? 28 : 22);
  {
    const F = `400 18px ${SANS}`, B = `600 18px ${SANS}`, sep = 22, parts: [string, string][][] = [[['Large ', B], [`${at4}-adjusted`, F]], [['(Brackets) ', B], ['actual career', F]]], wide = (p: [string, string][]) => p.reduce((t, [s, f]) => { g.font = `${f}, sans-serif`; return t + g.measureText(s).width; }, 0);
    if (some) parts.push([['\u2726', F], ['ahead of the rest by more than luck', F]]);
    const ws = parts.map((p) => wide(p) + (p[0][0] === '\u2726' ? 8 : 0)); let x = W / 2 - (ws.reduce((a, b) => a + b, 0) + sep * (parts.length - 1)) / 2;
    parts.forEach((p, i) => {
      if (i) { g.beginPath(); g.arc(x - sep / 2, keyY - 6, 2, 0, 7); g.fillStyle = dim; g.fill(); }
      for (const [s, f] of p) { if (s === '\u2726') { star(x + 9, keyY - 6, 10, ink); x += 26; } else x += text(s, x, keyY, f, f === B ? ink : dim); }
      x += sep;
    });
  }

  // the figures: one chart for each statistic, everyone side by side, every bar from zero, par as a line through them
  const box = keyY + 14, room = H - foot - box, gap = R > 4 ? 7 : 10, sky2 = tall ? (single ? 200 : 226) : 0, h = Math.min(single ? 430 : 480, (room - sky2 - gap * (tall ? 1 : R - 1)) / Math.max(1, R)), spare = Math.max(0, room - sky2 - h * R - gap * (tall ? 1 : R - 1));
  let y = box;
  const small = h < 150, one = h < 260, short = h < 200 && !single, axis = small ? 64 : one ? 74 : 80;
  const dash = (a: number, b: number, py: number) => {
    // a dark edge under the dashes keeps the line readable where it crosses a bar
    g.setLineDash([]); g.strokeStyle = look.dark ? 'rgba(18,13,34,.62)' : 'rgba(255,255,255,.7)'; g.lineWidth = small ? 3.5 : 5; g.beginPath(); g.moveTo(a, py); g.lineTo(b, py); g.stroke();
    g.setLineDash([8, 5]); g.strokeStyle = ink; g.lineWidth = small ? 1.6 : 2.2; g.beginPath(); g.moveTo(a, py); g.lineTo(b, py); g.stroke(); g.setLineDash([]);
  };
  const wrapped = (s: string, x: number, yy: number, z: number, max: number) => {
    g.font = `italic 400 ${z}px ${SERIF}, sans-serif`; g.letterSpacing = '0px'; const lines = ['']; for (const w of s.split(' ')) { const t = lines.at(-1) ? `${lines.at(-1)} ${w}` : w; if (g.measureText(t).width <= max) lines[lines.length - 1] = t; else lines.push(w); }
    lines.forEach((t, k) => text(t, x, yy - (lines.length - 1 - k) * z * 1.05, `italic 400 ${z}px ${SERIF}`, dim, 'center', max));
  };
  for (const row of m.rows) {
    round(M, y, inner, h, small ? 16 : 24); g.fillStyle = look.panel; g.fill(); g.strokeStyle = look.edge; g.lineWidth = 1; g.stroke();
    const cells = row.cells, low = row.kind === 'bowl', half = inner / 2, z = small ? 14 : one ? 16 : 19, total = small ? 3 : short ? 5 : one ? 6 : 12, hd = small ? 21 : short ? 27 : one ? 30 : 42;
    HEAD[row.kind].forEach((k, j) => {
      const x0 = M + half * j, a = x0 + axis, b = x0 + half - (small ? 10 : 14), w = (b - a) / cells.length, dg = digits(row.kind, k), figs = cells.map((c) => c.figs.find((f) => f.m === k)), ok = figs.filter((f) => f?.ok) as Figure[], bar = Math.min(w * 0.84, small ? 90 : 132);
      if (j) { g.fillStyle = look.edge; g.fillRect(x0, y + 14, 1, h - 28); }
      // which statistic, and what there is to say about it
      const hz = small ? 13.5 : one ? 16 : 18, hy = y + hd - (small ? 5 : one ? 7 : 10), label = `${single ? '' : `${FMT_NAMES[row.fmt]} `}${single || spec.show === 'both' ? (low ? 'bowling ' : 'batting ') : ''}${TAG[row.kind][k]}`;
      const tw = text(label.toUpperCase(), x0 + 18, hy, `500 ${hz}px ${MONO}`, ink, 'left', half - 36, small ? '1px' : '1.5px'), say = [low ? 'shorter = better' : '', row.close[k] ? 'too close to separate statistically' : ''].filter(Boolean), sz = small ? 15 : one ? 18 : 20;
      const roomy = !one && !small && say.length > 1;
      if (roomy) text('Shorter = better. Too close to separate statistically', x0 + 18, hy + 27, `italic 400 ${sz}px ${SERIF}`, dim, 'left', half - 36);
      else if (say.length) { const t = say.join(', '); text(t[0].toUpperCase() + t.slice(1), b, hy, `italic 400 ${sz}px ${SERIF}`, dim, 'right', half - tw - 50); }
      // zero at the foot, the tallest bar or the par line at the top
      const nameH = z + (small ? 2 : 5), base = y + h - total - nameH * (single ? 3 : short ? 1 : 2) - (small ? 1 : 5), crown = ok.some((f) => f.lead) ? (small ? 13 : short ? 18 : 26) : small ? 4 : 10, z0 = y + hd + (roomy ? 36 : 0) + crown, Z = base - z0, max = Math.max(...ok.flatMap((f) => [f.lev, f.par]), 1e-6), at = (v: number) => base - (v / max) * Z;
      const par = ok[0]?.par, py = par ? at(par) : z0;
      if (ok.length) {
        for (const t of Z > 150 ? ticks(0, max, 4) : [0]) {
          const ty = at(t); if (t && Math.abs(ty - py) < 9) continue; g.fillStyle = t ? look.edge : look.par; g.fillRect(a - 4, ty - (t ? 0.5 : 0), b - a + 4, t ? 1 : 1.6);
          if (single || !t || Math.abs(ty - py) > 34) text(num(t, k === 'econ' && t % 1 ? 1 : 0), a - 11, ty + z * 0.32 - (t ? 0 : 2), `400 ${z - 1}px ${SANS}`, dim, 'right', axis - 14);
        }
      }
      cells.forEach((cell, i) => {
        const f = figs[i], c = C(single ? 0 : i), x = a + w * (i + 0.5);
        const who = single ? cell.head : surname(cell.pid), under = f?.ok ? `(${num(f.raw, dg)})` : '';
        if (short) {
          // little height: the name and the actual figure share a line
          let q = z; const A = () => `600 ${q}px ${SANS}`, B = () => `400 ${q}px ${SANS}`, len = (s: string, ft: string) => { g.font = `${ft}, sans-serif`; return g.measureText(s).width; }; g.letterSpacing = '0px';
          while (q > 10 && len(who, A()) + (under ? 5 + len(under, B()) : 0) > w - 4) q -= 0.5;
          const l1 = len(who, A()), l2 = under ? 5 + len(under, B()) : 0, x1 = x - (l1 + l2) / 2; text(who, x1, base + nameH - 1, A(), css(c)); if (under) text(under, x1 + l1 + 5, base + nameH - 1, B(), ink);
        } else { text(who, x, base + nameH - 1, `600 ${z}px ${SANS}`, single ? ink : css(c), 'center', w - 5); if (under) text(under, x, base + nameH * 2 - 1, `400 ${z}px ${SANS}`, ink, 'center', w - 5); }
        if (!f || !f.ok) { wrapped(f ? 'not recorded' : short ? (cell.vol ? 'too few' : 'none') : cell.note || 'no figure', x, base - 10, small ? 14 : one ? 16 : 19, w - 8); return; }
        const t = at(f.lev), len = Math.max(2, base - t), q = g.createLinearGradient(0, base, 0, t); q.addColorStop(0, css(c, 0.8)); q.addColorStop(1, css(c, 1));
        g.save(); if (look.dark) { g.shadowColor = css(c, 0.5); g.shadowBlur = 14 * scale; } g.fillStyle = q; const r = Math.min(10, bar / 8, len / 2); g.beginPath(); g.roundRect(x - bar / 2, t, bar, len, [r, r, 0, 0]); g.fill(); g.restore();
        if (single) text(`par ${num(f.par, dg)}`, x, base + nameH * 3 - 1, `400 ${z}px ${SANS}`, dim, 'center', w - 5);
      });
      // par, through every bar
      if (single) cells.forEach((_, i) => { const f = figs[i]; if (f?.ok) dash(a + w * i + 4, a + w * (i + 1) - 4, at(f.par)); });
      else if (ok.length) {
        dash(a - 4, b, py); const pz = small ? 13 : one ? 15 : 17, ly = Math.max(py, hy + pz + (small ? 1 : 4));
        text(`${cells[0].level} par`, a - 10, ly - (small ? 2 : 4), `400 ${pz - 1}px ${SANS}`, dim, 'right', axis - 12); text(num(par, dg), a - 10, ly + pz - (small ? 1 : 0), `600 ${pz + 1}px ${SANS}`, ink, 'right', axis - 12);
      }
      // the figures stand at the foot of the bars, in one row and one size, clear of the par line
      const lowest = Math.min(...ok.map((f) => { const q = base - at(f.lev); return Math.min(base - at(f.par) - 4, q < (small ? 18 : short ? 24 : one ? 34 : 50) ? Infinity : q); })), pad = short ? 5 : one ? 9 : 12, cap = Math.max(14, Math.min(small ? 27 : one ? 38 : 58, (lowest - pad - 5) / 0.72)); g.letterSpacing = '0px'; g.font = `600 100px ${BIG}, sans-serif`;
      const nz = Math.min(cap, ...ok.map((f) => ((bar - 10) / g.measureText(num(f.lev, dg)).width) * 100));
      cells.forEach((_, i) => {
        const f = figs[i]; if (!f?.ok) return; const c = C(single ? 0 : i), x = a + w * (i + 0.5), t = at(f.lev), fits = base - t >= nz * 0.72 + pad + 4;
        const clash = Math.abs(t - 6 - nz * 0.36 - at(f.par)) < nz * 0.36 + 7, ny = fits ? base - pad : clash ? at(f.par) - 7 : t - 6;
        text(num(f.lev, dg), x, ny, `600 ${nz}px ${BIG}`, fits ? (look.dark ? '#150f22' : '#ffffff') : css(c), 'center');
        if (f.lead) { const sr = small ? 6 : short ? 8 : 11, sy = (fits ? t : ny - nz * 0.72) - sr - 3, p = at(f.par); star(x, Math.abs(sy - p) < sr + 4 ? p - sr - 4 : sy, sr, ink); }
      });
    });
    y += h + gap;
  }

  // with one row there is space for the shape of each career, on the same terms: from zero, with par through it
  if (tall && m.rows[0]) {
    const row = m.rows[0], low = row.kind === 'bowl', h2 = sky2 + Math.min(spare, 40), cw = (inner - axis - 14) / row.cells.length, size = (q: Year) => (low ? 1 - q.u : 1 + q.u), solid = row.cells.flatMap((c) => c.years.filter((q) => !q.thin).map(size)), hi = Math.min(3.2, Math.max(1.15, ...solid)), t0 = y + 44, b = y + h2 - 50, at = (v: number) => b - (Math.min(hi, v) / hi) * (b - t0), par = row.cells.find((c) => c.figs.length)?.figs[0]?.par;
    round(M, y, inner, h2, 24); g.fillStyle = look.panel; g.fill(); g.strokeStyle = look.edge; g.lineWidth = 1; g.stroke();
    const tw = text(`${low ? 'BOWLING' : 'BATTING'} AVERAGE BY YEAR`, M + 18, y + 28, `500 17px ${MONO}`, ink, 'left', 340, '1.5px'), dots = row.cells.some((c) => c.years.some((q) => q.thin)), over = solid.some((v) => v > hi);
    text(`Adjusted to ${at4}. Bright: better than par${dots ? `. Dot: too few ${low ? 'wickets' : 'dismissals'}` : ''}${over ? '. Cut: off the scale' : ''}`, M + inner - 18, y + 28, `italic 400 20px ${SERIF}`, dim, 'right', inner - tw - 60);
    const longest = Math.max(...row.cells.map((c) => (c.c ? c.c.span[1] - c.c.span[0] + 1 : 1))), bw = Math.min(20, (cw - 22) / longest), L0 = M + axis;
    g.fillStyle = look.par; g.fillRect(L0 - 4, b, inner - axis - 10, 1.6); text('0', L0 - 11, b + 5, `400 16px ${SANS}`, dim, 'right');
    row.cells.forEach((c, i) => {
      if (!c.c) return; const [y0, yn] = c.c.span, cx = L0 + cw * (i + 0.5), from = cx - (bw * (yn - y0 + 1)) / 2, tone = C(single ? 0 : i);
      for (const q of c.years) { const x = from + (q.y - y0) * bw + bw / 2; if (q.thin) { g.beginPath(); g.arc(x, b - 6, Math.min(3, bw * 0.3), 0, 7); g.fillStyle = css(tone, 0.8); g.fill(); continue; } const t = at(size(q)); g.fillStyle = css(tone, q.u >= 0 ? 1 : 0.42); g.beginPath(); g.roundRect(x - bw * 0.39, t, bw * 0.78, Math.max(2, b - t), [2, 2, 0, 0]); g.fill(); if (size(q) > hi) { g.beginPath(); g.moveTo(x - bw * 0.5, t + 12); g.lineTo(x + bw * 0.5, t + 7); g.strokeStyle = look.bg[1]; g.lineWidth = 3; g.stroke(); } }
      const peak = c.years.filter((q) => !q.thin).reduce<Year | null>((p, q) => (!p || q.u > p.u ? q : p), null);
      if (peak) { const s = `best ${peak.y}`, F = `600 16px ${SANS}`; g.font = `${F}, sans-serif`; const px = from + (peak.y - y0 + 0.5) * bw, wide = g.measureText(s).width / 2, x = Math.max(cx - cw / 2 + wide + 4, Math.min(cx + cw / 2 - wide - 4, px)); g.beginPath(); g.moveTo(px, b + 4); g.lineTo(px - 5, b + 11); g.lineTo(px + 5, b + 11); g.fillStyle = ink; g.fill(); text(s, x, b + 25, F, ink, 'center'); }
      text(`${single ? `${c.head} ` : ''}${range(c.c.span)}${c.gap ? ` · ${c.gap}` : ''}`, cx, y + h2 - 8, `400 16px ${SANS}`, dim, 'center', cw - 10);
    });
    dash(L0 - 4, M + inner - 14, at(1));
    text(single || !par ? 'par' : `${row.cells[0].level} par`, L0 - 10, at(1) - 4, `400 16px ${SANS}`, dim, 'right', axis - 12); if (!single && par) text(num(par, 1), L0 - 10, at(1) + 17, `600 18px ${SANS}`, ink, 'right', axis - 12);
  }

  // small print
  const f0 = H - foot + 34;
  text(`Every bar starts at zero. Each statistic has its own scale. The dashed line is ${at4} par.`, M, f0, `400 20px ${SANS}`, ink, 'left', inner);
  const w1 = text('Standing among contemporaries, not who would win.', M, f0 + 28, `400 20px ${SANS}`, ink, 'left', inner);
  text('LEVEL PITCH · Full methodology via link in post', W - M, f0 + 28, `600 18px ${SANS}`, ink, 'right', inner - w1 - 24);
  const cr = spec.ids.filter((_, i) => faces[i]).map((p) => { const q = creditOf(p)!; return `${surname(p)}: ${q.by.length > 34 ? `${q.by.slice(0, 32)}…` : q.by}, ${q.lic}`; });
  const note = `Data: Cricsheet and public scorecards.${cr.length ? ` Drawn from photos on Wikimedia Commons. ${cr.join('; ')}.` : ''}`.split(' ');
  for (let px = 14; px >= 10; px -= 0.5) {
    g.font = `400 ${px}px ${SANS}`; g.letterSpacing = '0px';
    const lines = ['']; for (const w of note) { const t = lines.at(-1) ? `${lines.at(-1)} ${w}` : w; if (g.measureText(t).width <= inner) lines[lines.length - 1] = t; else lines.push(w); }
    if (lines.length > 2 && px > 10) continue;
    lines.slice(0, 2).forEach((t, k) => text(t, M, f0 + 55 + 18 * k, `400 ${px}px ${SANS}`, dim)); break;
  }
  return true;
}
