// Maps first-touch attribution to the HubSpot "NDP Lead Source" (ndp_lead_source) option values.
export type Attribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  gclid?: string;
  gbraid?: string;
  wbraid?: string;
  fbclid?: string;
  ref?: string;
};

// A paid Facebook / Instagram click that lands on the website is not an Instant Form lead.
// Instant Form leads (app/api/fb-leads/poll) stay "meta_lead_ad"; site visitors from a paid ad become "social_paid".
// HubSpot rejects a value that is not in the property's option list, so the new value stays off until
// LEAD_SOURCE_SOCIAL_PAID=on is set, after "social_paid" has been added to NDP Lead Source on contacts and deals.
export function paidSocialSource(): 'social_paid' | 'meta_lead_ad' {
  return (process.env.LEAD_SOURCE_SOCIAL_PAID || '').trim().toLowerCase() === 'on' ? 'social_paid' : 'meta_lead_ad';
}

export function leadSourceFrom(a?: Attribution | null): string {
  if (!a) return 'website_organic';
  const s = (a.utm_source || '').toLowerCase();
  const m = (a.utm_medium || '').toLowerCase();
  const ref = (a.ref || '').toLowerCase();
  if (s === 'postcard' || m === 'mail' || m === 'direct_mail') return 'postcard';
  if (['doorhanger', 'door_hanger', 'sign', 'yardsign', 'yard_sign', 'widesign'].includes(s)) return 'door_hanger_sign';
  if (s === 'referral' || s === 'refer') return 'referral_client';
  if (s === 'gbp' || s === 'google_business' || s === 'gmb') return 'google_maps';
  if (s === 'houzz' || ref.includes('houzz.')) return 'houzz';
  if (s === 'yelp' || ref.includes('yelp.')) return 'yelp';
  if (a.gclid || a.gbraid || a.wbraid || (s === 'google' && (m === 'cpc' || m === 'paid'))) return 'google_ads';
  if (s === 'facebook' || s === 'instagram' || s === 'meta' || a.fbclid) {
    return m === 'paid' || m === 'cpc' || m === 'paid_social' ? paidSocialSource() : 'social_organic';
  }
  if (ref.includes('facebook.') || ref.includes('instagram.')) return 'social_organic';
  return 'website_organic';
}

// Google Ads click IDs for HubSpot (used later for offline conversion import).
export function googleClickProps(a?: Attribution | null): Record<string, string> {
  const o: Record<string, string> = {};
  const id = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_.~-]{5,500}$/.test(v) ? v : '');
  if (id(a?.gclid)) o.ndp_gclid = id(a?.gclid);
  if (id(a?.gbraid)) o.ndp_gbraid = id(a?.gbraid);
  if (id(a?.wbraid)) o.ndp_wbraid = id(a?.wbraid);
  return o;
}

// The Meta event id the browser made at submit. Only a plain id is accepted; anything else is ignored
// and the server makes its own, so a bad value can never break the lead.
export function metaEventIdFrom(v: unknown): string | undefined {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : undefined;
}
