// Builds Google Ads offline conversion events from HubSpot deals.
// Pure functions only (no network), so they can be tested without any account.

import crypto from 'crypto';

export type Milestone = 'booked' | 'won';

// HubSpot "NDP Jobs" pipeline (id: default). Stage ids checked against the live pipeline on Nov 29, 2026.
export const MILESTONES: Record<Milestone, { stage: string; dateProp: string; label: string }> = {
  booked: { stage: 'presentationscheduled', dateProp: 'hs_v2_date_entered_presentationscheduled', label: 'Measure booked' },
  won: { stage: 'closedwon', dateProp: 'hs_v2_date_entered_closedwon', label: 'Job won' },
};

export const MAX_AGE_DAYS = 90; // Google does not accept a conversion older than the click's 90 day window

export type ClickIds = { gclid?: string; gbraid?: string; wbraid?: string };
export type Person = { email?: string | null; phone?: string | null };

export type OfflineEvent = {
  adIdentifiers: ClickIds;
  eventTimestamp: string;
  transactionId: string;
  eventSource: 'WEB';
  conversionValue?: number;
  currency?: 'USD';
  userData?: { userIdentifiers: Array<{ emailAddress: string } | { phoneNumber: string }> };
};

const ID = /^[A-Za-z0-9_.~-]{5,500}$/;

// One click id per event. gclid wins; gbraid and wbraid are the iOS versions and cannot be combined with it.
export function clickIds(p: Record<string, string | null | undefined>): ClickIds | null {
  const pick = (v?: string | null) => (v && ID.test(v.trim()) ? v.trim() : '');
  const gclid = pick(p.ndp_gclid);
  if (gclid) return { gclid };
  const gbraid = pick(p.ndp_gbraid);
  if (gbraid) return { gbraid };
  const wbraid = pick(p.ndp_wbraid);
  if (wbraid) return { wbraid };
  return null;
}

export function sha256Hex(s: string): string {
  return crypto.createHash('sha256').update(s).digest('hex');
}

// Google's rules: email trimmed and lowercased, phone in E.164, both SHA-256 hashed. Nothing is sent in the clear.
export function hashedIdentifiers(c: Person): Array<{ emailAddress: string } | { phoneNumber: string }> {
  const out: Array<{ emailAddress: string } | { phoneNumber: string }> = [];
  const email = (c.email || '').trim().toLowerCase();
  if (/^\S+@\S+\.\S+$/.test(email)) out.push({ emailAddress: sha256Hex(email) });
  const d = (c.phone || '').replace(/\D/g, '');
  const e164 = d.length === 10 ? `+1${d}` : d.length === 11 && d[0] === '1' ? `+${d}` : '';
  if (e164) out.push({ phoneNumber: sha256Hex(e164) });
  return out;
}

export type Skip = 'no_click_id' | 'no_date' | 'too_old' | 'in_future';

export function buildEvent(a: {
  dealId: string;
  milestone: Milestone;
  enteredAt?: string | null; // ISO time the deal entered the stage
  click: ClickIds | null;
  person?: Person | null; // only passed when sending hashed contact details is switched on
  amount?: string | null; // only passed when sending the job value is switched on
  now?: number;
}): { event: OfflineEvent } | { skip: Skip } {
  if (!a.click) return { skip: 'no_click_id' };
  const t = a.enteredAt ? Date.parse(a.enteredAt) : NaN;
  if (!Number.isFinite(t)) return { skip: 'no_date' };
  const now = a.now ?? Date.now();
  if (t > now + 5 * 60 * 1000) return { skip: 'in_future' };
  if (now - t > MAX_AGE_DAYS * 86400 * 1000) return { skip: 'too_old' };
  const event: OfflineEvent = {
    adIdentifiers: a.click,
    eventTimestamp: new Date(t).toISOString(),
    // Same deal and milestone always gives the same id, so sending a deal twice does not count it twice.
    transactionId: `ndp-${a.dealId}-${a.milestone}`,
    eventSource: 'WEB',
  };
  const value = Number(a.amount);
  if (a.amount && Number.isFinite(value) && value > 0) {
    event.conversionValue = Math.round(value * 100) / 100;
    event.currency = 'USD';
  }
  const ids = a.person ? hashedIdentifiers(a.person) : [];
  if (ids.length) event.userData = { userIdentifiers: ids };
  return { event };
}

export function ingestBody(a: { customerId: string; loginCustomerId?: string; conversionActionId: string; events: OfflineEvent[]; validateOnly: boolean; withUserData: boolean }) {
  return {
    destinations: [{
      operatingAccount: { accountType: 'GOOGLE_ADS', accountId: a.customerId },
      loginAccount: { accountType: 'GOOGLE_ADS', accountId: a.loginCustomerId || a.customerId },
      productDestinationId: a.conversionActionId,
    }],
    ...(a.withUserData ? { encoding: 'HEX', consent: { adUserData: 'CONSENT_GRANTED', adPersonalization: 'CONSENT_GRANTED' } } : {}),
    events: a.events,
    validateOnly: a.validateOnly,
  };
}
