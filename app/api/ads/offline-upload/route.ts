import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { hs, type HsObject } from '@/lib/hubspot';
import { MILESTONES, MAX_AGE_DAYS, buildEvent, clickIds, ingestBody, type Milestone, type OfflineEvent, type Person } from '@/lib/ads/offline';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ============================================================
// Google Ads offline conversions: tells Google which ad clicks turned into
// a booked measure and a won job, so bidding can favor real jobs over form fills.
//
// Reads HubSpot deals that reached "Measure Booked" or "Won", takes the Google
// click id saved on the deal (or its contact), and sends one event per milestone
// through Google's Data Manager API (the required path for new offline conversion
// setups since June 2026; the older Google Ads API upload is closed to new projects).
//
// Safe by default:
//   - needs the x-upload-secret header (ADS_UPLOAD_SECRET); without the env var the route is closed
//   - ADS_OFFLINE_UPLOAD unset/off: only ever a dry run (counts, nothing leaves the server)
//   - ADS_OFFLINE_UPLOAD=test: may also ask Google to check the events without recording them (?mode=validate)
//   - ADS_OFFLINE_UPLOAD=on: ?mode=send records them
//   - click ids only. Hashed email/phone go along only with ADS_OFFLINE_USER_DATA=on,
//     the job amount only with ADS_OFFLINE_SEND_VALUE=on.
// Responses and logs carry counts and deal ids, never names, emails or phone numbers.
//
//   curl -H "x-upload-secret: $ADS_UPLOAD_SECRET" "https://www.newdesignpro.com/api/ads/offline-upload?days=3"
// ============================================================

const env = (k: string) => (process.env[k] || '').trim();
const isOn = (k: string) => env(k).toLowerCase() === 'on';

function secretOk(req: NextRequest): boolean {
  const want = env('ADS_UPLOAD_SECRET');
  const got = req.headers.get('x-upload-secret') || '';
  if (want.length < 16 || !got) return false;
  const a = crypto.createHash('sha256').update(want).digest();
  const b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

const digits = (s: string) => s.replace(/\D/g, '');

function config() {
  const customerId = digits(env('GOOGLE_ADS_CUSTOMER_ID'));
  const loginCustomerId = digits(env('GOOGLE_ADS_LOGIN_CUSTOMER_ID')) || customerId;
  const actions: Record<Milestone, string> = {
    booked: digits(env('GOOGLE_ADS_CONV_BOOKED_ID')),
    won: digits(env('GOOGLE_ADS_CONV_WON_ID')),
  };
  const missing = [
    customerId.length === 10 ? '' : 'GOOGLE_ADS_CUSTOMER_ID',
    actions.booked ? '' : 'GOOGLE_ADS_CONV_BOOKED_ID',
    actions.won ? '' : 'GOOGLE_ADS_CONV_WON_ID',
    env('GOOGLE_ADS_OAUTH_CLIENT_ID') ? '' : 'GOOGLE_ADS_OAUTH_CLIENT_ID',
    env('GOOGLE_ADS_OAUTH_CLIENT_SECRET') ? '' : 'GOOGLE_ADS_OAUTH_CLIENT_SECRET',
    env('GOOGLE_ADS_OAUTH_REFRESH_TOKEN') ? '' : 'GOOGLE_ADS_OAUTH_REFRESH_TOKEN',
  ].filter(Boolean);
  return { customerId, loginCustomerId, actions, missing };
}

async function accessToken(): Promise<string | null> {
  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: env('GOOGLE_ADS_OAUTH_CLIENT_ID'),
        client_secret: env('GOOGLE_ADS_OAUTH_CLIENT_SECRET'),
        refresh_token: env('GOOGLE_ADS_OAUTH_REFRESH_TOKEN'),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { access_token?: string };
    return j.access_token || null;
  } catch {
    return null;
  }
}

const DEAL_PROPS = ['dealstage', 'pipeline', 'amount', 'ndp_gclid', 'ndp_gbraid', 'ndp_wbraid', ...Object.values(MILESTONES).map((m) => m.dateProp)];
const CONTACT_PROPS = ['email', 'phone', 'mobilephone', 'ndp_gclid', 'ndp_gbraid', 'ndp_wbraid'];

// Deals that entered the milestone stage since `sinceMs`. Null when HubSpot could not be read.
async function dealsFor(m: Milestone, sinceMs: number): Promise<HsObject[] | null> {
  const out: HsObject[] = [];
  let after: string | undefined;
  for (let page = 0; page < 5; page++) {
    const r = await hs<{ results?: HsObject[]; paging?: { next?: { after?: string } } }>('POST', '/crm/v3/objects/deals/search', {
      filterGroups: [{ filters: [
        { propertyName: 'pipeline', operator: 'EQ', value: 'default' },
        { propertyName: MILESTONES[m].dateProp, operator: 'GTE', value: String(sinceMs) },
      ] }],
      properties: DEAL_PROPS,
      sorts: [{ propertyName: MILESTONES[m].dateProp, direction: 'DESCENDING' }],
      limit: 100,
      ...(after ? { after } : {}),
    });
    if (!r.ok) return null;
    out.push(...(r.data?.results || []));
    after = r.data?.paging?.next?.after;
    if (!after) break;
  }
  return out;
}

// The deal's first contact: fallback click id (callback and pop-up leads save it on the contact) and, if switched on, email/phone.
async function contactFor(dealId: string): Promise<HsObject | null> {
  const a = await hs<{ results?: Array<{ toObjectId: number | string }> }>('GET', `/crm/v4/objects/deals/${dealId}/associations/contacts?limit=5`);
  const id = a.data?.results?.[0]?.toObjectId;
  if (!id) return null;
  const c = await hs<HsObject>('GET', `/crm/v3/objects/contacts/${id}?properties=${CONTACT_PROPS.join(',')}`);
  return c.ok ? c.data : null;
}

async function handle(req: NextRequest) {
  if (!secretOk(req)) return NextResponse.json({ ok: false }, { status: 401 });

  const q = req.nextUrl.searchParams;
  const asked = (q.get('mode') || 'dry').toLowerCase();
  const flag = env('ADS_OFFLINE_UPLOAD').toLowerCase();
  // Anything not clearly allowed falls back to a dry run.
  const mode: 'dry' | 'validate' | 'send' =
    asked === 'send' && flag === 'on' ? 'send' : (asked === 'validate' || asked === 'send') && (flag === 'on' || flag === 'test') ? 'validate' : 'dry';
  const days = Math.min(Math.max(Number(q.get('days')) || 3, 1), MAX_AGE_DAYS);
  const withUserData = isOn('ADS_OFFLINE_USER_DATA');
  const withValue = isOn('ADS_OFFLINE_SEND_VALUE');
  const cfg = config();
  const now = Date.now();
  const since = now - days * 86400 * 1000;

  const summary: Record<string, unknown> = {};
  const batches: Array<{ m: Milestone; events: OfflineEvent[] }> = [];
  let hubspotOk = true;

  for (const m of Object.keys(MILESTONES) as Milestone[]) {
    const deals = await dealsFor(m, since);
    if (!deals) { hubspotOk = false; summary[m] = { error: 'hubspot_unavailable' }; continue; }
    const events: OfflineEvent[] = [];
    const skipped: Record<string, number> = {};
    const ready: string[] = [];
    for (const d of deals) {
      let click = clickIds(d.properties);
      let person: Person | null = null;
      if (!click || withUserData) {
        const c = await contactFor(d.id);
        if (c) {
          click = click || clickIds(c.properties);
          if (withUserData) person = { email: c.properties.email, phone: c.properties.phone || c.properties.mobilephone };
        }
      }
      const r = buildEvent({
        dealId: d.id,
        milestone: m,
        enteredAt: d.properties[MILESTONES[m].dateProp],
        click,
        person,
        amount: withValue && m === 'won' ? d.properties.amount : null,
        now,
      });
      if ('event' in r) { events.push(r.event); ready.push(d.id); }
      else skipped[r.skip] = (skipped[r.skip] || 0) + 1;
    }
    summary[m] = { label: MILESTONES[m].label, deals: deals.length, ready: events.length, skipped, readyDealIds: ready };
    if (events.length) batches.push({ m, events });
  }

  const base = { mode, asked, days, withUserData, withValue, hubspotOk, missingConfig: cfg.missing, summary };

  if (mode === 'dry') {
    console.log(JSON.stringify({ event: 'ads_offline_upload', ...base }));
    return NextResponse.json({ ok: hubspotOk, ...base });
  }
  if (cfg.missing.length) {
    console.log(JSON.stringify({ event: 'ads_offline_upload', ...base, error: 'not_configured' }));
    return NextResponse.json({ ok: false, error: 'not_configured', ...base }, { status: 500 });
  }
  const token = batches.length ? await accessToken() : null;
  if (batches.length && !token) {
    console.log(JSON.stringify({ event: 'ads_offline_upload', ...base, error: 'google_auth_failed' }));
    return NextResponse.json({ ok: false, error: 'google_auth_failed', ...base }, { status: 502 });
  }

  const google: Record<string, unknown> = {};
  let ok = hubspotOk;
  for (const b of batches) {
    try {
      const res = await fetch('https://datamanager.googleapis.com/v1/events:ingest', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(ingestBody({
          customerId: cfg.customerId,
          loginCustomerId: cfg.loginCustomerId,
          conversionActionId: cfg.actions[b.m],
          events: b.events,
          validateOnly: mode === 'validate',
          withUserData,
        })),
        cache: 'no-store',
        signal: AbortSignal.timeout(20000),
      });
      const j = (await res.json().catch(() => ({}))) as { requestId?: string; fieldWarnings?: unknown[]; error?: { status?: string; message?: string } };
      if (!res.ok) ok = false;
      google[b.m] = res.ok
        ? { sent: b.events.length, recorded: mode === 'send', requestId: j.requestId, warnings: (j.fieldWarnings || []).length }
        : { sent: 0, http: res.status, status: j.error?.status, message: String(j.error?.message || '').slice(0, 300) };
    } catch {
      ok = false;
      google[b.m] = { sent: 0, error: 'request_failed' };
    }
  }

  console.log(JSON.stringify({ event: 'ads_offline_upload', ...base, google }));
  return NextResponse.json({ ok, ...base, google }, { status: ok ? 200 : 502 });
}

export async function GET(req: NextRequest) { return handle(req); }
export async function POST(req: NextRequest) { return handle(req); }
