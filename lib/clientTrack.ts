// Browser-side tracking helpers shared by the lead forms.
// - One Meta event id per submit, sent to both the Pixel and the server (CAPI) so Meta counts the lead once.
// - The visitor's own contact details for Google enhanced conversions (Google hashes them in the tag).
// - The saved first-touch attribution (UTMs and ad click IDs).

type W = Window & { dataLayer?: unknown[] };

export function newEventId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* fall through */ }
  return `ndp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function savedAttribution(): Record<string, unknown> | null {
  try { return JSON.parse(localStorage.getItem('ndp_src') || 'null'); } catch { return null; }
}

function cookie(name: string): string {
  try {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
    return m ? m[1] : '';
  } catch { return ''; }
}

// Meta browser id and click id. If the _fbc cookie is not there yet, rebuild it from the saved fbclid.
export function metaCookies(): { fbp: string; fbc: string } {
  let fbc = cookie('_fbc');
  if (!fbc) {
    const a = savedAttribution();
    const id = a && typeof a.fbclid === 'string' ? a.fbclid : '';
    const ts = a && typeof a.ts === 'number' ? a.ts : Date.now();
    if (id) fbc = `fb.1.${ts}.${id}`;
  }
  return { fbp: cookie('_fbp'), fbc };
}

export type UserData = {
  email?: string;
  phone_number?: string;
  address?: { first_name?: string; last_name?: string; postal_code?: string; country: 'US' };
};

// Shape Google expects for enhanced conversions. US numbers only; anything else is left out.
export function userData(i: { email?: string; phone?: string; name?: string; zip?: string }): UserData {
  const o: UserData = {};
  const email = (i.email || '').trim().toLowerCase();
  if (/^\S+@\S+\.\S+$/.test(email)) o.email = email;
  const d = (i.phone || '').replace(/\D/g, '');
  if (d.length === 10) o.phone_number = `+1${d}`;
  else if (d.length === 11 && d[0] === '1') o.phone_number = `+${d}`;
  const [first, ...rest] = (i.name || '').trim().split(/\s+/).filter(Boolean);
  const zip = ((i.zip || '').match(/\d{5}/) || [])[0];
  if (first || zip) {
    o.address = { country: 'US' };
    if (first) o.address.first_name = first;
    if (rest.length) o.address.last_name = rest.join(' ');
    if (zip) o.address.postal_code = zip;
  }
  return o;
}

// Call before the conversion event is pushed, so the Google Ads tags can read it.
export function setUserData(u: UserData): void {
  if (typeof window === 'undefined' || !Object.keys(u).length) return;
  const w = window as W;
  w.dataLayer = w.dataLayer || [];
  const dl = w.dataLayer;
  (function (..._a: unknown[]) { dl.push(arguments); })('set', 'user_data', u);
}
