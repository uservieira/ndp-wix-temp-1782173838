'use client';

// Sticky action bar for phones: Call, Text, and the free in-home measure button.
// Hides itself whenever a form, the quote CTA, or the footer is on screen, so it never covers them.
// Also flags <html> once the visitor is past the first screen (CSS uses it to tuck the floating BBB seal away).
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { BUSINESS_PHONE, MEASURE_CTA } from '@/lib/site';

const EXCLUDED = ['/form', '/scan', '/callback', '/quote-thank-you', '/review', '/quote-follow-ups'];
const AVOID = 'footer.site-footer, #contact, form:not(.promo-pop form), .post-cta, .form-page';

const PHONE_ICON = 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z';
const TEXT_ICON = 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z';

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" width="18" height="18">
      <path d={d} />
    </svg>
  );
}

export default function MobileCallBar() {
  const pathname = usePathname() || '/';
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(false);
    if (typeof IntersectionObserver === 'undefined') return;
    const onScreen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
      setHidden(onScreen.size > 0);
    });
    // Page HTML is injected, so wait a tick for it to exist.
    const t = window.setTimeout(() => document.querySelectorAll(AVOID).forEach((el) => io.observe(el)), 50);
    return () => {
      window.clearTimeout(t);
      io.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    const update = () => {
      raf = 0;
      root.classList.toggle('past-first-screen', window.scrollY > window.innerHeight * 0.6);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
      root.classList.remove('past-first-screen');
    };
  }, [pathname]);

  if (EXCLUDED.includes(pathname)) return null;

  const push = (event: string, extra: Record<string, string> = {}) => () => {
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event, click_location: 'mobile_call_bar', page_path: pathname, ...extra });
  };
  const tab = hidden ? -1 : undefined;

  return (
    <div className={`mobile-callbar${hidden ? ' is-hidden' : ''}`} aria-hidden={hidden ? 'true' : undefined}>
      <a className="mobile-callbar-btn is-quiet" href={`tel:${BUSINESS_PHONE.e164}`} onClick={push('ndp_call_click', { phone_number: BUSINESS_PHONE.e164 })} tabIndex={tab} data-call-bar="1" aria-label={`Call ${BUSINESS_PHONE.display}`}>
        <Icon d={PHONE_ICON} />
        <span>Call</span>
      </a>
      <a className="mobile-callbar-btn is-quiet" href={`sms:${BUSINESS_PHONE.e164}`} onClick={push('ndp_text_click', { phone_number: BUSINESS_PHONE.e164 })} tabIndex={tab} aria-label={`Text ${BUSINESS_PHONE.display}`}>
        <Icon d={TEXT_ICON} />
        <span>Text</span>
      </a>
      <a className="mobile-callbar-btn is-main" href={MEASURE_CTA.href} onClick={push('ndp_measure_click')} tabIndex={tab}>
        <span>{MEASURE_CTA.label}</span>
      </a>
    </div>
  );
}
