'use client';
/* eslint-disable @next/next/no-img-element */

// QR estimator (/scan). Pick a package or build your own, one tap per question, built for a phone held in one hand.
// All numbers and rules live in lib/scan.ts; this file is only the screen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { phoneError } from '@/lib/phone';
import { metaCookies, newEventId, savedAttribution, setUserData, userData } from '@/lib/clientTrack';
import { BUSINESS_PHONE } from '@/lib/site';
import {
  COLLECTIONS, EMPTY_ANSWERS, FLOOR_OPTIONS, SCAN, SIZE_OPTIONS, TIER_CARDS, UNDECIDED,
  answered, areaOf, collection, colorLabel, currentOptions, deltaText, estimate, fromRate, money, normalize, rangeText, rate, startWith, stepsFor,
  type ScanAnswers, type ScanEstimate, type ScanMaterial, type ScanMode, type ScanStep,
} from '@/lib/scan';

type Screen = 'start' | ScanStep;
type Campaign = Partial<Record<'src' | 'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_content', string>>;
type Result = { reference: string; estimate: ScanEstimate; answers: ScanAnswers };

const CITIES = ['Davenport', 'Kissimmee', 'Haines City', 'Winter Haven', 'Lakeland', 'Clermont'];
const RESULT_LABEL = 'Estimated price range, final price at your free in-home measure.';
const TYPICAL_FLIGHT = 13; // steps shown first when someone says they have stairs; they adjust it

type W = Window & { dataLayer?: unknown[]; fbq?: (...args: unknown[]) => void };
const track = (o: Record<string, unknown>) => { try { const w = window as W; (w.dataLayer = w.dataLayer || []).push(o); } catch { /* tracking never blocks the form */ } };

// Campaign tags from the link that was scanned or tapped (?src=yard|meta|google plus UTMs). Kept for the visit.
function readCampaign(): Campaign {
  try {
    const p = new URLSearchParams(window.location.search);
    const o: Campaign = {};
    for (const k of ['src', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const) {
      const v = (p.get(k) || '').trim().slice(0, 80);
      if (v) o[k] = v;
    }
    if (Object.keys(o).length) { sessionStorage.setItem('ndp_scan_src', JSON.stringify(o)); return o; }
    return JSON.parse(sessionStorage.getItem('ndp_scan_src') || '{}') as Campaign;
  } catch { return {}; }
}

const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

function Option({ on, onClick, label, sub, disabled, thumb }: { on: boolean; onClick: () => void; label: string; sub?: string; disabled?: boolean; thumb?: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} disabled={disabled} className={`scan-opt${on ? ' is-on' : ''}`} onClick={onClick}>
      {thumb && <img className="scan-opt-thumb" src={thumb} alt="" width={56} height={56} loading="lazy" decoding="async" />}
      <span className="scan-opt-text">
        <span className="scan-opt-label">{label}</span>
        {sub && <span className="scan-opt-sub">{sub}</span>}
      </span>
      <span className="scan-opt-mark" aria-hidden="true"><Check /></span>
    </button>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="scan-stepper" role="group" aria-label="Number of steps">
      <span className="scan-opt-text">
        <span className="scan-opt-label">How many steps?</span>
        <span className="scan-opt-sub">{money(SCAN.stairs.perStep)} per step, {money(value * SCAN.stairs.perStep)} for {value}</span>
      </span>
      <span className="scan-stepper-ctl">
        <button type="button" aria-label="One step fewer" disabled={value <= 1} onClick={() => onChange(Math.max(1, value - 1))}>−</button>
        <output aria-live="polite">{value}</output>
        <button type="button" aria-label="One step more" disabled={value >= SCAN.maxSteps} onClick={() => onChange(Math.min(SCAN.maxSteps, value + 1))}>+</button>
      </span>
    </div>
  );
}

function Bill({ e }: { e: ScanEstimate }) {
  return (
    <>
      {e.tiers.map((t) => (
        <div className="scan-bill" key={t.key}>
          <div className="scan-bill-head">
            <h3>{t.name}</h3>
            <span>{rangeText(t.low, t.high)}</span>
          </div>
          <ul>
            {t.lines.map((ln) => (
              <li key={ln.label}>
                <span className="scan-bill-what">{ln.label}<small>{ln.detail}</small></span>
                <span className="scan-bill-amt">{rangeText(ln.low, ln.high)}</span>
              </li>
            ))}
          </ul>
          {t.notes.map((n) => <p className="scan-bill-note" key={n}>{n}</p>)}
        </div>
      ))}
    </>
  );
}

export default function ScanForm({ allowUpstairs }: { allowUpstairs: boolean }) {
  const [a, setA] = useState<ScanAnswers>(EMPTY_ANSWERS);
  const [screen, setScreen] = useState<Screen>('start');
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  const [notice, setNotice] = useState('');
  const [allColors, setAllColors] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const campaign = useRef<Campaign>({});

  const e = useMemo(() => estimate(a, allowUpstairs), [a, allowUpstairs]);
  const steps = useMemo(() => stepsFor(a, allowUpstairs), [a, allowUpstairs]);
  const idx = screen === 'start' ? -1 : steps.indexOf(screen);
  const shown = result ? result.estimate : e;
  const pkg = a.mode && a.mode !== 'custom' ? TIER_CARDS.find((t) => t.key === a.mode)! : null;
  const area = areaOf(a);

  useEffect(() => {
    campaign.current = readCampaign();
    track({ event: 'scan_view', scan_src: campaign.current.src || '', utm_campaign: campaign.current.utm_campaign || '', utm_content: campaign.current.utm_content || '' });
    return () => window.clearTimeout(timer.current);
  }, []);

  // After a screen change, put the question at the top and move focus to it (keyboard and screen readers).
  useEffect(() => {
    if (!moved.current) return;
    headRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
    track({ event: 'scan_step_view', scan_step: result ? 'result' : screen, scan_mode: a.mode });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, result]);

  const go = (k: Screen, d: 'fwd' | 'back' = 'fwd') => { window.clearTimeout(timer.current); moved.current = true; setError(null); setDir(d); setScreen(k); };
  const apply = (patch: Partial<ScanAnswers>) => { const n = normalize({ ...a, ...patch }, allowUpstairs); setA(n.a); setNotice(n.notice); return n.a; };
  const advance = (from: Screen, after: ScanAnswers = a) => {
    const list = stepsFor(after, allowUpstairs);
    const i = from === 'start' ? -1 : list.indexOf(from);
    if (from !== 'start' && !answered(after, from as ScanStep)) return; // never move on without an answer
    go(list[Math.min(i + 1, list.length - 1)]);
  };
  // Tap an answer: save it, show it selected for a beat, then slide the next question in.
  const pick = (patch: Partial<ScanAnswers>) => {
    const from = screen;
    const after = apply(patch);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => advance(from, after), 260);
  };
  const back = () => go(idx <= 0 ? 'start' : steps[idx - 1], 'back');
  const begin = (mode: ScanMode) => {
    const n = normalize(startWith(a, mode), allowUpstairs);
    setA(n.a);
    setNotice(n.notice);
    setAllColors(false);
    track({ event: 'scan_start', scan_mode: mode });
    go('place');
  };

  const phoneBad = phone.replace(/\D/g, '').length >= 10 ? phoneError(phone) : null;
  const contactOk = name.trim().length >= 2 && /^\S+@\S+\.\S+$/.test(email.trim()) && !phoneError(phone);

  const submit = async () => {
    if (submitting) return;
    if (!contactOk) { setError(phoneError(phone) && phone.trim() ? phoneError(phone) : 'Please add your name, phone and email.'); return; }
    setSubmitting(true);
    setError(null);
    const eventId = newEventId(); // one id for the browser events and the server event, so each lead counts once
    const c = campaign.current;
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: a, name, phone, email, company_website: hp,
          attribution: { ...(savedAttribution() || {}), ...(c.utm_source ? { utm_source: c.utm_source } : {}), ...(c.utm_medium ? { utm_medium: c.utm_medium } : {}), ...(c.utm_campaign ? { utm_campaign: c.utm_campaign } : {}) },
          campaign: c, metaEventId: eventId, ...metaCookies(), pageUrl: window.location.href.slice(0, 500),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Something went wrong. Please try again.');
      const est: ScanEstimate = json.estimate || e;
      moved.current = true;
      setResult({ reference: json.reference || '', estimate: est, answers: a });

      // Same lead event as the main quote form (Google Analytics and Google Ads read it through the tag manager), plus the Meta Pixel.
      const zip = (a.place.match(/\b\d{5}\b/) || [''])[0];
      const ud = userData({ email, phone, name, zip });
      setUserData(ud);
      track({
        event: 'ndp_lead_submit', form_name: 'scan_form', form_location: 'scan_page', lead_scope: 'lvp-supplied', event_id: eventId, meta_event_id: eventId,
        scan_src: c.src || '', utm_source: c.utm_source || '', utm_campaign: c.utm_campaign || '', utm_content: c.utm_content || '', user_data: ud,
      });
      track({ event: 'scan_form_submit', event_id: eventId, scan_mode: a.mode, sqft_low: est.sfLow, sqft_high: est.sfHigh, quote_low: est.low, quote_high: est.high, tier: est.lit.join(','), plank: a.material });
      try { (window as W).fbq?.('track', 'Lead', { content_name: 'scan_form', content_category: 'lvp-supplied', value: Math.round((est.low + est.high) / 2), currency: 'USD' }, { eventID: eventId }); } catch { /* ignore */ }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const restart = () => { setResult(null); setA(EMPTY_ANSWERS); setNotice(''); setAllColors(false); go('start', 'back'); };

  // ---- One line under the squares that says what the lights mean right now.
  const litNames = shown.lit.map((k) => TIER_CARDS.find((t) => t.key === k)!.name);
  const status = notice
    || (pkg
      ? `${pkg.name} package${a.color ? `, ${colorLabel(a.material, a.color)}` : ''}`
      : shown.entryReason
        ? `Entry is out. ${shown.entryReason}`
        : a.material
          ? `${collection(a.material).name} comes with ${litNames.join(' or ')}.`
          : 'All three packages fit so far.');
  const alert = !!notice || (!pkg && !!shown.entryReason);

  // ---- Colors: the chosen plank's own colors first; "See all colors" opens every collection with its price change.
  const current = fromRate(a, allowUpstairs);
  const samePrice = (m: ScanMaterial) => { const r = fromRate(a, allowUpstairs, m); return r !== null && current !== null && Math.abs(r - current) < 0.005; };
  const homeGroups = COLLECTIONS.filter((c) => c.slug === a.material || (a.mode === 'premium' && samePrice(c.slug)));
  // All colors: the current plank first, then the others that fit this job, then any that do not.
  const rank = (m: ScanMaterial) => (m === a.material ? 0 : fromRate(a, allowUpstairs, m) === null ? 2 : 1);
  const groups = allColors ? [...COLLECTIONS].sort((x, y) => rank(x.slug) - rank(y.slug)) : homeGroups;
  const chosenColor = a.material && a.color && a.color !== UNDECIDED ? collection(a.material).colors.find((k) => k.slug === a.color) : undefined;

  const lfLow = Math.round(area.low * SCAN.baseboard.lfPerSf);
  const lfHigh = Math.round(area.high * SCAN.baseboard.lfPerSf);
  const lfText = area.low ? `About ${lfLow === lfHigh ? lfLow.toLocaleString('en-US') : `${lfLow.toLocaleString('en-US')} to ${lfHigh.toLocaleString('en-US')}`} linear ft for your size, estimated.` : '';
  const stairsOk = a.stairs !== 'yes' || a.steps > 0;

  const onFormSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (screen === 'contact') submit();
    else if (screen !== 'start') advance(screen);
  };

  return (
    <div className="scan-app">
      {screen === 'start' && !result ? (
        /* ---- Start: the three packages side by side, plus build your own ---- */
        <section className="scan-start" data-dir={dir}>
          <h1 className="scan-title" ref={headRef} tabIndex={-1}>New LVP floors. See your price range in a minute.</h1>
          <p className="scan-lede">Pick a package or build your own. Supplied and installed by New Design Pro.</p>
          <ul className="scan-cards">
            {TIER_CARDS.map((t) => (
              <li key={t.key} className="scan-card">
                <img className="scan-card-swatch" src={t.swatch} alt={`${t.swatchName} plank`} width={400} height={400} decoding="async" />
                <h2 className="scan-card-name">{t.name}</h2>
                <p className="scan-card-price">{rate(t.price)}<span>per sq ft</span></p>
                <ul className="scan-card-inc">{t.includes.map((i) => <li key={i}>{i}</li>)}</ul>
                <button type="button" className="scan-card-btn" aria-label={`Choose the ${t.name} package`} onClick={() => begin(t.key)}>Choose this package</button>
              </li>
            ))}
          </ul>
          <button type="button" className="scan-own" onClick={() => begin('custom')}>
            <span className="scan-opt-text">
              <span className="scan-opt-label">Build your own</span>
              <span className="scan-opt-sub">One question at a time. The packages light up to match.</span>
            </span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
          <p className="scan-fine">Prices are per square foot, supplied and installed, plus material tax. This is an estimate. The final price is set at your free in-home measure.</p>
        </section>
      ) : (
        <>
          {/* ---- The three packages, pinned above the questions. They light or dim as answers come in. ---- */}
          <section className="scan-tiers" aria-label="Flooring packages">
            <ul className="scan-tier-row">
              {TIER_CARDS.map((t) => {
                const lit = shown.lit.includes(t.key);
                return (
                  <li key={t.key} className={`scan-tier ${lit ? 'is-lit' : pkg ? 'is-dim' : 'is-dim is-out'}`}>
                    <span className="scan-tier-swatch" style={{ backgroundImage: `url(${t.swatch})` }} aria-hidden="true" />
                    <span className="scan-tier-name">{t.name}</span>
                    <span className="scan-tier-price"><span className="scan-tier-num">{rate(shown.rates[t.key] ?? t.price)}</span><span className="scan-tier-unit"> /sq ft</span></span>
                    <span className="scan-sr">{lit ? 'In your range.' : pkg ? 'Not selected.' : 'Not in your range.'}</span>
                  </li>
                );
              })}
            </ul>
            {!result && (
              <>
                <p className={`scan-status${alert ? ' is-alert' : ''}`} aria-live="polite">{status}</p>
                <div className="scan-progress" role="progressbar" aria-label={`Question ${idx + 1} of ${steps.length}`} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={idx + 1}>
                  <span style={{ transform: `scaleX(${(idx + 1) / steps.length})` }} />
                </div>
              </>
            )}
          </section>

          <div className="scan-stage">
            {result ? (
              /* ---- Result ---- */
              <section className="scan-step scan-result" key="result" data-dir="fwd">
                <p className="scan-result-label">{RESULT_LABEL}</p>
                <h2 className="scan-result-price" ref={headRef} tabIndex={-1}>{rangeText(result.estimate.low, result.estimate.high)}</h2>
                <p className="scan-result-sent">Emailed to {email.trim()}. Daniel will call you to set up your free in-home measure.</p>
                {result.answers.material && (
                  <p className="scan-chosen">
                    {chosenColor && <img src={chosenColor.img} alt="" width={56} height={56} loading="lazy" decoding="async" />}
                    <span>{colorLabel(result.answers.material, result.answers.color)}</span>
                  </p>
                )}
                <Bill e={result.estimate} />
                <a className="scan-btn" href={`tel:${BUSINESS_PHONE.e164}`} onClick={() => track({ event: 'phone_click', click_location: 'scan_result' })}>Call Daniel now</a>
                <p className="scan-fine">Reference {result.reference}. This is an estimate, not a quote.</p>
                <button type="button" className="scan-link scan-restart" onClick={restart}>Start over</button>
              </section>
            ) : (
              <form className="scan-step" key={screen} data-dir={dir} onSubmit={onFormSubmit} noValidate>
                <button type="button" className="scan-back" onClick={back}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
                  Back
                </button>

                {screen === 'place' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Where is the home?</h2>
                    <label className="scan-field">
                      <span>ZIP code or city</span>
                      <input
                        name="postal-code" autoComplete="postal-code" inputMode="text" enterKeyHint="next" maxLength={60} placeholder="33837"
                        value={CITIES.includes(a.place) ? '' : a.place}
                        onChange={(ev) => { const v = ev.target.value; if (/^\d{5}$/.test(v.trim()) && v.trim() !== a.place.trim()) pick({ place: v.trim() }); else { window.clearTimeout(timer.current); apply({ place: v }); } }}
                      />
                    </label>
                    {!CITIES.includes(a.place) && a.place.trim() !== '' && <button type="submit" className="scan-btn" disabled={!answered(a, 'place')}>Continue</button>}
                    <div className="scan-grid" role="radiogroup" aria-label="City">
                      {CITIES.map((c) => <Option key={c} label={c} on={a.place === c} onClick={() => pick({ place: c })} />)}
                    </div>
                  </>
                )}

                {screen === 'size' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>How much floor?</h2>
                    <div className="scan-list" role="radiogroup" aria-label="Size">
                      {SIZE_OPTIONS.map((o) => (
                        <Option key={o.v} label={o.label} sub={o.sub} on={a.size === o.v} onClick={() => (o.v === 'exact' ? apply({ size: 'exact' }) : pick({ size: o.v }))} />
                      ))}
                    </div>
                    {a.size === 'exact' && (
                      <>
                        <label className="scan-field">
                          <span>Square feet</span>
                          <input name="sqft" inputMode="numeric" pattern="[0-9]*" autoComplete="off" enterKeyHint="next" placeholder="1200" value={a.sqft} onChange={(ev) => apply({ sqft: ev.target.value.replace(/\D/g, '').slice(0, 5) })} autoFocus />
                        </label>
                        <button type="submit" className="scan-btn" disabled={!answered(a, 'size')}>Continue</button>
                      </>
                    )}
                  </>
                )}

                {screen === 'floor' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Which floor of the home?</h2>
                    <div className="scan-list" role="radiogroup" aria-label="Floor">
                      {FLOOR_OPTIONS.map((o) => <Option key={o.v} label={o.label} on={a.floor === o.v} onClick={() => pick({ floor: o.v })} />)}
                    </div>
                  </>
                )}

                {screen === 'current' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>What is on the floor now?</h2>
                    <div className="scan-list" role="radiogroup" aria-label="Current flooring">
                      {currentOptions(a.floor).map((o) => <Option key={o.v} label={o.label} sub={o.sub} on={a.current === o.v} onClick={() => pick({ current: o.v })} />)}
                    </div>
                  </>
                )}

                {screen === 'tile' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Keep the tile or remove it?</h2>
                    <div className="scan-list" role="radiogroup" aria-label="Tile">
                      <Option label="Keep the tile and install over it" sub="Entry stays available" on={a.tile === 'keep'} onClick={() => pick({ tile: 'keep' })} />
                      <Option label="Remove the tile" sub={`Adds tile removal at ${rate(SCAN.tileRemoval.perSf)} per sq ft`} on={a.tile === 'remove'} onClick={() => pick({ tile: 'remove' })} />
                    </div>
                  </>
                )}

                {screen === 'material' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Which plank?</h2>
                    <div className="scan-list" role="radiogroup" aria-label="Plank">
                      {COLLECTIONS.map((c) => {
                        const r = fromRate(a, allowUpstairs, c.slug);
                        return (
                          <Option
                            key={c.slug} thumb={c.colors[0].img} label={c.name} disabled={r === null}
                            sub={r === null ? shown.entryReason || 'Not for this job.' : `${c.wear} wear layer. From ${rate(r)} per sq ft`}
                            on={a.material === c.slug} onClick={() => pick(a.material === c.slug ? {} : { material: c.slug, color: '' })}
                          />
                        );
                      })}
                    </div>
                  </>
                )}

                {screen === 'color' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Pick a color</h2>
                    <Option label="Not sure yet" sub="Daniel brings samples to the measure" on={a.color === UNDECIDED} onClick={() => pick({ color: UNDECIDED })} />
                    <button type="button" className="scan-link scan-all" aria-expanded={allColors} onClick={() => setAllColors(!allColors)}>
                      {allColors ? `Show only ${homeGroups.map((g) => g.name).join(' and ')}` : 'See all colors'}
                    </button>
                    {groups.map((g) => {
                      const r = fromRate(a, allowUpstairs, g.slug);
                      const tag = r === null ? 'Not for this job' : current === null ? `${rate(r)} /sq ft` : deltaText(r - current);
                      return (
                        <div className="scan-colors" key={g.slug}>
                          <h3 className="scan-colors-head"><span>{g.name}</span>{(allColors || homeGroups.length > 1) && <span className={r === null ? 'is-off' : ''}>{tag}</span>}</h3>
                          <div className="scan-swatches" role="radiogroup" aria-label={`${g.name} colors`}>
                            {g.colors.map((k) => {
                              const on = a.material === g.slug && a.color === k.slug;
                              return (
                                <button key={k.slug} type="button" role="radio" aria-checked={on} disabled={r === null} className={`scan-sw${on ? ' is-on' : ''}`} onClick={() => pick({ material: g.slug, color: k.slug })}>
                                  <span className="scan-sw-img" style={{ backgroundColor: k.chip }}>
                                    <img src={k.img} alt="" width={200} height={200} loading="lazy" decoding="async" />
                                    {on && <span className="scan-sw-mark"><Check /></span>}
                                  </span>
                                  <span className="scan-sw-name">{k.name}</span>
                                  {allColors && <span className="scan-sw-tag">{g.name}<br /><b>{tag}</b></span>}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}

                {screen === 'baseboard' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>New baseboard?</h2>
                    <p className="scan-lede">Entry comes with quarter round.{shown.lit.length > 1 ? ' Standard and Premium already include new baseboard.' : ''}</p>
                    <div className="scan-list" role="radiogroup" aria-label="New baseboard">
                      <Option label="Keep my baseboard" sub="Quarter round included" on={a.baseboard === 'no'} onClick={() => pick({ baseboard: 'no' })} />
                      <Option label="Add new baseboard" sub={`${rate(SCAN.baseboard.perLf)} per linear ft. ${lfText}`} on={a.baseboard === 'yes'} onClick={() => pick({ baseboard: 'yes' })} />
                    </div>
                  </>
                )}

                {screen === 'stairs' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Any stairs getting new flooring?</h2>
                    <div className="scan-list" role="radiogroup" aria-label="Stairs">
                      <Option label="No stairs" on={a.stairs === 'none'} onClick={() => pick({ stairs: 'none' })} />
                      <Option label="Yes, stairs too" sub={`${money(SCAN.stairs.perStep)} per step`} on={a.stairs === 'yes'} onClick={() => apply({ stairs: 'yes', steps: a.steps || TYPICAL_FLIGHT })} />
                    </div>
                    {a.stairs === 'yes' && (
                      <>
                        <Stepper value={a.steps} onChange={(n) => apply({ steps: n })} />
                        <button type="submit" className="scan-btn">Continue</button>
                      </>
                    )}
                  </>
                )}

                {screen === 'options' && pkg && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Your {pkg.name} package</h2>
                    <p className="scan-lede">Filled in for you. Change anything.</p>
                    <div className="scan-row">
                      {chosenColor && <img className="scan-opt-thumb" src={chosenColor.img} alt="" width={56} height={56} loading="lazy" decoding="async" />}
                      <span className="scan-opt-text">
                        <span className="scan-opt-label">{chosenColor ? colorLabel(a.material, a.color) : a.material ? collection(a.material).name : ''}</span>
                        <span className="scan-opt-sub">{chosenColor ? '' : 'Color to choose at the measure. '}{rate(shown.rates[pkg.key] ?? pkg.price)} per sq ft, supplied and installed</span>
                      </span>
                      <button type="button" className="scan-link" onClick={() => { setAllColors(true); go('color', 'back'); }}>Change</button>
                    </div>
                    <div className="scan-row scan-row-plain">
                      <span className="scan-opt-text">
                        <span className="scan-opt-label">Included</span>
                        <span className="scan-opt-sub">{pkg.includes.slice(1).join(', ')}</span>
                      </span>
                    </div>
                    {pkg.key === 'entry' && (
                      <label className="scan-toggle">
                        <span className="scan-opt-text">
                          <span className="scan-opt-label">Add new baseboard</span>
                          <span className="scan-opt-sub">{rate(SCAN.baseboard.perLf)} per linear ft. {lfText}</span>
                        </span>
                        <input type="checkbox" checked={a.baseboard === 'yes'} onChange={(ev) => apply({ baseboard: ev.target.checked ? 'yes' : 'no' })} />
                        <span className="scan-switch" aria-hidden="true" />
                      </label>
                    )}
                    <label className="scan-toggle">
                      <span className="scan-opt-text">
                        <span className="scan-opt-label">Add stairs</span>
                        <span className="scan-opt-sub">{money(SCAN.stairs.perStep)} per step</span>
                      </span>
                      <input type="checkbox" checked={a.stairs === 'yes'} onChange={(ev) => apply(ev.target.checked ? { stairs: 'yes', steps: a.steps || TYPICAL_FLIGHT } : { stairs: 'none', steps: 0 })} />
                      <span className="scan-switch" aria-hidden="true" />
                    </label>
                    {a.stairs === 'yes' && <Stepper value={a.steps} onChange={(n) => apply({ steps: n })} />}
                    <button type="submit" className="scan-btn" disabled={!stairsOk}>Continue</button>
                  </>
                )}

                {screen === 'contact' && (
                  <>
                    <h2 className="scan-q" ref={headRef} tabIndex={-1}>Where should we send your price range?</h2>
                    <label className="scan-field">
                      <span>Name</span>
                      <input name="name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" maxLength={80} value={name} onChange={(ev) => setName(ev.target.value)} required />
                    </label>
                    <label className="scan-field">
                      <span>Phone</span>
                      <input name="tel" type="tel" autoComplete="tel" inputMode="tel" enterKeyHint="next" maxLength={30} value={phone} onChange={(ev) => setPhone(ev.target.value)} aria-invalid={!!phoneBad} aria-describedby={phoneBad ? 'scan-phone-err' : undefined} required />
                      {phoneBad && <span className="scan-err" id="scan-phone-err">{phoneBad}</span>}
                    </label>
                    <label className="scan-field">
                      <span>Email</span>
                      <input name="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" enterKeyHint="send" maxLength={120} value={email} onChange={(ev) => setEmail(ev.target.value)} required />
                    </label>
                    {/* Hidden from people; only automated form fillers type here. */}
                    <div className="scan-hp" aria-hidden="true">
                      <label>Company website<input name="company_website" tabIndex={-1} autoComplete="off" value={hp} onChange={(ev) => setHp(ev.target.value)} /></label>
                    </div>
                    <button type="submit" className="scan-btn" disabled={submitting} aria-busy={submitting}>{submitting ? 'One moment' : 'Show my price range'}</button>
                    <p className="scan-fine">We email your range and Daniel calls to set up the free in-home measure. <a href="/privacy">Privacy Policy</a></p>
                  </>
                )}

                {error && error !== phoneBad && <p className="scan-err scan-err-block" role="alert">{error}</p>}
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
