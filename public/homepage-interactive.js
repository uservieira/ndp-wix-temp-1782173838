
  // Year
  var _y = document.getElementById('year'); if (_y) _y.textContent = new Date().getFullYear();

  // Services tabs (v21)
  (function() {
    var tabs = document.querySelectorAll('.svc-tab');
    var panels = document.querySelectorAll('.svc-panel');
    if (!tabs.length || !panels.length) return;
    function activate(target) {
      tabs.forEach(function(t) {
        var on = t.getAttribute('data-target') === target;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      panels.forEach(function(p) {
        var on = p.id === target;
        p.classList.toggle('is-active', on);
        if (on) { p.removeAttribute('hidden'); } else { p.setAttribute('hidden', ''); }
      });
    }
    tabs.forEach(function(t) {
      t.addEventListener('click', function() { activate(t.getAttribute('data-target')); });
    });
  })();

  // Services dots — derive step from actual first-card width so count and progress match reality
  (function() {
    var track = document.getElementById('services-track');
    var dotsWrap = document.getElementById('services-dots');
    if (!track || !dotsWrap) return;
    var cards = track.querySelectorAll('.service-card');
    if (!cards.length) return;
    dotsWrap.innerHTML = '';
    for (var i = 0; i < cards.length; i++) {
      var d = document.createElement('span');
      if (i === 0) d.className = 'active';
      d.setAttribute('data-idx', String(i));
      dotsWrap.appendChild(d);
    }
    var dots = dotsWrap.querySelectorAll('span');
    function step() {
      var first = cards[0];
      var second = cards[1];
      if (second) return second.offsetLeft - first.offsetLeft;
      return first.getBoundingClientRect().width + 16;
    }
    function updateDot() {
      var s = step();
      if (s <= 0) return;
      var idx = Math.round(track.scrollLeft / s);
      idx = Math.max(0, Math.min(dots.length - 1, idx));
      dots.forEach(function(d, i) { d.classList.toggle('active', i === idx); });
    }
    track.addEventListener('scroll', updateDot, { passive: true });
    window.addEventListener('resize', updateDot);
    dots.forEach(function(d) {
      d.addEventListener('click', function() {
        var i = parseInt(d.getAttribute('data-idx'), 10) || 0;
        track.scrollTo({ left: i * step(), behavior: 'smooth' });
      });
    });
  })();

  // Close mobile menu when a nav link is tapped, and scroll after close
  (function() {
    var toggle = document.getElementById('nav-toggle');
    if (!toggle) return;

    function closeMenu() {
      toggle.checked = false;
      // Clear any focus so :focus-within on dropdown releases
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      document.querySelectorAll('.nav-dd.is-open').forEach(function(dd){
        dd.classList.remove('is-open');
        var t = dd.querySelector('.nav-dd-trigger');
        if (t) t.setAttribute('aria-expanded', 'false');
      });
    }

    function smoothScrollTo(hash) {
      if (!hash || hash === '#') return;
      var el = document.querySelector(hash);
      if (!el) return;
      var y = el.getBoundingClientRect().top + window.pageYOffset - 64;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }

    // Global anchor smooth-scroll for ALL in-page anchor links (hero CTAs, tier CTAs, etc.)
    // This runs BEFORE the nav-specific handler and only fires for anchor links outside the nav.
    document.addEventListener('click', function(e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      // Skip nav links - they have their own handler that closes the menu too
      if (a.closest('.nav-links, .nav-dd-menu')) return;
      var href = a.getAttribute('href');
      if (!href || href === '#' || href.length < 2) return;
      var openTile = a.getAttribute('data-open-tile') === '1';
      var openLvp = a.getAttribute('data-open-lvp') === '1';
      var target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      if (openTile) {
        var tileTab = document.querySelector('[data-target="tiers-tile"]');
        if (tileTab) tileTab.click();
      } else if (openLvp) {
        var lvpTab = document.querySelector('[data-target="tiers-lvp"]');
        if (lvpTab) lvpTab.click();
      }
      smoothScrollTo(href);
      if (history.replaceState) history.replaceState(null, '', href);
    }, false);

    // Handle all mobile menu link taps: close menu first, then act
    document.querySelectorAll('.nav-links a, .nav-dd-menu a').forEach(function(a) {
      a.addEventListener('click', function(e) {
        var href = a.getAttribute('href') || '';
        var isAnchor = href.charAt(0) === '#';
        var openTile = a.getAttribute('data-open-tile') === '1';
        var openLvp = a.getAttribute('data-open-lvp') === '1';
        var isMobile = window.matchMedia('(max-width: 900px)').matches;

        if (isMobile && (isAnchor || openTile || openLvp)) {
          // We handle the scroll ourselves after the menu closes
          e.preventDefault();
          closeMenu();
          window.setTimeout(function() {
            if (openTile) {
              var tileTab = document.querySelector('[data-target="tiers-tile"]');
              if (tileTab) tileTab.click();
            } else if (openLvp) {
              var lvpTab = document.querySelector('[data-target="tiers-lvp"]');
              if (lvpTab) lvpTab.click();
            }
            if (isAnchor) smoothScrollTo(href);
            // Update URL hash without extra scroll
            if (isAnchor && history.replaceState) history.replaceState(null, '', href);
          }, 260);
        } else if (isMobile) {
          // External or absolute link: just close the menu, let the nav happen
          closeMenu();
        } else if (openTile) {
          // Desktop: still switch tab on Tile click
          window.setTimeout(function(){
            var tileTab = document.querySelector('[data-target="tiers-tile"]');
            if (tileTab) tileTab.click();
          }, 60);
        } else if (openLvp) {
          // Desktop: switch tab back to LVP
          window.setTimeout(function(){
            var lvpTab = document.querySelector('[data-target="tiers-lvp"]');
            if (lvpTab) lvpTab.click();
          }, 60);
        }
      });
    });

    // Backdrop tap closes menu.
    // Because .nav-backdrop is a <label for="nav-toggle">, a click natively
    // toggles the checkbox. If we also call closeMenu() the label's toggle
    // fires afterward and re-checks it. So we intercept the click, prevent
    // the label from toggling, and close ourselves.
    var backdrop = document.querySelector('.nav-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', function(e) {
        e.preventDefault();
        closeMenu();
      });
    }

    // Escape key closes menu
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && toggle.checked) closeMenu();
    });

    // Browser back button: if menu is open, close it instead of leaving
    if (window.history && window.history.pushState) {
      var pushed = false;
      toggle.addEventListener('change', function() {
        if (toggle.checked && !pushed) {
          window.history.pushState({ ndpMenu: true }, '');
          pushed = true;
        } else if (!toggle.checked && pushed) {
          pushed = false;
        }
      });
      window.addEventListener('popstate', function(e) {
        if (toggle.checked) {
          closeMenu();
          pushed = false;
        }
      });
    }
  })();

  // Tier button preselects scope
  document.querySelectorAll('[data-tier]').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      var tier = btn.getAttribute('data-tier');
      var scope = document.getElementById('scope');
      if (!scope) return;
      if (tier === 'labor') scope.value = 'lvp-labor';
      else if (tier === 'standard' || tier === 'premium' || tier === 'entry') scope.value = 'lvp-supplied';
    });
  });

  // Quote form submission — routes to Formspree
  var form = document.getElementById('quote-form');
  var formLoadedAt = Date.now();

  // Invalid US area codes (N11 codes, 0/1 leading, and common fake area codes)
  var INVALID_AREA_CODES = {
    '000':1,'111':1,'123':1,'211':1,'311':1,'411':1,'511':1,'555':1,'611':1,'711':1,'811':1,'911':1,
    '987':1,'999':1,'666':1,'321':0 // 321 is real (Space Coast FL); 987 is not assigned to NANP
  };

  function hasVowel(s) { return /[aeiouAEIOU]/.test(s); }
  function isKeyboardMash(s) {
    if (!s) return false;
    var lower = s.toLowerCase().replace(/\s+/g,'');
    if (lower.length < 2) return true;
    // all same char? "aaaa", "..."
    if (/^(.)\1+$/.test(lower)) return true;
    // classic keyboard runs
    var runs = ['asdf','asdfgh','qwer','qwerty','zxcv','hjkl','sdfvdb','fghj','vbnm','uiop','wasd','1234','12345','123456','abcd','abcde'];
    for (var i=0;i<runs.length;i++) if (lower.indexOf(runs[i]) !== -1) return true;
    // no vowels + 4+ chars = mash (real names have vowels)
    if (lower.length >= 4 && !hasVowel(lower) && /^[a-z]+$/.test(lower)) return true;
    // 4+ consonant cluster with no vowels
    return false;
  }

  // NDP-JUNK-START
  // Same rules as zipOutsideFlorida() and looksLikePitch() in lib/leadFilter.ts. Keep the two in step.
  function ndpJunkEntry(zip, notes) {
    var d = String(zip || '').replace(/\D/g, '');
    if ((d.length === 5 || d.length === 9) && !/^3[234]/.test(d)) return true;
    var n = String(notes || '').trim();
    if (!n) return false;
    var pitch = [
      /backing of contractors/i,
      /\bfunding\b/i,
      /\b(?:working capital|capital funding|merchant capital)\b/i,
      /\bseo\b/i,
      /\brank(?:ing)? your (?:web)?site\b/i,
      /\bsynergy\b/i,
      /\b(?:business|merchant|contractor|sba|equipment) loans?\b/i,
      /\bline of credit\b/i,
      /\bcash advance\b/i,
      /\b(?:digital|online|internet) marketing\b/i,
      /\bmarketing (?:agency|services?|company|campaigns?)\b/i,
      /\blead generation\b/i,
      /\bbacklinks?\b/i,
      /\b(?:first page|top) of google\b/i
    ];
    for (var i = 0; i < pitch.length; i++) if (pitch[i].test(n)) return true;
    return false;
  }
  // NDP-JUNK-END

  function validateLead(fields) {
    var errors = [];
    var name = (fields.name || '').trim();
    if (name.length < 2) errors.push('Please enter your full name.');
    else if (isKeyboardMash(name)) errors.push('That name looks off — please enter your real name.');
    else if (!/[a-zA-Z]/.test(name)) errors.push('Please enter a valid name.');

    var phoneDigits = (fields.phone || '').replace(/\D/g,'');
    if (phoneDigits.length === 11 && phoneDigits.charAt(0) === '1') phoneDigits = phoneDigits.slice(1);
    if (phoneDigits.length !== 10) errors.push('Please enter a valid 10-digit US phone number.');
    else {
      var area = phoneDigits.substr(0,3);
      var exch = phoneDigits.substr(3,3);
      if (area.charAt(0) === '0' || area.charAt(0) === '1') errors.push('That phone number area code is not valid.');
      else if (INVALID_AREA_CODES[area]) errors.push('That phone number area code is not valid.');
      else if (exch.charAt(0) === '0' || exch.charAt(0) === '1') errors.push('That phone number is not valid.');
      else if (/^(\d)\1{9}$/.test(phoneDigits)) errors.push('That phone number is not valid.');
      else if (phoneDigits === '1234567890' || phoneDigits === '9876543210') errors.push('That phone number is not valid.');
    }

    if (!fields.scope) errors.push('Please choose what you need.');

    var sqft = (fields.sqft || '').replace(/\D/g,'');
    if (sqft) {
      var n = parseInt(sqft, 10);
      if (n > 20000) errors.push('Approx sqft looks too large — please enter a realistic number.');
    }

    var zip = (fields.zip || '').replace(/\D/g,'');
    if (zip && (zip.length !== 5 || zip === '00000' || zip === '12345' || zip === '34567')) {
      errors.push('Please enter a valid 5-digit ZIP code.');
    }

    var notes = (fields.notes || '').trim();
    if (notes && notes.length >= 2 && notes.length <= 6 && isKeyboardMash(notes)) {
      errors.push('The notes field looks like random typing — please describe your project or leave it blank.');
    }
    return errors;
  }

  if (form) form.addEventListener('submit', function(e) {
    e.preventDefault();
    form.classList.remove('state-success', 'state-error');
    var errBox = form.querySelector('.form-validation-error');
    if (errBox) { errBox.style.display = 'none'; errBox.textContent = ''; }

    // Hidden anti-bot field. Autofill can fill it for real people, so the entry is no longer dropped here:
    // it is still sent to /api/home-lead (with the hidden value), and the server decides. A value that only
    // repeats the name or phone counts as a person; anything else is emailed to the owner as "filtered".
    var hp = document.getElementById('company_website');
    if (hp && hp.value) {
      fetch('/api/home-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          name: (form.elements.name && form.elements.name.value) || '',
          phone: (form.elements.phone && form.elements.phone.value) || '',
          scope: (document.getElementById('scope') || {}).value || '',
          sqft: (document.getElementById('sqft') || {}).value || '',
          zip: (document.getElementById('zip') || {}).value || '',
          notes: (form.elements.notes && form.elements.notes.value) || '',
          smsConsent: !!((document.getElementById('sms_consent') || {}).checked),
          page: window.location.pathname,
          company_website: hp.value
        })
      }).catch(function() {});
      form.classList.add('state-success');
      form.reset();
      return;
    }

    // Minimum fill time (bots submit in <1.5s)
    if (Date.now() - formLoadedAt < 1500) {
      form.classList.add('state-success');
      form.reset();
      return;
    }

    // Validation
    var validationFields = {
      name: (form.elements.name && form.elements.name.value) || '',
      phone: (form.elements.phone && form.elements.phone.value) || '',
      scope: (document.getElementById('scope') || {}).value || '',
      sqft: (document.getElementById('sqft') || {}).value || '',
      zip: (document.getElementById('zip') || {}).value || '',
      notes: (form.elements.notes && form.elements.notes.value) || ''
    };
    var errors = validateLead(validationFields);
    if (errors.length) {
      if (errBox) {
        errBox.innerHTML = errors.map(function(er){ return '• ' + er.replace(/</g,'&lt;'); }).join('<br>');
        errBox.style.display = 'block';
      }
      return;
    }

    // Junk entries (ZIP outside Florida, or a sales pitch in the notes) go to the site only, where they are
    // logged and nothing else: no backup copy, no ad-pixel "Lead" event. The visitor sees the normal thank-you.
    if (ndpJunkEntry(validationFields.zip, validationFields.notes)) {
      fetch('/api/home-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          name: validationFields.name,
          phone: validationFields.phone,
          scope: validationFields.scope,
          sqft: validationFields.sqft,
          zip: validationFields.zip,
          notes: validationFields.notes,
          smsConsent: !!((document.getElementById('sms_consent') || {}).checked),
          page: window.location.pathname,
          company_website: ''
        })
      }).catch(function() {});
      form.classList.add('state-success');
      form.reset();
      return;
    }

    var smsConsentEl = document.getElementById('sms_consent');
    var smsConsent = !!(smsConsentEl && smsConsentEl.checked);
    var consentTs = new Date().toISOString();

    var data = new FormData(form);
    data.set('sms_consent', smsConsent ? 'YES' : 'NO');
    data.set('sms_consent_timestamp', smsConsent ? consentTs : '');
    data.set('sms_consent_language', smsConsent ? 'I agree to receive text messages from New Design Pro about my quote. Message and data rates may apply. Message frequency ~1-4 per active quote. Reply STOP to opt out, HELP for help.' : '');
    data.set('consent_source_url', window.location.href);
    data.set('form_location', 'v3_pplx_app');

    // Helper: read a cookie (used to forward fbp/fbc to CAPI)
    function readCookie(name) {
      var match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
      return match ? match[2] : '';
    }

    // Fire server-side Meta CAPI event in parallel (does nothing if env vars not set)
    var scopeVal = (document.getElementById('scope') || {}).value || '';
    var sqftVal = (document.getElementById('sqft') || {}).value || '';
    var zipVal = (document.getElementById('zip') || {}).value || '';
    var nameVal = (form.elements.name && form.elements.name.value) || '';
    var phoneVal = (form.elements.phone && form.elements.phone.value) || '';

    // One id for this lead, shared by the Meta Pixel (below) and the server event, so Meta counts it once.
    var metaEventId;
    try { metaEventId = window.crypto.randomUUID(); } catch (e) { metaEventId = 'ndp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12); }

    // The visitor's own details for Google enhanced conversions (Google hashes them in the tag).
    var ud = {};
    var phoneDigits = phoneVal.replace(/\D/g, '');
    if (phoneDigits.length === 10) ud.phone_number = '+1' + phoneDigits;
    else if (phoneDigits.length === 11 && phoneDigits.charAt(0) === '1') ud.phone_number = '+' + phoneDigits;
    var nameParts = nameVal.trim().split(/\s+/).filter(Boolean);
    var zip5 = (zipVal.match(/\d{5}/) || [])[0];
    if (nameParts.length || zip5) {
      ud.address = { country: 'US' };
      if (nameParts.length) ud.address.first_name = nameParts[0];
      if (nameParts.length > 1) ud.address.last_name = nameParts.slice(1).join(' ');
      if (zip5) ud.address.postal_code = zip5;
    }

    fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: metaEventId,
        name: nameVal,
        phone: phoneVal,
        scope: scopeVal,
        sqft: sqftVal,
        zip: zipVal,
        fbp: readCookie('_fbp'),
        fbc: readCookie('_fbc'),
        event_source_url: window.location.href
      })
    }).catch(function() { /* silent — CAPI is best-effort */ });

    // Owner alert + HubSpot (contact, New Lead deal, NDP Lead Source). Formspree below stays as a backup copy.
    var ndpSrc = null;
    try { ndpSrc = JSON.parse(localStorage.getItem('ndp_src') || 'null'); } catch (e) { ndpSrc = null; }
    fetch('/api/home-lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        name: nameVal,
        phone: phoneVal,
        scope: scopeVal,
        sqft: sqftVal,
        zip: zipVal,
        notes: (form.elements.notes && form.elements.notes.value) || '',
        smsConsent: smsConsent,
        page: window.location.pathname,
        company_website: (form.elements.company_website && form.elements.company_website.value) || '',
        attribution: ndpSrc,
        metaEventId: metaEventId
      })
    }).catch(function() { /* Formspree is the fallback */ });

    fetch('https://formspree.io/f/mlgyeqrg', {
      method: 'POST',
      body: data,
      headers: { 'Accept': 'application/json' }
    }).then(function(res) {
      if (res.ok) {
        form.classList.add('state-success');
        window.dataLayer = window.dataLayer || [];
        if (ud.phone_number || ud.address) (function () { window.dataLayer.push(arguments); })('set', 'user_data', ud);
        window.dataLayer.push({
          'event': 'ndp_lead_submit',
          'form_location': 'v3_pplx_app',
          'form_name': 'quote_form',
          'sms_consent': smsConsent,
          'lead_scope': scopeVal,
          'lead_sqft': sqftVal,
          'lead_zip': zipVal,
          'meta_event_id': metaEventId,
          'user_data': ud
        });
        if (typeof fbq === 'function') {
          fbq('track', 'Lead', {
            content_name: 'quote_form',
            content_category: scopeVal,
            value: 300.00,
            currency: 'USD'
          }, { eventID: metaEventId });
        }
        var _hsq = window._hsq = window._hsq || [];
        _hsq.push(['identify', {
          firstname: (form.elements.name && form.elements.name.value.split(' ')[0]) || '',
          phone: (form.elements.phone && form.elements.phone.value) || '',
          sms_consent: smsConsent ? 'yes' : 'no'
        }]);
        _hsq.push(['trackEvent', { id: 'quote_form_submit', value: 300 }]);
        form.reset();
      } else {
        form.classList.add('state-error');
      }
    }).catch(function() {
      form.classList.add('state-error');
    });
  });

  // Track phone taps
  document.querySelectorAll('a[href^="tel:"]').forEach(function(a) {
    a.addEventListener('click', function() {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        'event': 'ndp_phone_click_legacy',
        'phone_number': a.getAttribute('href').replace('tel:', '')
      });
    });
  });

  // Flooring type toggle (LVP ↔ Tile)
  document.querySelectorAll('.floor-tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      var target = tab.getAttribute('data-target');
      document.querySelectorAll('.floor-tab').forEach(function(t) {
        var active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll('#lvp-pricing .price-tiers').forEach(function(panel) {
        var show = panel.id === target;
        panel.classList.toggle('is-hidden', !show);
        panel.setAttribute('aria-hidden', show ? 'false' : 'true');
      });
      if (window.dataLayer) {
        window.dataLayer.push({ event: 'ndp_floor_toggle', floor_type: target === 'tiers-tile' ? 'tile' : 'lvp' });
      }
    });
  });

  // Mobile: tap Flooring trigger toggles is-open (close handled above)
  document.querySelectorAll('.nav-dd').forEach(function(dd) {
    var trig = dd.querySelector('.nav-dd-trigger');
    if (!trig) return;
    trig.addEventListener('click', function(e) {
      if (window.matchMedia('(max-width: 900px)').matches) {
        e.preventDefault();
        var open = dd.classList.toggle('is-open');
        trig.setAttribute('aria-expanded', open ? 'true' : 'false');
      }
    });
  });



/* =============================================================
   LVP COLOR SELECTOR + TILE GALLERY — added Aug 11, 2026
   ============================================================= */
(function() {
  var colorCards = document.querySelectorAll('.lvp-color-card');
  var tileCards = document.querySelectorAll('.tile-card');
  var notes = document.getElementById('notes');

  function scrollToContact() {
    var el = document.getElementById('contact');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  colorCards.forEach(function(card) {
    card.addEventListener('click', function() {
      var color = card.getAttribute('data-color') || '';
      colorCards.forEach(function(c) { c.classList.remove('is-selected'); });
      card.classList.add('is-selected');

      if (notes) {
        var prefill = 'Interested in LVP color: ' + color + '. ';
        if (notes.value.indexOf('LVP color: ' + color) === -1) {
          notes.value = notes.value.trim().length ? (prefill + notes.value) : prefill;
          notes.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }

      try {
        if (window.dataLayer) window.dataLayer.push({ event: 'lvp_color_select', color: color });
        if (window.fbq) window.fbq('trackCustom', 'LVPColorSelect', { color: color });
      } catch (e) {}

      scrollToContact();
    });
  });

  tileCards.forEach(function(card) {
    card.style.cursor = 'pointer';
    card.addEventListener('click', function(e) {
      if (e.target && e.target.closest && e.target.closest('a')) return;
      try {
        if (window.dataLayer) window.dataLayer.push({ event: 'tile_gallery_click' });
      } catch (e2) {}
      scrollToContact();
    });
  });
})();

/* ================================================================
   DURALAST LVP COLLECTIONS — Oct 2026
   Collection tabs filter the color rail; tapping a color fills the detail
   panel and points its CTA at /form with the collection + color prefilled.
   Analytics event names (rios_color_select / rios_quote_cta and the Meta
   custom events) are kept unchanged so existing GTM triggers keep firing.
   ================================================================ */
(function () {
  'use strict';
  var rail = document.getElementById('lvp-coll-rail');
  var detail = document.getElementById('lvp-coll-detail');
  if (!rail || !detail) return;

  var tabs = document.querySelectorAll('.lvp-coll-tab');
  var cards = rail.querySelectorAll('.lvp-coll-card');
  var arrows = document.querySelectorAll('.lvp-coll-arrow');
  var media = detail.querySelector('.lvp-coll-detail-media');
  var img = document.getElementById('lvp-coll-detail-img');
  var eyebrowEl = document.getElementById('lvp-coll-detail-eyebrow');
  var nameEl = document.getElementById('lvp-coll-detail-name');
  var descEl = document.getElementById('lvp-coll-detail-desc');
  var tierEl = document.getElementById('lvp-coll-detail-tier');
  var wearEl = document.getElementById('lvp-coll-detail-wear');
  var thickEl = document.getElementById('lvp-coll-detail-thickness');
  var plankEl = document.getElementById('lvp-coll-detail-plank');
  var skuEl = document.getElementById('lvp-coll-detail-sku');
  var ctaLink = document.getElementById('lvp-coll-detail-cta-link');
  var ctaName = document.getElementById('lvp-coll-detail-cta-name');
  var titleEl = document.getElementById('lvp-coll-title');
  var subEl = document.getElementById('lvp-coll-sub');

  function tabFor(slug) {
    for (var i = 0; i < tabs.length; i++) if (tabs[i].dataset.collection === slug) return tabs[i];
    return null;
  }

  function imgPath(coll, color, kind, ext) {
    return '/assets/duralast/' + coll + '/' + color + '-' + kind + '.' + ext + '?v=2';
  }

  function selectCard(card, silent) {
    if (!card) return;
    cards.forEach(function (c) { c.setAttribute('aria-selected', c === card ? 'true' : 'false'); });

    var coll = card.dataset.collection;
    var collName = card.dataset.collectionName;
    var colorSlug = card.dataset.color;
    var name = card.dataset.name;
    var sku = card.dataset.sku;
    var tier = card.dataset.tier;
    var tab = tabFor(coll);

    if (media && img) {
      media.classList.add('is-swapping');
      var newSrc = imgPath(coll, colorSlug, 'room-md', 'jpg');
      var srcWebp = imgPath(coll, colorSlug, 'room-md', 'webp') + ' 800w, ' + imgPath(coll, colorSlug, 'room-lg', 'webp') + ' 1400w';
      var sourceWebp = media.querySelector('source[type="image/webp"]');
      var newImage = new Image();
      newImage.onload = function () {
        if (sourceWebp) sourceWebp.setAttribute('srcset', srcWebp);
        img.src = newSrc;
        img.alt = name + ' Duralast ' + collName + ' LVP in a furnished room';
        setTimeout(function () { media.classList.remove('is-swapping'); }, 30);
      };
      newImage.onerror = function () { media.classList.remove('is-swapping'); };
      newImage.src = newSrc;
    }

    if (eyebrowEl) eyebrowEl.textContent = 'Duralast · ' + collName;
    if (nameEl) nameEl.textContent = name;
    if (skuEl) skuEl.textContent = sku;
    if (tab) {
      if (descEl) descEl.textContent = tab.dataset.blurb;
      if (tierEl) tierEl.textContent = tab.dataset.tierLabel + ' installed';
      if (wearEl) wearEl.textContent = tab.dataset.wear;
      if (thickEl) thickEl.textContent = tab.dataset.thickness;
      if (plankEl) plankEl.textContent = tab.dataset.plank;
    }
    if (ctaName) ctaName.textContent = name;
    if (ctaLink) {
      ctaLink.setAttribute('data-name', name);
      ctaLink.setAttribute('data-collection-name', collName);
      ctaLink.setAttribute('href', '/form?tier=' + encodeURIComponent(tier) + '&collection=' + encodeURIComponent(collName) + '&color=' + encodeURIComponent(name));
    }

    if (silent) return;
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: 'rios_color_select', color_name: name, sku: sku, collection: collName, brand: 'Duralast' });
      if (window.fbq) window.fbq('trackCustom', 'RiosColorSelect', { color: name, sku: sku, collection: collName });
    } catch (e) {}
  }

  function showCollection(slug) {
    var tab = tabFor(slug);
    if (!tab) return;
    tabs.forEach(function (t) {
      var on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var first = null;
    var selectedInColl = null;
    cards.forEach(function (c) {
      var on = c.dataset.collection === slug;
      if (on) c.removeAttribute('hidden'); else c.setAttribute('hidden', '');
      if (on && !first) first = c;
      if (on && c.getAttribute('aria-selected') === 'true') selectedInColl = c;
    });
    if (titleEl) titleEl.textContent = tab.dataset.name + ' · ' + tab.dataset.tierLabel;
    if (subEl) subEl.textContent = tab.dataset.count + ' colors · Scroll — or tap the arrows';
    rail.scrollLeft = 0;
    selectCard(selectedInColl || first, true);
    updateArrows();
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { showCollection(tab.dataset.collection); });
  });

  cards.forEach(function (card) {
    card.addEventListener('click', function () { selectCard(card); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCard(card); }
    });
  });

  function scrollRail(dir) {
    rail.scrollBy({ left: rail.clientWidth * 0.7 * dir, behavior: 'smooth' });
  }
  arrows.forEach(function (arrow) {
    arrow.addEventListener('click', function () {
      scrollRail(parseInt(arrow.dataset.dir, 10) || 1);
    });
  });

  function updateArrows() {
    var prev = document.querySelector('.lvp-coll-arrow[data-dir="-1"]');
    var next = document.querySelector('.lvp-coll-arrow[data-dir="1"]');
    if (!prev || !next) return;
    prev.disabled = rail.scrollLeft <= 4;
    next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
  }
  rail.addEventListener('scroll', updateArrows, { passive: true });
  window.addEventListener('resize', updateArrows);
  updateArrows();

  // CTA click — opens /form with collection + color prefilled (href set above)
  if (ctaLink) {
    ctaLink.addEventListener('click', function () {
      var name = ctaLink.dataset.name || '';
      var collName = ctaLink.dataset.collectionName || '';
      try {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({ event: 'rios_quote_cta', color_name: name, collection: collName, brand: 'Duralast' });
        if (window.fbq) window.fbq('trackCustom', 'RiosQuoteCTA', { color: name, collection: collName });
      } catch (err) {}
    });
  }
})();
