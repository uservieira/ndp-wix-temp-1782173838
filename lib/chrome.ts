// Shared HTML-string chrome for the string-rendered pages (header nav pieces,
// global footer, service-area links). React wrappers live in components/.
import { geoCityHtml } from '@/lib/geo';
import { CITY_LINKS, type Faq } from '@/data/cities';
import { REVIEWS, STRIP_REVIEWS } from '@/data/reviews';
import { BUSINESS, BUSINESS_PHONE, CLAIMS, HOURS, MEASURE_CTA } from '@/lib/site';

export function serviceAreasHtml(variant: 'section' | 'footer' = 'section'): string {
  const items = CITY_LINKS.map(
    (c) => `<li><a href="${c.path}">${c.anchor}</a></li>`,
  ).join('');
  if (variant === 'footer') {
    return `<div class="footer-areas"><h4>Service areas</h4><ul class="footer-areas-list">${items}</ul></div>`;
  }
  return `<section id="service-areas" class="service-areas" aria-labelledby="service-areas-title">
  <div class="section-inner">
    <span class="eyebrow">Service areas</span>
    <h2 class="section-title" id="service-areas-title">Local LVP and tile crews, <em>close to home</em>.</h2>
    <p class="sa-lead">Serving ${geoCityHtml()} and surrounding areas. Cities we work in include Orlando, Kissimmee, Clermont, Haines City, Winter Haven and Lakeland. Pick your city for local pricing, ZIP codes, and the questions homeowners there ask us most. Need tile? See <a href="/tile">tile installation</a>, or read our <a href="/reviews">Google reviews</a>.</p>
    <ul class="sa-grid">${CITY_LINKS.map((c) => `<li><a class="sa-link" href="${c.path}"><span class="sa-name">${c.anchor}</span><span class="sa-county">${c.name}, FL · ${c.county}</span></a></li>`).join('')}</ul>
  </div>
</section>`;
}

// Header used by the blog-style pages (city pages, blog posts).
export function cityHeaderHtml(): string {
  return `<header class="site-header">
  <a class="brand-mark" href="/" aria-label="New Design Pro home">
    <svg class="logo-mark" viewBox="297 191 943 414" width="91" height="40" aria-hidden="true" focusable="false"><path fill="currentColor" d="M317.0 436.0V191.0H393.9L534.9 340.1H499.3V191.0H590.4V436.0H513.5L372.5 286.9H408.1V436.0ZM627.7 436.0V191.0H764.4Q810.7 191.0 846.0 205.9Q881.3 220.8 901.1 248.1Q920.9 275.4 920.9 313.5Q920.9 351.3 901.1 378.8Q881.3 406.2 846.0 421.1Q810.7 436.0 764.4 436.0ZM721.2 371.6H760.4Q780.2 371.6 795.1 365.0Q809.9 358.3 818.3 345.2Q826.6 332.1 826.6 313.5Q826.6 294.6 818.3 281.7Q809.9 268.7 795.1 262.1Q780.2 255.4 760.4 255.4H721.2ZM947.1 436.0V191.0H1080.6Q1119.4 191.0 1147.8 202.2Q1176.1 213.4 1191.5 234.2Q1207.0 255.1 1207.0 283.4Q1207.0 311.8 1191.5 332.4Q1176.1 353.1 1147.8 364.4Q1119.4 375.8 1080.6 375.8H999.0L1040.6 340.4V436.0ZM1040.6 349.6 999.0 312.1H1074.6Q1094.1 312.1 1103.4 304.4Q1112.7 296.7 1112.7 283.4Q1112.7 270.1 1103.4 262.4Q1094.1 254.7 1074.6 254.7H999.0L1040.6 217.2Z"/><path fill="#DA5626" d="M328,461 L763.7,461 L735.7,527 L300,527 ZM772.7,461 L1038,461 L1010,527 L744.7,527 ZM445,538 L679.0,538 L651.0,605 L417,605 ZM688.0,538 L1240,538 L1212,605 L660.0,605 Z"/></svg>
    <span><span class="brand-name">New Design Pro</span><span class="brand-sub">Flooring &amp; Remodeling</span></span>
  </a>
  <input type="checkbox" id="nav-toggle" class="nav-toggle" aria-hidden="true" />
  <label class="nav-backdrop" for="nav-toggle" aria-hidden="true"></label>
  <label class="nav-burger" for="nav-toggle"><span class="sr-only">Toggle menu</span>
    <svg class="icon-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="7" x2="21" y2="7"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="17" x2="21" y2="17"/></svg>
    <svg class="icon-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>
  </label>
  <nav class="nav-links" aria-label="Primary">
    <a href="/#top">Home</a>
    <a href="/#lvp-pricing">Flooring</a>
    <a href="/tile">Tile</a>
    <a href="/reviews">Reviews</a>
    <a class="nav-refer" href="/refer">Refer &amp; Earn</a>
    <a href="/about">About</a>
    <a href="/#contact">Contact</a>
  </nav>
  <div class="nav-right">
    <a class="cta-phone" href="tel:${BUSINESS_PHONE.e164}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
      <span class="cta-label" data-phone-display="${BUSINESS_PHONE.display}" data-phone-short="${BUSINESS_PHONE.short}">Call ${BUSINESS_PHONE.display}</span>
    </a>
  </div>
</header>`;
}

const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Visible FAQ block for homepage-style pages (uses existing section tokens).
export function faqSectionHtml(id: string, eyebrow: string, titleHtml: string, faqs: Faq[]): string {
  return `<section id="${id}" class="faq-section" aria-labelledby="${id}-title">
  <div class="section-inner">
    <span class="eyebrow">${escHtml(eyebrow)}</span>
    <h2 class="section-title" id="${id}-title">${titleHtml}</h2>
    <div class="faq-list">${faqs
      .map((f) => `<details${f.lang ? ` lang="${f.lang}"` : ''}><summary>${escHtml(f.q)}</summary><p>${escHtml(f.a)}</p></details>`)
      .join('')}</div>
  </div>
</section>`;
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function reviewCardHtml(r: (typeof REVIEWS)[number], withGoogleLink = false): string {
  const stars = '★'.repeat(r.rating);
  return `<div class="review-card">
        <div class="stars-inline" role="img" aria-label="${r.rating} out of 5 stars">${stars}</div>
        <blockquote>“${escHtml(r.text)}”</blockquote>
        <div class="author"><div class="avatar" aria-hidden="true">${escHtml(r.author.charAt(0))}</div><div><strong>${escHtml(r.author)}</strong><br/>${r.source} review · ${fmtDate(r.date)}${withGoogleLink ? ` · <a href="${BUSINESS.gbpUrl}" target="_blank" rel="noopener">Read on Google</a>` : ''}</div></div>
      </div>`;
}

// Real-review strip (homepage, /tile, every city page). Source: data/reviews.ts.
// Official BBB dynamic seals (code from the BBB business portal, BBB ID 235983416).
// BBB rules: use only as provided, always linked to the BBB profile. Image updates with the rating.
export const BBB_PROFILE_URL = 'https://www.bbb.org/us/fl/davenport/profile/flooring-contractors/new-design-pro-0733-235983416/#sealclick';
export function bbbSealHtml(variant: 'light' | 'dark' = 'light'): string {
  const img = variant === 'dark' ? '/assets/bbb-seal-h-white.png' : '/assets/bbb-seal-h.png';
  return `<a class="bbb-seal" href="${BBB_PROFILE_URL}" target="_blank" rel="nofollow"><img src="${img}" width="600" height="214" style="border: 0;" alt="New Design Pro BBB Business Review" loading="lazy" /></a>`;
}

export function bbbTrustHtml(): string {
  return `<div class="bbb-trust">${bbbSealHtml('light')}<p><strong>BBB Accredited since October 2026.</strong> <a href="${BBB_PROFILE_URL}" target="_blank" rel="nofollow">Check our BBB Business Review</a></p></div>`;
}

export function bbbFloatHtml(): string {
  return `<a class="bbb-float" href="${BBB_PROFILE_URL}" target="_blank" rel="nofollow" aria-label="New Design Pro BBB Business Review"><img src="/assets/bbb-seal-v.png" width="240" height="356" alt="New Design Pro BBB Business Review" /></a>`;
}

export function reviewStripHtml(opts: { eyebrow?: string; title?: string } = {}): string {
  return `<section id="reviews" class="review-strip" aria-labelledby="reviews-title">
  <div class="section-inner">
    <span class="eyebrow">${opts.eyebrow ?? 'Google reviews'}</span>
    <h2 class="section-title" id="reviews-title">${opts.title ?? 'Words from <em>real jobs</em>.'}</h2>
    <div class="review-grid">
      ${STRIP_REVIEWS.map((r) => reviewCardHtml(r)).join('\n      ')}
    </div>
    <div class="review-cta">
      <a class="btn btn-ghost" href="${BUSINESS.gbpUrl}" target="_blank" rel="noopener">Read our reviews on Google</a>
      <a class="btn btn-primary" href="/review" data-ga-event="review_cta_click">Leave a review</a>
    </div>
    <div class="review-bbb">${bbbSealHtml('light')}</div>
  </div>
</section>`;
}

export function hoursHtml(): string {
  return HOURS.map((h) => `<li><span>${h.label}</span><span>${h.text}</span></li>`).join('');
}

const SOCIAL_HTML = `<div class="footer-social">
        <a href="https://www.instagram.com/newdesign.pro" target="_blank" rel="noopener" aria-label="Instagram">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
        </a>
        <a href="https://www.facebook.com/newdesign.pro" target="_blank" rel="noopener" aria-label="Facebook">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
        </a>
        <a href="https://www.youtube.com/@newdesignpro" target="_blank" rel="noopener" aria-label="YouTube">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>
        </a>
      </div>`;

// Global footer used by every string-rendered page (and React pages via <SiteFooter />).
export function siteFooterHtml(): string {
  const year = new Date().getFullYear();
  return `${bbbFloatHtml()}
<footer class="site-footer" id="footer">
  <div class="footer-grid">
    <div class="footer-col">
      <div class="footer-brand-name">${BUSINESS.name}</div>
      <p>LVP &middot; Tile &middot; Remodeling. ${BUSINESS.baseLine}.</p>
      <div class="footer-bbb">${bbbSealHtml('dark')}</div>
    </div>

    <div class="footer-col">
      <h4>Menu</h4>
      <ul class="footer-menu">
        <li><a href="/">Home</a></li>
        <li><a href="/#lvp-pricing">LVP flooring</a></li>
        <li><a href="/tile">Tile</a></li>
        <li><a href="/reviews">Reviews</a></li>
        <li><a href="/projects">Projects</a></li>
        <li><a href="/refer">Refer &amp; Earn</a></li>
        <li><a href="/about">About</a></li>
        <li><a href="/blog">Blog</a></li>
        <li><a href="/warranty">Written warranty</a></li>
        <li><a href="/no-surprise-charges">No surprise charges</a></li>
        <li><a href="/in-home-showroom">In-Home Showroom</a></li>
        <li><a href="${MEASURE_CTA.href}">${MEASURE_CTA.label}</a></li>
      </ul>
    </div>

    <div class="footer-col footer-nap">
      <h4>Contact</h4>
      <ul class="footer-contact-list">
        <li><strong class="footer-nap-name">${BUSINESS.name}</strong></li>
        <li><a href="tel:${BUSINESS_PHONE.e164}">${BUSINESS_PHONE.display}</a></li>
        <li><a href="mailto:${BUSINESS.email}">${BUSINESS.email}</a></li>
        <li><span>Based in Davenport, FL</span></li>
        <li><span>Serving ${geoCityHtml()} and surrounding areas</span></li>
      </ul>
      ${SOCIAL_HTML}
      <h4 class="footer-hours-title">Hours</h4>
      <ul class="footer-hours">${hoursHtml()}</ul>
    </div>
  </div>

  ${serviceAreasHtml('footer')}

  <div class="footer-legal">
    © <span id="year">${year}</span> ${BUSINESS.name} · ${BUSINESS.legalName} (LLC since 2024) · ${CLAIMS.insuranceText} · <a href="tel:${BUSINESS_PHONE.e164}">${BUSINESS_PHONE.display}</a>
    · <a href="/privacy">Privacy</a>
    · <a href="/terms">Terms</a>
  </div>
</footer>`;
}
