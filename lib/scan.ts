// QR estimator (/scan). One place for every number and rule on that page.
// The same functions run in the browser (live package lights) and on the server (the emailed estimate),
// so the customer, the email and the owner alert always show the same lines.
// Everything here is an estimate. The final price is set at the free in-home measure.
import { LVP_TIERS, type LvpTierKey } from '@/lib/site';
import { DURALAST_COLLECTIONS } from '@/data/duralast';

// ---- Owner-set numbers for /scan (2026-12-03). Change them here only.
export const SCAN = {
  // Entry (Panzu) on a second floor. Daniel may flip this; the ENTRY_ALLOWED_UPSTAIRS env var overrides it.
  ENTRY_ALLOWED_UPSTAIRS: true,
  // Plank upgrades, per square foot, added to the package price.
  // X = Panzu to Azul Tortuga on the Entry package. PENDING owner decision (0.50 vs 0.20).
  ENTRY_TO_AZUL: 0.5,
  AZUL_TO_EVO_MAX: 1.5,
  AZUL_TO_EVO_XL: 1.65,
  baseboard: { perLf: 5.0, lfPerSf: 0.4 }, // only a line on Entry; Standard and Premium include new baseboard
  stairs: { perStep: 125 },
  tileRemoval: { perSf: 3.0 },
  // Material tax: 7% on the flooring material only (not labor). The per-square-foot material basis is
  // private, so it is NOT kept in this file. The server reads it from SCAN_MATERIAL_COST_PER_SF.
  materialTax: { rate: 0.07 },
  maxSteps: 30,
  minSf: 50,
  maxSf: 10000,
} as const;

export type ScanTierKey = LvpTierKey;
export type ScanMode = ScanTierKey | 'custom';
export type ScanMaterial = 'panzu' | 'azul-tortuga' | 'v-evo-max' | 'v-evo-xl'; // Duralast collection slugs
export type ScanSize = 'few' | 'half' | 'whole' | 'larger' | 'exact';
export type ScanFloor = 'first' | 'second' | 'both';
export type ScanCurrent = 'carpet' | 'laminate' | 'tile' | 'bare-slab' | 'bare-subfloor';
export type ScanTile = 'keep' | 'remove';
export const UNDECIDED = 'undecided'; // "not sure yet, bring samples"

export type ScanAnswers = {
  mode: ScanMode | '';
  place: string;
  size: ScanSize | '';
  sqft: string; // only when size === 'exact'
  floor: ScanFloor | '';
  current: ScanCurrent | '';
  tile: ScanTile | '';
  material: ScanMaterial | '';
  color: string; // color slug within the material's collection, or UNDECIDED
  baseboard: 'yes' | 'no' | '';
  stairs: 'none' | 'yes' | '';
  steps: number;
};

export const EMPTY_ANSWERS: ScanAnswers = { mode: '', place: '', size: '', sqft: '', floor: '', current: '', tile: '', material: '', color: '', baseboard: '', stairs: '', steps: 0 };

const MATERIALS: ScanMaterial[] = ['panzu', 'azul-tortuga', 'v-evo-max', 'v-evo-xl'];
const TIERS: ScanTierKey[] = ['entry', 'standard', 'premium'];
// Choosing a start: a package pre-fills its own contents; build-your-own starts blank. Answers about the home are kept.
export function startWith(a: ScanAnswers, mode: ScanMode): ScanAnswers {
  if (mode === 'custom') return { ...a, mode, material: '', color: '', baseboard: '', stairs: '', steps: 0 };
  return { ...a, mode, material: DEFAULT_MATERIAL[mode], color: '', baseboard: 'no', stairs: 'none', steps: 0 };
}
export const DEFAULT_MATERIAL: Record<ScanTierKey, ScanMaterial> = { entry: 'panzu', standard: 'azul-tortuga', premium: 'v-evo-max' };
const base = (k: ScanTierKey) => LVP_TIERS.find((t) => t.key === k)!.price;
const tierName = (k: ScanTierKey) => LVP_TIERS.find((t) => t.key === k)!.name;
const cents = (n: number) => Math.round(n * 100) / 100;

// Real Duralast collections and colors, straight from the site catalog (data/duralast.ts).
export const COLLECTIONS = MATERIALS.map((slug) => {
  const c = DURALAST_COLLECTIONS.find((x) => x.slug === slug)!;
  return { slug, name: c.name, wear: c.wear.split(',')[0], colors: c.colors.map((k) => ({ slug: k.slug, name: k.name, sku: k.sku, chip: k.chip, img: `/assets/duralast/${slug}/${k.slug}-swatch.webp?v=2` })) };
});
export const collection = (m: ScanMaterial) => COLLECTIONS.find((c) => c.slug === m)!;
export function colorLabel(material: ScanMaterial | '', color: string): string {
  if (!material) return '';
  const c = collection(material);
  if (!color || color === UNDECIDED) return `${c.name}, color to choose at the measure`;
  const k = c.colors.find((x) => x.slug === color);
  return k ? `${c.name} ${k.name}` : c.name;
}

// Price per square foot for a package carrying a plank. null = that package does not come with that plank.
export function rateFor(tier: ScanTierKey, material: ScanMaterial): number | null {
  const up = { 'azul-tortuga': 0, 'v-evo-max': SCAN.AZUL_TO_EVO_MAX, 'v-evo-xl': SCAN.AZUL_TO_EVO_XL } as const;
  if (tier === 'entry') return material === 'panzu' ? base('entry') : cents(base('entry') + SCAN.ENTRY_TO_AZUL + up[material]);
  if (tier === 'standard') return material === 'panzu' ? null : cents(base('standard') + up[material]);
  return material === 'v-evo-max' || material === 'v-evo-xl' ? base('premium') : null;
}

export const SIZE_OPTIONS: { v: ScanSize; label: string; sub: string; low: number; high: number }[] = [
  { v: 'few', label: 'A few rooms', sub: 'Up to 500 sq ft', low: 250, high: 500 },
  { v: 'half', label: 'Half the house', sub: '500 to 1,000 sq ft', low: 500, high: 1000 },
  { v: 'whole', label: 'Whole house', sub: '1,000 to 1,800 sq ft', low: 1000, high: 1800 },
  { v: 'larger', label: 'Larger', sub: '1,800 sq ft and up', low: 1800, high: 2800 },
  { v: 'exact', label: 'I know my sq ft', sub: 'Type the number', low: 0, high: 0 },
];

export const FLOOR_OPTIONS: { v: ScanFloor; label: string }[] = [
  { v: 'first', label: '1st floor' },
  { v: 'second', label: '2nd floor' },
  { v: 'both', label: 'Both floors' },
];

const CURRENT_LABEL: Record<ScanCurrent, { label: string; sub?: string }> = {
  carpet: { label: 'Carpet' },
  laminate: { label: 'Laminate or vinyl plank' },
  tile: { label: 'Tile' },
  'bare-slab': { label: 'Bare slab', sub: 'Old floor already removed' },
  'bare-subfloor': { label: 'Bare wood subfloor', sub: 'Old floor already removed' },
};

// 1st floor = slab, 2nd floor = wood subfloor, both = both options.
export function currentOptions(floor: ScanFloor | ''): { v: ScanCurrent; label: string; sub?: string }[] {
  const keys: ScanCurrent[] = ['carpet', 'laminate', 'tile'];
  if (floor !== 'second') keys.push('bare-slab');
  if (floor !== 'first') keys.push('bare-subfloor');
  return keys.map((v) => ({ v, ...CURRENT_LABEL[v] }));
}

// What each package card says. Prices come from the owner-locked LVP_TIERS.
export const TIER_CARDS: { key: ScanTierKey; name: string; price: number; plank: string; includes: string[]; swatch: string; swatchName: string }[] = [
  { key: 'entry' as const, plank: 'Panzu', includes: ['Panzu 12-mil', 'Quarter round'], swatch: '/assets/duralast/panzu/kyoto-swatch.webp?v=2', swatchName: 'Panzu Kyoto' },
  { key: 'standard' as const, plank: 'Azul Tortuga', includes: ['Azul Tortuga 20-mil', 'Baseboard', 'Carpet demo'], swatch: '/assets/duralast/azul-tortuga/oakwood-swatch.webp?v=2', swatchName: 'Azul Tortuga Oakwood' },
  { key: 'premium' as const, plank: 'V-EVO', includes: ['V-EVO', 'Baseboard', 'Demo', 'Flatness and moisture docs', 'Warranty file'], swatch: '/assets/duralast/v-evo-max/wentworth-swatch.webp?v=2', swatchName: 'V-EVO Max Wentworth' },
].map((c) => ({ ...c, name: tierName(c.key), price: base(c.key) }));

export function entryAllowedUpstairs(env?: string | null): boolean {
  const v = (env || '').trim().toLowerCase();
  if (v === 'false' || v === 'off' || v === '0' || v === 'no') return false;
  if (v === 'true' || v === 'on' || v === '1' || v === 'yes') return true;
  return SCAN.ENTRY_ALLOWED_UPSTAIRS;
}

export function areaOf(a: Pick<ScanAnswers, 'size' | 'sqft'>): { low: number; high: number } {
  if (a.size === 'exact') {
    const n = parseInt(String(a.sqft || '').replace(/\D/g, ''), 10) || 0;
    return n >= SCAN.minSf && n <= SCAN.maxSf ? { low: n, high: n } : { low: 0, high: 0 };
  }
  const o = SIZE_OPTIONS.find((s) => s.v === a.size);
  return o ? { low: o.low, high: o.high } : { low: 0, high: 0 };
}

// Why Entry is out for these answers ('' = Entry fits). Standard and Premium are never ruled out by the home itself.
export function entryDimReason(a: ScanAnswers, allowUpstairs: boolean): string {
  if (!allowUpstairs && (a.floor === 'second' || a.floor === 'both')) return 'Entry is for first-floor installs.';
  if (a.current === 'carpet') return 'Carpet removal starts at Standard.';
  if (a.current === 'laminate') return 'Removing laminate or vinyl plank starts at Standard.';
  if (a.current === 'tile' && a.tile === 'remove') return 'Tile removal starts at Standard.';
  return '';
}

// Keeps the answers consistent after any change, and says in plain words what was switched.
// - A changed earlier answer clears the ones that depended on it.
// - A package that no longer fits moves to the nearest one that does.
// - Panzu comes only with Entry; Premium comes only with V-EVO.
export function normalize(input: ScanAnswers, allowUpstairs: boolean = SCAN.ENTRY_ALLOWED_UPSTAIRS): { a: ScanAnswers; notice: string } {
  const a: ScanAnswers = { ...input };
  let notice = '';
  if (a.current && !currentOptions(a.floor).some((o) => o.v === a.current)) a.current = '';
  if (a.current !== 'tile') a.tile = '';
  if (a.size !== 'exact') a.sqft = '';
  if (a.stairs !== 'yes') a.steps = 0;
  const reason = entryDimReason(a, allowUpstairs);
  const pkg = a.mode && a.mode !== 'custom' ? a.mode : null;

  if (reason && a.material === 'panzu') {
    a.material = '';
    a.color = '';
    if (!pkg) notice = `${reason} Panzu comes only with Entry, so pick another plank.`;
  }
  if (pkg) {
    let mode: ScanTierKey = pkg;
    if (mode === 'entry' && reason) { mode = 'standard'; notice = `${reason} Switched to Standard.`; }
    if (a.material && rateFor(mode, a.material) === null) {
      // Standard or Premium with Panzu goes to Entry; Premium with Azul Tortuga goes to Standard.
      const to: ScanTierKey = a.material === 'panzu' ? 'entry' : 'standard';
      notice = `${collection(a.material).name} comes with ${tierName(to)}. Switched to ${tierName(to)}.`;
      mode = to;
    }
    if (!a.material) { a.material = DEFAULT_MATERIAL[mode]; a.color = ''; }
    a.mode = mode;
  }
  if (a.material && a.color && a.color !== UNDECIDED && !collection(a.material).colors.some((c) => c.slug === a.color)) a.color = '';
  if (!a.material) a.color = '';
  return { a, notice };
}

// Packages still in play for these answers.
export function litTiers(a: ScanAnswers, allowUpstairs: boolean): ScanTierKey[] {
  if (a.mode && a.mode !== 'custom') return [a.mode];
  const entryOk = !entryDimReason(a, allowUpstairs);
  return TIERS.filter((t) => (t !== 'entry' || entryOk) && rateFor(t, a.material || DEFAULT_MATERIAL[t]) !== null);
}

// Lowest price per square foot in play, with a given plank. null = that plank does not fit this job.
export function fromRate(a: ScanAnswers, allowUpstairs: boolean, material?: ScanMaterial): number | null {
  const n = normalize(material ? { ...a, material, color: '' } : a, allowUpstairs).a;
  if (material && n.material !== material) return null;
  const rates = litTiers(n, allowUpstairs).map((t) => rateFor(t, n.material || DEFAULT_MATERIAL[t])).filter((r): r is number => r !== null);
  return rates.length ? Math.min(...rates) : null;
}

export type ScanLine = { label: string; detail: string; low: number; high: number };
export type ScanTierEstimate = { key: ScanTierKey; name: string; rate: number; plank: string; lines: ScanLine[]; notes: string[]; low: number; high: number };
export type ScanEstimate = {
  sfLow: number;
  sfHigh: number;
  entryReason: string; // why Entry is out, '' when it fits
  lit: ScanTierKey[];
  rates: Partial<Record<ScanTierKey, number>>; // price per sq ft shown on each lit package
  tiers: ScanTierEstimate[]; // lit packages only
  low: number;
  high: number;
  ready: boolean; // true once there is an area to price
};

const dollars = (n: number) => Math.round(n);
export const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
export const rate = (n: number) => `$${n.toFixed(2)}`;
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const span = (lo: number, hi: number, unit: string) => (lo === hi ? `${num(lo)} ${unit}` : `${num(lo)} to ${num(hi)} ${unit}`);
export const rangeText = (lo: number, hi: number) => (lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`);
export const deltaText = (d: number) => (Math.abs(d) < 0.005 ? 'Same price' : `${d > 0 ? '+' : '−'}${rate(Math.abs(d))} /sq ft`);

// Expects normalized answers.
export type ScanMaterialBasis = Record<ScanMaterial, number>;

// Reads the private material basis from a server env value, e.g. {"panzu":0,"azul-tortuga":0,"v-evo-max":0,"v-evo-xl":0}
// with the real per-square-foot figures in place of the zeros. Returns null when it is missing or incomplete.
export function parseMaterialBasis(raw: string | undefined | null): ScanMaterialBasis | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as Record<string, unknown>;
    const keys: ScanMaterial[] = ['panzu', 'azul-tortuga', 'v-evo-max', 'v-evo-xl'];
    const out = {} as ScanMaterialBasis;
    for (const k of keys) {
      const n = Number(j[k]);
      if (!Number.isFinite(n) || n <= 0 || n > 50) return null;
      out[k] = n;
    }
    return out;
  } catch { return null; }
}

// `basis` is passed by the server only. Without it the price lines are the same but the material tax
// shows as a note instead of a dollar line.
export function estimate(a: ScanAnswers, allowUpstairs: boolean = SCAN.ENTRY_ALLOWED_UPSTAIRS, basis: ScanMaterialBasis | null = null): ScanEstimate {
  const { low: sfLow, high: sfHigh } = areaOf(a);
  const entryReason = entryDimReason(a, allowUpstairs);
  const lit = litTiers(a, allowUpstairs);
  const steps = a.stairs === 'yes' ? Math.max(0, Math.min(SCAN.maxSteps, Math.floor(Number(a.steps) || 0))) : 0;
  const removeTile = a.current === 'tile' && a.tile === 'remove';
  const ready = sfLow > 0 && lit.length > 0;
  const rates: Partial<Record<ScanTierKey, number>> = {};

  const tiers: ScanTierEstimate[] = lit.map((key) => {
    const material = a.material || DEFAULT_MATERIAL[key];
    const pkgRate = rateFor(key, material) as number;
    rates[key] = pkgRate;
    const up = cents(pkgRate - base(key));
    const plank = collection(material).name;
    const lines: ScanLine[] = [];
    const notes: string[] = [];
    const add = (label: string, detail: string, lo: number, hi: number) => lines.push({ label, detail, low: dollars(lo), high: dollars(hi) });

    add(
      `${tierName(key)} package, supplied and installed`,
      `${span(sfLow, sfHigh, 'sq ft')} × ${rate(pkgRate)}${up > 0 ? ` (${plank} plank: ${rate(base(key))} + ${rate(up)})` : ` (${plank} plank)`}`,
      sfLow * pkgRate,
      sfHigh * pkgRate,
    );
    if (removeTile) add('Tile removal', `${span(sfLow, sfHigh, 'sq ft')} × ${rate(SCAN.tileRemoval.perSf)}`, sfLow * SCAN.tileRemoval.perSf, sfHigh * SCAN.tileRemoval.perSf);
    if (key === 'entry') {
      if (a.baseboard === 'yes') {
        const lfLow = Math.round(sfLow * SCAN.baseboard.lfPerSf);
        const lfHigh = Math.round(sfHigh * SCAN.baseboard.lfPerSf);
        add('New baseboard', `About ${span(lfLow, lfHigh, 'linear ft')} × ${rate(SCAN.baseboard.perLf)}, estimated from floor area`, lfLow * SCAN.baseboard.perLf, lfHigh * SCAN.baseboard.perLf);
      }
    } else {
      notes.push(a.current === 'carpet' ? 'Carpet removal and new baseboard are included.' : 'New baseboard is included.');
    }
    if (steps > 0) add('Stairs', `${steps} ${steps === 1 ? 'step' : 'steps'} × ${money(SCAN.stairs.perStep)}`, steps * SCAN.stairs.perStep, steps * SCAN.stairs.perStep);
    const pct = Math.round(SCAN.materialTax.rate * 100);
    if (basis) {
      const taxPerSf = SCAN.materialTax.rate * basis[material];
      add('Material tax', `${pct}% on flooring material (${span(sfLow, sfHigh, 'sq ft')})`, sfLow * taxPerSf, sfHigh * taxPerSf);
    } else {
      notes.push(`Material tax (${pct}% on flooring material) is added at your in-home measure.`);
    }

    return { key, name: tierName(key), rate: pkgRate, plank, lines, notes, low: lines.reduce((s, l) => s + l.low, 0), high: lines.reduce((s, l) => s + l.high, 0) };
  });

  return {
    sfLow, sfHigh, entryReason, lit, rates, tiers,
    low: ready ? Math.min(...tiers.map((t) => t.low)) : 0,
    high: ready ? Math.max(...tiers.map((t) => t.high)) : 0,
    ready,
  };
}

// ---- Which questions apply, and whether each has an answer.
export type ScanStep = 'place' | 'size' | 'floor' | 'current' | 'tile' | 'material' | 'color' | 'baseboard' | 'stairs' | 'options' | 'contact';

// Build your own: one question per screen, every option asked.
// A package: only what the range needs, then one "your package" screen where its pre-filled options can be changed.
export function stepsFor(a: ScanAnswers, allowUpstairs: boolean): ScanStep[] {
  const s: ScanStep[] = ['place', 'size', 'floor', 'current'];
  if (a.current === 'tile') s.push('tile');
  if (a.mode === 'custom') {
    s.push('material', 'color');
    if (litTiers(a, allowUpstairs).includes('entry')) s.push('baseboard');
    s.push('stairs');
  } else {
    s.push('color', 'options');
  }
  s.push('contact');
  return s;
}

export function answered(a: ScanAnswers, k: ScanStep): boolean {
  switch (k) {
    case 'place': return a.place.trim().length >= 3;
    case 'size': return areaOf(a).low > 0;
    case 'floor': return !!a.floor;
    case 'current': return !!a.current;
    case 'tile': return !!a.tile;
    case 'material': return !!a.material;
    case 'color': return !!a.material && !!a.color;
    case 'baseboard': return !!a.baseboard;
    case 'stairs': return a.stairs === 'none' || (a.stairs === 'yes' && a.steps > 0);
    case 'options': return a.stairs !== 'yes' || a.steps > 0;
    default: return true;
  }
}

// Server-side clean-up of whatever the browser sent. Unknown values become "not answered".
export function cleanAnswers(raw: unknown, allowUpstairs: boolean = SCAN.ENTRY_ALLOWED_UPSTAIRS): ScanAnswers {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | '' => (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : '');
  return normalize({
    mode: pick<ScanMode>(r.mode, ['entry', 'standard', 'premium', 'custom']),
    place: String(r.place ?? '').replace(/[<>]/g, '').trim().slice(0, 60),
    size: pick<ScanSize>(r.size, ['few', 'half', 'whole', 'larger', 'exact']),
    sqft: String(r.sqft ?? '').replace(/\D/g, '').slice(0, 5),
    floor: pick<ScanFloor>(r.floor, ['first', 'second', 'both']),
    current: pick<ScanCurrent>(r.current, ['carpet', 'laminate', 'tile', 'bare-slab', 'bare-subfloor']),
    tile: pick<ScanTile>(r.tile, ['keep', 'remove']),
    material: pick<ScanMaterial>(r.material, MATERIALS),
    color: typeof r.color === 'string' && /^[a-z0-9-]{1,40}$/.test(r.color) ? r.color : '',
    baseboard: pick<'yes' | 'no'>(r.baseboard, ['yes', 'no']),
    stairs: pick<'none' | 'yes'>(r.stairs, ['none', 'yes']),
    steps: Math.max(0, Math.min(SCAN.maxSteps, Math.floor(Number(r.steps) || 0))),
  }, allowUpstairs).a;
}

// Plain-language summary of the answers, for the email, the owner alert and HubSpot.
export function answerSummary(a: ScanAnswers, e: ScanEstimate): Record<string, string> {
  const size = SIZE_OPTIONS.find((s) => s.v === a.size);
  return {
    Chose: a.mode === 'custom' ? 'Build your own' : a.mode ? `${tierName(a.mode)} package` : '',
    'City or ZIP': a.place,
    Area: a.size === 'exact' ? `${num(e.sfLow)} sq ft` : size ? `${size.label} (${span(e.sfLow, e.sfHigh, 'sq ft')})` : '',
    Floor: FLOOR_OPTIONS.find((f) => f.v === a.floor)?.label || '',
    'Current floor': a.current ? CURRENT_LABEL[a.current].label : '',
    Tile: a.current === 'tile' ? (a.tile === 'remove' ? 'Remove the tile' : a.tile === 'keep' ? 'Keep the tile and install over it' : '') : '',
    Plank: colorLabel(a.material, a.color),
    'New baseboard': e.lit.includes('entry') ? (a.baseboard === 'yes' ? 'Yes' : 'No') : 'Included',
    Stairs: a.stairs === 'yes' && a.steps > 0 ? `${a.steps} ${a.steps === 1 ? 'step' : 'steps'}` : 'None',
    Packages: e.tiers.map((t) => `${t.name} ${rate(t.rate)}`).join(', '),
  };
}
