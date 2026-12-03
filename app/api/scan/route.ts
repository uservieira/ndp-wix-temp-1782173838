// QR estimator (/scan) lead handler. The page is reached from yard signs and from ads (?src=yard|meta|google).
// Fans out to: Resend (estimate email to the customer), the owner alert, HubSpot, the Leads sheet and Meta CAPI.
// This route never texts the lead. It does not import the lead text helpers at all, so it cannot.
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { sendOwnerAlert } from '@/lib/leadAlert';
import { hs, contactByEmail, honeypot } from '@/lib/hubspot';
import { googleClickProps, metaEventIdFrom, paidSocialSource, type Attribution } from '@/lib/leadSource';
import { phoneError } from '@/lib/phone';
import { BUSINESS_PHONE } from '@/lib/site';
import { emailSignature, textSignature } from '@/lib/emailSignature';
import { answerSummary, answered, cleanAnswers, colorLabel, entryAllowedUpstairs, estimate, money, parseMaterialBasis, rangeText, stepsFor, type ScanAnswers, type ScanEstimate } from '@/lib/scan';

export const runtime = 'nodejs';

type Campaign = { src: 'yard' | 'meta' | 'google'; label: string; hubspot: string; utm_source: string; utm_medium: string; utm_campaign: string; utm_content: string };

// Where the visitor came from: ?src=yard|meta|google wins, then the UTM source, then the yard sign (a printed code may carry no tags).
function campaignFrom(raw: unknown, a?: Attribution | null): Campaign {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const tag = (v: unknown) => (typeof v === 'string' ? v.replace(/[^\w .:+|-]/g, '').trim().slice(0, 80) : '');
  const utm_source = tag(r.utm_source) || tag(a?.utm_source);
  const s = tag(r.src).toLowerCase() || utm_source.toLowerCase();
  const src: Campaign['src'] = ['meta', 'facebook', 'instagram', 'fb', 'ig'].includes(s) ? 'meta' : ['google', 'adwords'].includes(s) || (!s && (a?.gclid || a?.gbraid || a?.wbraid)) ? 'google' : 'yard';
  return {
    src,
    label: src === 'meta' ? 'Meta ad' : src === 'google' ? 'Google ad' : 'Yard sign',
    hubspot: src === 'meta' ? paidSocialSource() : src === 'google' ? 'google_ads' : 'door_hanger_sign', // existing "NDP Lead Source" options
    utm_source, utm_medium: tag(r.utm_medium) || tag(a?.utm_medium), utm_campaign: tag(r.utm_campaign) || tag(a?.utm_campaign), utm_content: tag(r.utm_content),
  };
}
const campaignRows = (c: Campaign): Record<string, string> => ({ Source: `QR page, ${c.label}`, Campaign: c.utm_campaign, 'Ad or sign': c.utm_content });
const RESULT_LABEL = 'Estimated price range, final price at your free in-home measure.';

type Body = {
  answers?: unknown;
  name?: string;
  phone?: string;
  email?: string;
  company_website?: string; // hidden field real people never see
  attribution?: Attribution | null;
  campaign?: unknown;
  metaEventId?: string;
  fbp?: string;
  fbc?: string;
  pageUrl?: string;
};
type Lead = { name: string; phone: string; email: string; zip: string; a: ScanAnswers; e: ScanEstimate; reference: string; c: Campaign };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const sha256 = (s: string) => crypto.createHash('sha256').update(s.trim().toLowerCase()).digest('hex');
const firstName = (n: string) => n.trim().split(/\s+/)[0] || 'there';

function emailText(l: Lead): string {
  const out = [`Hi ${firstName(l.name)},`, '', `Your estimated price range: ${rangeText(l.e.low, l.e.high)}`, RESULT_LABEL, '', `Plank: ${colorLabel(l.a.material, l.a.color)}`, ''];
  for (const t of l.e.tiers) {
    out.push(`${t.name}: ${rangeText(t.low, t.high)}`);
    for (const ln of t.lines) out.push(`  ${ln.label} (${ln.detail}): ${rangeText(ln.low, ln.high)}`);
    for (const n of t.notes) out.push(`  ${n}`);
    out.push('');
  }
  out.push(`Daniel will call you to set up your free in-home measure. To reach him first, call ${BUSINESS_PHONE.display} or reply to this email.`, '', `Reference #: ${l.reference}`, '', textSignature());
  return out.join('\n');
}

function emailHtml(l: Lead): string {
  const tiers = l.e.tiers.map((t) => `
      <div style="margin:0 0 14px;padding:16px;background:#F7F3EE;border-radius:12px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;font-size:14px;line-height:1.45;color:#17140F;">
          <tr><td style="font-weight:800;font-size:16px;padding-bottom:8px;">${esc(t.name)}</td><td style="font-weight:800;font-size:16px;padding-bottom:8px;text-align:right;white-space:nowrap;">${rangeText(t.low, t.high)}</td></tr>
          ${t.lines.map((ln) => `<tr><td style="padding:6px 12px 6px 0;vertical-align:top;">${esc(ln.label)}<div style="font-size:12px;color:#6B6357;">${esc(ln.detail)}</div></td><td style="padding:6px 0;text-align:right;vertical-align:top;white-space:nowrap;">${rangeText(ln.low, ln.high)}</td></tr>`).join('')}
          ${t.notes.map((n) => `<tr><td colspan="2" style="padding:6px 0 0;font-size:12px;color:#6B6357;">${esc(n)}</td></tr>`).join('')}
        </table>
      </div>`).join('');
  return `<!doctype html>
<html>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F7F3EE;padding:24px 12px;margin:0;color:#17140F;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #DED7CC;border-radius:16px;overflow:hidden;">
    <div style="padding:24px 32px;border-bottom:1px solid #EEEAE3;">
      <div style="font-size:14px;color:#6B6357;font-weight:600;">Your estimated price range</div>
      <div style="font-size:22px;font-weight:800;margin-top:4px;">New Design Pro</div>
    </div>
    <div style="padding:32px;">
      <div style="font-size:14px;color:#6B6357;">Hi ${esc(firstName(l.name))},</div>
      <div style="font-size:15px;line-height:1.55;margin:12px 0;">Here is the estimate from the answers you gave:</div>
      <div style="font-size:32px;font-weight:800;color:#17140F;margin:8px 0 4px;">${rangeText(l.e.low, l.e.high)}</div>
      <div style="color:#6B6357;font-size:13px;line-height:1.5;margin:8px 0 14px;">${RESULT_LABEL}</div>
      <div style="font-size:14px;line-height:1.5;margin:0 0 20px;"><strong>Plank:</strong> ${esc(colorLabel(l.a.material, l.a.color))}</div>
      ${tiers}
      <div style="margin:20px 0;padding:16px;background:#F7F3EE;border-radius:12px;font-size:14px;line-height:1.6;color:#3A342B;">
        <strong>What happens next:</strong> Daniel will call you to set up your free in-home measure. He measures, brings samples and confirms the final price at your home.
      </div>
      <div style="margin-top:24px;text-align:center;">
        <a href="tel:${BUSINESS_PHONE.e164}" style="display:inline-block;background:#E85D2F;color:#FFFFFF;padding:14px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">Call Daniel at ${BUSINESS_PHONE.display}</a>
      </div>
      <div style="margin-top:16px;font-size:12px;color:#9A9285;border-top:1px solid #EEEAE3;padding-top:16px;">
        Reference #: ${l.reference}<br>
        This is an estimate, not a quote. The final price depends on the in-home measure.
      </div>
      ${emailSignature("You're getting this because you asked for a price range on newdesignpro.com.", false)}
    </div>
  </div>
</body>
</html>`;
}

async function sendEstimateEmail(l: Lead): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || 'Daniel at New Design Pro <contact@newdesignpro.com>';
  const office = process.env.OFFICE_EMAIL || 'contact@newdesignpro.com';
  if (!apiKey) return { ok: false, error: 'resend_not_configured' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `scan-${l.reference}` },
      body: JSON.stringify({
        from,
        to: [l.email],
        bcc: [office],
        subject: `Your estimated price range: ${rangeText(l.e.low, l.e.high)} · New Design Pro`,
        html: emailHtml(l),
        text: emailText(l),
        reply_to: office,
      }),
    });
    return res.ok ? { ok: true } : { ok: false, error: `resend_${res.status}:${(await res.text()).slice(0, 200)}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'resend_unknown' };
  }
}

// HubSpot: contact as a new lead, plus a deal in the first stage with "QR" and the campaign source in its name.
// SCAN_DEAL_STAGE lets the owner point these at a dedicated stage later without a code change.
async function saveToHubSpot(l: Lead, attribution?: Attribution | null): Promise<{ ok: boolean; error?: string; contactId?: string; dealId?: string }> {
  if (!process.env.HUBSPOT_ACCESS_TOKEN) return { ok: false, error: 'hubspot_not_configured' };
  const [first, ...rest] = l.name.trim().split(/\s+/);
  const summary = answerSummary(l.a, l.e);
  const message = [`New lead - QR (${l.c.label}) ${l.reference}`, `Estimate: ${rangeText(l.e.low, l.e.high)}`, ...Object.entries({ ...campaignRows(l.c), ...summary }).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`)].join('\n');
  const props = { phone: l.phone, ...(l.zip ? { zip: l.zip } : {}), ...(l.zip ? {} : { city: l.a.place }), hs_lead_status: 'NEW', ndp_lead_source: l.c.hubspot, ...googleClickProps(attribution), message };
  let contactId: string | undefined;
  const created = await hs<{ id: string }>('POST', '/crm/v3/objects/contacts', { properties: { email: l.email, firstname: first, lastname: rest.join(' '), lifecyclestage: 'lead', ...props } });
  if (created.ok) contactId = created.data?.id;
  else if (created.status === 409) {
    contactId = (await contactByEmail(l.email))?.id;
    if (contactId) await hs('PATCH', `/crm/v3/objects/contacts/${contactId}`, { properties: props });
  } else return { ok: false, error: `hubspot_contact_${created.status}` };
  if (!contactId) return { ok: false, error: 'hubspot_contact_not_found' };
  const deal = await hs<{ id: string }>('POST', '/crm/v3/objects/deals', {
    properties: {
      dealname: `${l.name} — QR ${l.c.label.toLowerCase()} · LVP ${summary.Area}`.slice(0, 200),
      pipeline: 'default',
      dealstage: process.env.SCAN_DEAL_STAGE || 'appointmentscheduled', // "New Lead"
      ndp_lead_source: l.c.hubspot,
      ...googleClickProps(attribution),
      amount: String(Math.round((l.e.low + l.e.high) / 2)),
      closedate: new Date(Date.now() + 30 * 86400000).toISOString(),
    },
    associations: [{ to: { id: contactId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 3 }] }],
  });
  return { ok: true, contactId, dealId: deal.data?.id };
}

async function appendToSheet(l: Lead): Promise<{ ok: boolean; error?: string }> {
  const url = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (!url) return { ok: false, error: 'sheet_not_configured' };
  const s = answerSummary(l.a, l.e);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timestamp: new Date().toISOString(), reference: l.reference, name: l.name, email: l.email, phone: l.phone, zip: l.zip || l.a.place,
        scope: 'lvp-supplied', sqft: s.Area, condition: [s['Current floor'], s.Tile].filter(Boolean).join(' / '), baseboards: s['New baseboard'],
        quality: s.Packages, hasStairs: l.a.steps > 0 ? String(l.a.steps) : 'no', quoteLow: l.e.low, quoteHigh: l.e.high, tier: s.Packages,
        promoUsed: '', source: `qr_${l.c.src}`, notes: [`Floor: ${s.Floor}`, `Plank: ${s.Plank}`, l.c.utm_campaign && `Campaign: ${l.c.utm_campaign}`, l.c.utm_content && `Content: ${l.c.utm_content}`].filter(Boolean).join(' · '), smsConsent: 'no',
      }),
    });
    return res.ok ? { ok: true } : { ok: false, error: `sheet_${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'sheet_unknown' };
  }
}

async function fireMetaCapi(l: Lead, b: Body, ip?: string, userAgent?: string): Promise<{ ok: boolean; event_id?: string; error?: string }> {
  const pixelId = process.env.META_PIXEL_ID;
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixelId || !accessToken) return { ok: false, error: 'meta_not_configured' };
  const user_data: Record<string, string> = { em: sha256(l.email), ph: sha256(l.phone.replace(/\D/g, '')), fn: sha256(firstName(l.name)) };
  const last = l.name.trim().split(/\s+/).slice(1).join(' ');
  if (last) user_data.ln = sha256(last);
  if (l.zip) user_data.zp = sha256(l.zip);
  if (ip) user_data.client_ip_address = ip;
  if (userAgent) user_data.client_user_agent = userAgent;
  if (b.fbp && /^fb\.[\w.-]{5,200}$/.test(b.fbp)) user_data.fbp = b.fbp;
  if (b.fbc && /^fb\.[\w.-]{5,400}$/.test(b.fbc)) user_data.fbc = b.fbc;
  const eventId = metaEventIdFrom(b.metaEventId) || `lead_${l.reference}`;
  const payload: Record<string, unknown> = {
    data: [{
      event_name: 'Lead',
      event_time: Math.floor(Date.now() / 1000),
      action_source: 'website',
      event_source_url: /^https:\/\/(www\.)?newdesignpro\.com\//.test(b.pageUrl || '') ? b.pageUrl!.slice(0, 500) : 'https://www.newdesignpro.com/scan',
      event_id: eventId,
      user_data,
      custom_data: { currency: 'USD', value: (l.e.low + l.e.high) / 2, content_name: 'scan_form', content_category: 'lvp-supplied' },
    }],
  };
  if (process.env.META_CAPI_TEST_EVENT_CODE) payload.test_event_code = process.env.META_CAPI_TEST_EVENT_CODE;
  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${pixelId}/events?access_token=${accessToken}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return { ok: res.ok, event_id: eventId, error: res.ok ? undefined : `meta_${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'meta_unknown' };
  }
}

export async function POST(req: NextRequest) {
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 }); }

  const name = String(b.name ?? '').replace(/[<>]/g, '').trim().slice(0, 80);
  const email = String(b.email ?? '').trim().toLowerCase().slice(0, 120);
  const phone = String(b.phone ?? '').trim().slice(0, 30);
  const allowUpstairs = entryAllowedUpstairs(process.env.ENTRY_ALLOWED_UPSTAIRS);
  const a = cleanAnswers(b.answers, allowUpstairs);
  const e = estimate(a, allowUpstairs, parseMaterialBasis(process.env.SCAN_MATERIAL_COST_PER_SF));
  const c = campaignFrom(b.campaign, b.attribution);

  if (!name || !email || !phone) return NextResponse.json({ ok: false, error: 'Please add your name, phone and email.' }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ ok: false, error: 'Please check your email address.' }, { status: 400 });
  const pe = phoneError(phone);
  if (pe) return NextResponse.json({ ok: false, error: pe }, { status: 400 });
  if (!a.mode || !e.ready || !stepsFor(a, allowUpstairs).every((k) => answered(a, k))) return NextResponse.json({ ok: false, error: 'Please answer every question first.' }, { status: 400 });

  const reference = `NDP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const lead: Lead = { name, phone, email, zip: (a.place.match(/\b\d{5}\b/) || [''])[0], a, e, reference, c };
  const summary = answerSummary(a, e);

  // Hidden-field catch: looks like a bot. Tell the owner by email only, save nothing, send nothing to the address given.
  if (honeypot(b.company_website, [name, phone, email, a.place]) === 'filtered') {
    await sendOwnerAlert({ kind: 'Filtered QR entry (possible bot)', name, phone, email, details: { ...summary, 'Hidden field': String(b.company_website).slice(0, 80) }, idem: `scan-filtered-${reference}`, emailOnly: true });
    return NextResponse.json({ ok: true, reference, estimate: e });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || undefined;
  const [emailR, hubspotR, sheetR, metaR, alertR] = await Promise.allSettled([
    sendEstimateEmail(lead),
    saveToHubSpot(lead, b.attribution),
    appendToSheet(lead),
    fireMetaCapi(lead, b, ip, req.headers.get('user-agent') || undefined),
    sendOwnerAlert({
      kind: `QR lead (${c.label.toLowerCase()})`,
      name,
      phone,
      email,
      source: campaignRows(c).Source,
      details: { Estimate: `${money(e.low)}-${money(e.high)}`, Campaign: c.utm_campaign, 'Ad or sign': c.utm_content, ...summary, Ref: reference },
      idem: `scan-${reference}`,
    }),
  ]);
  const val = <T,>(r: PromiseSettledResult<T>) => (r.status === 'fulfilled' ? r.value : { ok: false, error: 'promise_rejected' });
  const results = { email: val(emailR), hubspot: val(hubspotR), sheet: val(sheetR), meta: val(metaR), alert: val(alertR) };
  console.log(JSON.stringify({ event: 'scan_form_submit', reference, src: c.src, campaign: c.utm_campaign, content: c.utm_content, estimate: [e.low, e.high], results }));

  return NextResponse.json({ ok: true, reference, estimate: e, results });
}
