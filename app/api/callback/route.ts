import { NextRequest, NextResponse } from 'next/server';
import { sendOwnerAlert } from '@/lib/leadAlert';
import { leadAutoText } from '@/lib/sms';
import { saveSmsConsent } from '@/lib/hubspot';
import { leadSourceFrom, googleClickProps, type Attribution } from '@/lib/leadSource';

export const runtime = 'nodejs';

// ============================================================
// Callback form — phone capture after email quote
// Updates HubSpot contact with phone + notes, appends to sheet
// ============================================================

type CallbackBody = {
  name: string;
  phone: string;
  time: string;
  reference?: string;
  smsConsent?: boolean;
  attribution?: Attribution | null; // saved first touch: UTMs and ad click IDs (gclid, gbraid, wbraid, fbclid)
};

async function updateHubSpotContact(body: CallbackBody): Promise<{ ok: boolean; error?: string; contactId?: string }> {
  const apiKey = process.env.HUBSPOT_ACCESS_TOKEN;
  if (!apiKey) return { ok: false, error: 'hubspot_not_configured' };

  try {
    // If we can't find the contact, create a bare one
    const res = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        properties: {
          firstname: body.name.split(' ')[0],
          lastname: body.name.split(' ').slice(1).join(' ') || '',
          phone: body.phone,
          lifecyclestage: 'lead',
          hs_lead_status: 'NEW',
          // Where this person came from, and the Google click ID when there is one, so a callback
          // lead can be matched back to the ad the same way a quote lead is.
          ndp_lead_source: leadSourceFrom(body.attribution),
          ...googleClickProps(body.attribution),
          message: `Callback request${body.reference ? ' for quote ' + body.reference : ''}. Best time: ${body.time}.`,
        },
      }),
    });
    let contactId: string | undefined;
    try { if (res.ok) contactId = (await res.json()).id; } catch { /* keep going */ }
    return { ok: true, contactId };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'unknown' };
  }
}

async function appendCallbackSheet(body: CallbackBody): Promise<{ ok: boolean; error?: string }> {
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (!webhookUrl) return { ok: false, error: 'sheet_not_configured' };
  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        reference: body.reference || '',
        name: body.name,
        phone: body.phone,
        source: 'callback_form',
        callbackTime: body.time,
        smsConsent: body.smsConsent ? 'yes' : 'no',
      }),
    });
    return { ok: res.ok };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'unknown' };
  }
}

export async function POST(req: NextRequest) {
  let body: CallbackBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }
  if (!body.name || !body.phone) {
    return NextResponse.json({ ok: false, error: 'missing_required_fields' }, { status: 400 });
  }

  const [h, s, , auto] = await Promise.allSettled([
    updateHubSpotContact(body),
    appendCallbackSheet(body),
    sendOwnerAlert({
      kind: 'Callback request',
      name: body.name,
      phone: body.phone,
      source: leadSourceFrom(body.attribution),
      details: { 'Best time': body.time, Ref: body.reference },
      idem: `callback-${body.reference || body.phone.replace(/\D/g, '')}-${body.time}`,
    }),
    leadAutoText(body.name, body.phone, !!body.smsConsent),
  ]);

  // Keep the SMS consent answer on the HubSpot contact(s) with this phone. Best effort, never blocks the lead.
  const consentSaved = await saveSmsConsent({ contactId: h.status === 'fulfilled' ? h.value.contactId : undefined, phone: body.phone, consent: !!body.smsConsent, source: 'callback_form' });

  console.log(JSON.stringify({
    event: 'callback_form_submit',
    consentSaved,
    name: body.name,
    phone: body.phone,
    reference: body.reference,
    time: body.time,
    source: leadSourceFrom(body.attribution),
    clickId: Object.keys(googleClickProps(body.attribution)).join(',') || 'none',
    hubspot: h.status === 'fulfilled' ? h.value : { ok: false },
    sheet: s.status === 'fulfilled' ? s.value : { ok: false },
    autoText: auto.status === 'fulfilled' ? auto.value : 'rejected',
  }));

  return NextResponse.json({ ok: true });
}
