/*!
 * Lasting Legacy Cleaners - Connect layer  v1.2.0
 * - Sitewide "Call 317-970-3904" top bar + floating/sticky call dock
 * - Funeral Home and Cemetery ZIP Locator (calls /api/llc-funeral-homes, a Vercel function)
 *   Each result has "Send an Inquiry". That form posts JSON to /api/inquiries (the portal API),
 *   then sends a backup copy to Formspree so the owner gets every lead by email.
 *   The family's phone and email stay private; the funeral home or cemetery only sees their name.
 * - "Request a Call Back" form posted to Formspree (AJAX, no page reload)
 * - Takes over the existing Elementor "Memorial Service Request" form so it posts to
 *   Formspree instead of WordPress admin-ajax.php (which does not exist on Vercel)
 *
 * No dependencies (plain JavaScript). Load with:
 *   <link rel="stylesheet" href="/llc/llc-connect.css">
 *   <script src="/llc/llc-connect.js" defer></script>
 *
 * Optional overrides (place BEFORE the script tag):
 *   <script>window.LLC_CONFIG = { showTopbar: false };</script>
 */
(function () {
  'use strict';

  if (window.__llcConnectLoaded) return;
  window.__llcConnectLoaded = true;

  var CFG = {
    phoneDisplay: '317-970-3904',
    phoneTel: '+13179703904',
    formspree: 'https://formspree.io/f/mdeanrnv',
    api: '/api/llc-funeral-homes',
    inquiryApi: '/api/inquiries',
    termsUrl: '/terms-conditions/',
    privacyUrl: '/privacy-policy/',
    showTopbar: true,
    showDock: true,
    showBand: true,
    // true: no ZIP lookup. Families send their inquiry straight to Lasting Legacy.
    direct: true,
    // Where the main site sends families. Empty on the landing page itself, which shows the form.
    directUrl: '/gift/#inquire',
    directLabel: 'Reserve a Spring 2027 Date'
  };
  var user = window.LLC_CONFIG || {};
  for (var k in user) { if (Object.prototype.hasOwnProperty.call(user, k)) CFG[k] = user[k]; }

  var TEL = 'tel:' + CFG.phoneTel;

  // Same consent language already used on the site's Memorial Service Request form.
  var SMS_CONSENT = 'By checking this box, you consent to receive marketing text messages from Lasting Legacy Cleaners. Reply STOP to opt out. Reply HELP for help. Message and data rates may apply. Message frequency may vary.';

  /* ------------------------------------------------------------------ utils */
  var ICON = {
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 7 11.5 7.3 11.8.4.3 1 .3 1.4 0C13 21.5 20 15.4 20 10a8 8 0 0 0-8-8zm0 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z"/></svg>',
    route: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.7 11.3l-9-9a1 1 0 0 0-1.4 0l-9 9a1 1 0 0 0 0 1.4l9 9a1 1 0 0 0 1.4 0l9-9a1 1 0 0 0 0-1.4zM14 14.5V12h-4v3H8v-4a1 1 0 0 1 1-1h5V7.5l3.5 3.5-3.5 3.5z"/></svg>',
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-2.9a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4zM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4H4.3zm.8 2h2.9c.3 1.3.8 2.5 1.4 3.6A8 8 0 0 1 5.1 16zM8 8H5.1a8 8 0 0 1 4.3-3.6C8.8 5.5 8.3 6.7 8 8zm4 12c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.9a8 8 0 0 1-4.3 3.6zm1.7-5.6a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4h-3.4z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2z"/></svg>'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function telHref(phone) {
    var d = String(phone || '').replace(/[^0-9+]/g, '');
    if (/^\d{10}$/.test(d)) d = '+1' + d;
    return 'tel:' + d;
  }
  function track(name, params) {
    params = params || {};
    try {
      if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        var o = { event: name }; for (var p in params) o[p] = params[p];
        window.dataLayer.push(o);
      }
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      if (typeof window.fbq === 'function' && name === 'llc_callback_submit') window.fbq('track', 'Lead');
    } catch (e) { /* analytics is optional */ }
  }
  var store = {
    get: function (k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };
  var uid = 0;
  function nextId(p) { uid += 1; return 'llc-' + p + '-' + uid; }

  /* --------------------------------------------------------------- Formspree */
  var STRIP_FIELDS = [
    'activelayer_env_signals', 'activelayer_behavioral_signals', 'al_hp_email',
    'post_id', 'form_id', 'referer_title', 'queried_id'
  ];

  function postToFormspree(form) {
    // Honeypots: real visitors never fill these. Pretend success for bots.
    var hp1 = form.querySelector('[name="_gotcha"]');
    var hp2 = form.querySelector('[name="al_hp_email"]');
    if ((hp1 && hp1.value) || (hp2 && hp2.value)) {
      return Promise.resolve({ ok: true, data: { ok: true, bot: true } });
    }
    var fd = new FormData(form);
    STRIP_FIELDS.forEach(function (n) { fd.delete(n); });
    fd.set('page_url', window.location.href);
    fd.set('page_title', document.title);
    var action = form.getAttribute('action');
    var url = action && /formspree\.io/.test(action) ? action : CFG.formspree;
    return fetch(url, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          return { ok: r.ok, status: r.status, data: data };
        });
      });
  }

  function formspreeErrorText(res, fallback) {
    if (res && res.data && Array.isArray(res.data.errors) && res.data.errors.length) {
      return res.data.errors.map(function (e) { return e.message; }).join(' ');
    }
    return fallback;
  }

  /* ---------------------------------------------- Existing Elementor form */
  // The "Memorial Service Request" form is marked data-llc-formspree in the HTML.
  // A capture-phase listener runs before Elementor's own handler (which would post
  // to wp-admin/admin-ajax.php and fail with 403 on Vercel) and stops it.
  function handleServiceRequest(form) {
    var btn = form.querySelector('button[type="submit"]');
    var status = form.querySelector('.llc-form-status');
    if (!status) {
      status = el('<div class="llc-form-status" role="status" aria-live="polite"></div>');
      var wrap = form.querySelector('.elementor-form-fields-wrapper') || form;
      wrap.parentNode.insertBefore(status, wrap.nextSibling);
    }
    var successMsg = form.getAttribute('data-llc-success') || 'Your submission was successful.';
    var errorMsg = form.getAttribute('data-llc-error') || 'Your submission failed because of an error.';

    status.className = 'llc-form-status';
    status.textContent = '';
    if (btn) {
      btn.disabled = true; btn.classList.add('is-loading');
      if (!btn.querySelector('.llc-spin')) {
        var inner = btn.querySelector('.elementor-button-content-wrapper') || btn;
        inner.appendChild(el('<span class="llc-spin" aria-hidden="true"></span>'));
      }
    }

    postToFormspree(form).then(function (res) {
      if (res.ok) {
        status.className = 'llc-form-status is-success';
        status.innerHTML = esc(successMsg) + ' Need help sooner? Call <a href="' + TEL + '"><strong>' + esc(CFG.phoneDisplay) + '</strong></a>.';
        form.reset();
        track('llc_service_request_submit', { form: 'memorial_service_request' });
      } else {
        status.className = 'llc-form-status is-error';
        status.innerHTML = esc(formspreeErrorText(res, errorMsg)) + ' You can also call us at <a href="' + TEL + '"><strong>' + esc(CFG.phoneDisplay) + '</strong></a>.';
      }
    }).catch(function () {
      status.className = 'llc-form-status is-error';
      status.innerHTML = esc(errorMsg) + ' Please call us at <a href="' + TEL + '"><strong>' + esc(CFG.phoneDisplay) + '</strong></a>.';
    }).then(function () {
      if (btn) { btn.disabled = false; btn.classList.remove('is-loading'); }
    });
  }

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !form.matches) return;
    if (form.matches('form[data-llc-formspree="service-request"]')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      handleServiceRequest(form);
    }
  }, true);

  /* -------------------------------------------------------- Call-back form */
  function callbackFormHTML(prefill) {
    prefill = prefill || {};
    var id = nextId('cb');
    var fh = prefill.funeralHome || '';
    var isInquiry = !!fh && prefill.source === 'locator_card';
    var placeWord = prefill.placeKind === 'cemetery' ? 'cemetery' : 'funeral home';
    var fhBox = fh
      ? '<div class="llc-cb__fh">' + ICON.pin + '<span>' + (isInquiry ? 'Your ' + esc(placeWord) + ': ' : 'Regarding: ') + '<strong>' + esc(fh) + '</strong>' +
        (prefill.funeralHomeAddress ? '<br><small>' + esc(prefill.funeralHomeAddress) + '</small>' : '') + '</span></div>'
      : '';
    var title = isInquiry ? 'Ask About Memorial Restoration' : 'Request a Call Back';
    var sub = isInquiry
      ? 'Tell us a little about the memorial. We will reach out to your ' + esc(placeWord) + ' and call you, usually within 24 hours.'
      : 'Leave your details and a member of the Lasting Legacy team will call you, usually within 24 hours.';
    var subject = isInquiry
      ? 'Memorial Restoration Inquiry: ' + fh + ' - Lasting Legacy Website'
      : 'Call Back Request - Lasting Legacy Website';
    return '' +
      '<div class="llc-cb">' +
        '<h3 class="llc-cb__title">' + title + '</h3>' +
        '<p class="llc-cb__sub">' + sub + '</p>' +
        fhBox +
        '<form class="llc-cb__form" action="' + esc(CFG.formspree) + '" method="POST" novalidate>' +
          '<input type="hidden" name="_subject" value="' + esc(subject) + '">' +
          '<input type="hidden" name="form_type" value="' + (isInquiry ? 'Memorial Restoration Inquiry' : 'Call Back Request') + '">' +
          '<input type="hidden" name="funeral_home_phone" value="' + esc(prefill.funeralHomePhone || '') + '">' +
          '<input type="hidden" name="funeral_home_address" value="' + esc(prefill.funeralHomeAddress || '') + '">' +
          '<input type="hidden" name="place_type" value="' + esc(prefill.placeKind || '') + '">' +
          '<input type="hidden" name="place_id" value="' + esc(prefill.placeId || '') + '">' +
          '<input type="hidden" name="place_maps_url" value="' + esc(prefill.placeMapsUri || '') + '">' +
          '<input type="hidden" name="source" value="' + esc(prefill.source || 'website') + '">' +
          '<div class="llc-hp" aria-hidden="true"><label>Leave this field empty<input type="text" name="_gotcha" tabindex="-1" autocomplete="off"></label></div>' +
          '<div class="llc-cb__grid">' +
            '<div><label class="llc-label" for="' + id + '-name">Full Name <em>*</em></label>' +
              '<input class="llc-input" id="' + id + '-name" name="name" type="text" autocomplete="name" required>' +
              '<span class="llc-field-err" data-for="name"></span></div>' +
            '<div><label class="llc-label" for="' + id + '-phone">Phone Number <em>*</em></label>' +
              '<input class="llc-input" id="' + id + '-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required>' +
              '<span class="llc-field-err" data-for="phone"></span></div>' +
            '<div><label class="llc-label" for="' + id + '-email">Email Address</label>' +
              '<input class="llc-input" id="' + id + '-email" name="email" type="email" autocomplete="email">' +
              '<span class="llc-field-err" data-for="email"></span></div>' +
            '<div><label class="llc-label" for="' + id + '-zip">ZIP Code</label>' +
              '<input class="llc-input" id="' + id + '-zip" name="zip" type="text" inputmode="numeric" maxlength="5" autocomplete="postal-code" value="' + esc(prefill.zip || '') + '"></div>' +
            '<div><label class="llc-label" for="' + id + '-time">Best Time to Call</label>' +
              '<select class="llc-input" id="' + id + '-time" name="best_time_to_call">' +
                '<option value="Anytime">Anytime</option><option value="Morning">Morning</option>' +
                '<option value="Afternoon">Afternoon</option><option value="Evening">Evening</option>' +
              '</select></div>' +
            '<div><label class="llc-label" for="' + id + '-fh">Funeral Home or Cemetery</label>' +
              '<input class="llc-input" id="' + id + '-fh" name="funeral_home" type="text" value="' + esc(fh) + '"></div>' +
            (isInquiry
              ? '<div class="llc-cb__full"><label class="llc-label" for="' + id + '-mem">Name on the Memorial</label>' +
                  '<input class="llc-input" id="' + id + '-mem" name="memorial_name" type="text" placeholder="Optional"></div>'
              : '') +
            '<div class="llc-cb__full"><label class="llc-label" for="' + id + '-msg">Message</label>' +
              '<textarea class="llc-input" id="' + id + '-msg" name="message" rows="3" placeholder="' +
                (isInquiry ? 'Where is the memorial, and what would you like done? (optional)' : 'How can we help? (optional)') +
              '"></textarea></div>' +
            '<div class="llc-cb__full"><label class="llc-check"><input type="checkbox" name="sms_consent" value="Yes"> <span>' + esc(SMS_CONSENT) + '</span></label></div>' +
            '<div class="llc-cb__full"><label class="llc-check"><input type="checkbox" name="terms_agreed" value="Yes" required> <span>I agree to the <a href="' + esc(CFG.termsUrl) + '" target="_blank" rel="noopener">Terms and Conditions</a> and <a href="' + esc(CFG.privacyUrl) + '" target="_blank" rel="noopener">Privacy Policy</a>. <em style="color:#b3261e;font-style:normal">*</em></span></label>' +
              '<span class="llc-field-err" data-for="terms_agreed"></span></div>' +
          '</div>' +
          '<div class="llc-msg llc-msg--error" role="alert"></div>' +
          '<div class="llc-cb__submit"><button type="submit" class="llc-btn llc-btn--gold llc-btn--block">' + (isInquiry ? ICON.chat : ICON.phone) + '<span>' + (isInquiry ? 'Send My Inquiry' : 'Request My Call Back') + '</span><span class="llc-spin" aria-hidden="true"></span></button></div>' +
          '<p class="llc-cb__alt">Prefer to call now? <a href="' + TEL + '" data-llc-track="call_us">' + esc(CFG.phoneDisplay) + '</a></p>' +
        '</form>' +
      '</div>';
  }

  function validateCallback(form) {
    var ok = true;
    function setErr(name, msg) {
      var input = form.querySelector('[name="' + name + '"]');
      var slot = form.querySelector('.llc-field-err[data-for="' + name + '"]');
      if (slot) slot.textContent = msg || '';
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (msg && ok) { ok = false; if (input) input.focus(); }
    }
    var name = form.elements.name.value.trim();
    var phone = form.elements.phone.value.replace(/\D/g, '');
    var email = form.elements.email.value.trim();
    setErr('name', name ? '' : 'This field is required.');
    setErr('phone', phone.length >= 10 ? '' : 'Please enter a 10-digit phone number.');
    setErr('email', !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Please enter a valid email address.');
    setErr('terms_agreed', form.elements.terms_agreed.checked ? '' : 'Please agree to the Terms and Conditions and Privacy Policy.');
    return ok;
  }

  function mountCallback(container, prefill, onDone) {
    container.innerHTML = callbackFormHTML(prefill);
    var form = container.querySelector('form');
    var btn = form.querySelector('button[type="submit"]');
    var msg = form.querySelector('.llc-msg');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      msg.textContent = '';
      if (!validateCallback(form)) return;
      btn.disabled = true; btn.classList.add('is-loading');
      postToFormspree(form).then(function (res) {
        if (res.ok) {
          var placeName = form.elements.funeral_home.value || '';
          var wasInquiry = form.elements.form_type.value === 'Memorial Restoration Inquiry';
          track('llc_callback_submit', { funeral_home: placeName, zip: form.elements.zip.value || '', form: wasInquiry ? 'restoration_inquiry' : 'call_back' });
          container.innerHTML =
            '<div class="llc-success" role="status">' +
              '<div class="llc-success__icon">' + ICON.check + '</div>' +
              '<h3>Thank You</h3>' +
              (wasInquiry && placeName
                ? '<p>We received your inquiry. We will reach out to <strong>' + esc(placeName) + '</strong> about your loved one\'s memorial and call you soon.</p>'
                : '<p>Your call back request was received. A member of the Lasting Legacy team will reach out to you soon.</p>') +
              '<a class="llc-btn llc-btn--navy" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>Need us now? Call ' + esc(CFG.phoneDisplay) + '</span></a>' +
            '</div>';
          var okBtn = container.querySelector('.llc-success .llc-btn');
          if (okBtn) { try { okBtn.focus({ preventScroll: true }); } catch (x) { okBtn.focus(); } }
          if (onDone) onDone();
        } else {
          msg.textContent = formspreeErrorText(res, 'Sorry, your request could not be sent. Please call us at ' + CFG.phoneDisplay + '.');
        }
      }).catch(function () {
        msg.textContent = 'Sorry, your request could not be sent. Please call us at ' + CFG.phoneDisplay + '.';
      }).then(function () {
        if (btn.isConnected) { btn.disabled = false; btn.classList.remove('is-loading'); }
      });
    });
  }

  /* ------------------------------------------------ Place inquiry (portal) */
  // "Send an Inquiry" on a locator result. Posts JSON to /api/inquiries, then always sends a
  // backup copy to Formspree in the background, because portal email is not switched on yet.
  var INQ_FIELDS = ['firstName', 'lastName', 'email', 'phone', 'nameOnMemorial', 'message', 'consent'];
  var INQ_FIELD_ALIASES = {
    first_name: 'firstName', firstname: 'firstName', last_name: 'lastName', lastname: 'lastName',
    name_on_memorial: 'nameOnMemorial', memorialname: 'nameOnMemorial', memorial_name: 'nameOnMemorial'
  };
  var INQ_REQUIRED_MSG = {
    firstName: 'Please enter your first name.',
    lastName: 'Please enter your last name.',
    email: 'Please enter a valid email address.',
    phone: 'Please enter a 10 digit phone number.',
    consent: 'Please check this box so we can help you.'
  };

  function placeType(raw) {
    var s = String(raw || '').toLowerCase();
    if (s.indexOf('cemetery') !== -1) return 'cemetery';
    if (s.indexOf('funeral') !== -1) return 'funeral_home';
    return 'other';
  }

  function placeFromResult(p) {
    p = p || {};
    return {
      name: p.name || '',
      placeId: p.id || p.placeId || '',
      address: p.address || '',
      phone: p.phone || '',
      type: placeType(p.kind || p.type || p.kindLabel),
      mapsUri: p.mapsUri || ''
    };
  }

  function phoneDigits(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d;
  }

  function inquiryFormHTML(place) {
    var id = nextId('inq');
    var name = esc(place.name);
    var placeWord = place.type === 'cemetery' ? 'cemetery' : place.type === 'funeral_home' ? 'funeral home' : 'location';
    function field(key, label, attrs, required, full) {
      return '<div' + (full ? ' class="llc-cb__full"' : '') + '><label class="llc-label" for="' + id + '-' + key + '">' + label + (required ? ' <em>*</em>' : '') + '</label>' +
        '<input class="llc-input" id="' + id + '-' + key + '" name="' + key + '" ' + attrs + (required ? ' required aria-required="true"' : '') +
        ' aria-describedby="' + id + '-' + key + '-err">' +
        '<span class="llc-field-err" id="' + id + '-' + key + '-err" data-for="' + key + '"></span></div>';
    }
    return '' +
      '<div class="llc-cb llc-inq">' +
        (place.direct ? '' : '<div class="llc-cb__fh llc-inq__place">' + ICON.pin + '<span>Inquiry for: <strong>' + name + '</strong>' +
          (place.address ? '<br><small>' + esc(place.address) + '</small>' : '') + '</span></div>') +
        '<h3 class="llc-cb__title">Ask About Memorial Restoration</h3>' +
        '<p class="llc-cb__sub">' + (place.direct ? 'Tell us a little about the memorial and we will get back to you.'
          : 'Tell us a little about the memorial. We will coordinate with your ' + placeWord + ' and get back to you.') + '</p>' +
        '<form class="llc-cb__form" novalidate>' +
          '<div class="llc-hp" aria-hidden="true"><label for="' + id + '-website">Website</label>' +
            '<input type="text" id="' + id + '-website" name="website" value="" tabindex="-1" autocomplete="off"></div>' +
          '<div class="llc-cb__grid">' +
            field('firstName', 'First Name', 'type="text" autocomplete="given-name"', true) +
            field('lastName', 'Last Name', 'type="text" autocomplete="family-name"', true) +
            field('email', 'Email Address', 'type="email" autocomplete="email" inputmode="email"', true) +
            field('phone', 'Phone Number', 'type="tel" autocomplete="tel" inputmode="tel" placeholder="317-555-0123"', true) +
            field('nameOnMemorial', 'Name on the Memorial', 'type="text" placeholder="Optional"', false, true) +
            (place.direct ? field('placeName', 'Cemetery or Memorial Park', 'type="text" maxlength="200" placeholder="Where the memorial is (optional)"', false, true) : '') +
            '<div class="llc-cb__full"><label class="llc-label" for="' + id + '-message">Message</label>' +
              '<textarea class="llc-input" id="' + id + '-message" name="message" rows="3" maxlength="2000" placeholder="Anything we should know about the memorial? (optional)" aria-describedby="' + id + '-message-err"></textarea>' +
              '<span class="llc-field-err" id="' + id + '-message-err" data-for="message"></span></div>' +
            '<div class="llc-cb__full"><label class="llc-check"><input type="checkbox" name="consent" value="yes" required aria-required="true" aria-describedby="' + id + '-consent-err ' + id + '-consent-note"> ' +
              '<span>' + (place.direct ? 'I agree that Lasting Legacy Cleaners may contact me about this memorial.'
                : 'I agree that Lasting Legacy Cleaners may contact me and coordinate with ' + name + ' about this memorial.') + ' <em class="llc-req">*</em></span></label>' +
              '<p class="llc-inq__note" id="' + id + '-consent-note">' + (place.direct ? 'We keep your phone and email private.'
                : 'We keep your phone and email private. ' + name + ' will only see your name.') + '</p>' +
              '<span class="llc-field-err" id="' + id + '-consent-err" data-for="consent"></span></div>' +
          '</div>' +
          '<div class="llc-msg llc-msg--error" role="alert"></div>' +
          '<div class="llc-cb__submit"><button type="submit" class="llc-btn llc-btn--gold llc-btn--block">' + ICON.chat +
            '<span class="llc-btn__label">Send My Inquiry</span><span class="llc-spin" aria-hidden="true"></span></button></div>' +
          '<p class="llc-cb__alt">Prefer to call? <a href="' + TEL + '" data-llc-track="call_us">' + esc(CFG.phoneDisplay) + '</a></p>' +
        '</form>' +
      '</div>';
  }

  function setInquiryErr(form, key, msg) {
    var slot = form.querySelector('.llc-field-err[data-for="' + key + '"]');
    var input = form.querySelector('[name="' + key + '"]');
    if (slot) slot.textContent = msg || '';
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }

  function clearInquiryErrs(form) {
    INQ_FIELDS.forEach(function (k) { setInquiryErr(form, k, ''); });
  }

  function focusFirstInquiryErr(form) {
    var bad = form.querySelector('[aria-invalid="true"]');
    if (bad) { try { bad.focus({ preventScroll: false }); } catch (x) { bad.focus(); } }
  }

  function readInquiry(form) {
    var f = form.elements;
    return {
      firstName: f.firstName.value.trim(),
      lastName: f.lastName.value.trim(),
      email: f.email.value.trim(),
      phone: phoneDigits(f.phone.value),
      nameOnMemorial: f.nameOnMemorial.value.trim(),
      message: f.message.value.trim(),
      consent: !!f.consent.checked,
      website: f.website.value
    };
  }

  function validateInquiry(form, v) {
    var errs = {};
    if (!v.firstName) errs.firstName = INQ_REQUIRED_MSG.firstName;
    if (!v.lastName) errs.lastName = INQ_REQUIRED_MSG.lastName;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) errs.email = INQ_REQUIRED_MSG.email;
    if (v.phone.length !== 10) errs.phone = INQ_REQUIRED_MSG.phone;
    if (!v.consent) errs.consent = INQ_REQUIRED_MSG.consent;
    clearInquiryErrs(form);
    for (var k in errs) setInquiryErr(form, k, errs[k]);
    return !Object.keys(errs).length;
  }

  // The 400 response lists bad fields. Accept ["email"], [{field,message}], or [{name,message}].
  function applyServerFieldErrors(form, fields) {
    var shown = 0;
    (Array.isArray(fields) ? fields : []).forEach(function (f) {
      var key = typeof f === 'string' ? f : (f && (f.field || f.name || f.path || f.key)) || '';
      var msg = f && typeof f === 'object' && f.message ? String(f.message) : '';
      key = String(key);
      key = INQ_FIELD_ALIASES[key.toLowerCase()] || INQ_FIELD_ALIASES[key] || key;
      if (INQ_FIELDS.indexOf(key) === -1) return;
      setInquiryErr(form, key, msg || INQ_REQUIRED_MSG[key] || 'Please check this field.');
      shown += 1;
    });
    return shown;
  }

  function sendInquiryCopy(v, place, portal) {
    var fd = new FormData();
    var pairs = [
      ['_subject', 'Website inquiry: ' + v.firstName + ' ' + v.lastName + ' for ' + place.name],
      ['form_type', 'Memorial Restoration Inquiry'],
      ['saved_in_portal', portal.saved ? 'yes' : 'no'],
      ['portal_inquiry_id', portal.id || ''],
      ['portal_status', portal.status ? String(portal.status) : 'no response'],
      ['first_name', v.firstName],
      ['last_name', v.lastName],
      ['email', v.email],
      ['phone', v.phone.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3')],
      ['name_on_memorial', v.nameOnMemorial],
      ['message', v.message],
      ['place_name', place.name],
      ['place_id', place.placeId],
      ['place_address', place.address],
      ['place_phone', place.phone],
      ['place_type', place.type],
      ['place_maps_url', place.mapsUri || ''],
      ['consent', v.consent ? 'yes' : 'no'],
      ['source', place.source || 'website-locator'],
      ['page_url', window.location.href]
    ];
    pairs.forEach(function (p) { fd.append(p[0], p[1] == null ? '' : p[1]); });
    // keepalive lets the background copy finish even if the visitor leaves right after the thank-you.
    var opts = { method: 'POST', body: fd, headers: { Accept: 'application/json' } };
    if (portal.saved) opts.keepalive = true;
    return fetch(CFG.formspree, opts)
      .then(function (r) { return r.ok; })
      .catch(function () { return false; });
  }

  function inquirySuccessHTML(place) {
    return '<div class="llc-success" role="status">' +
      '<div class="llc-success__icon">' + ICON.check + '</div>' +
      '<h3>Inquiry Sent</h3>' +
      '<p>Thank you. Your inquiry was sent to Lasting Legacy Cleaners. ' + (place.direct ? 'We will be in touch soon.'
        : 'We will coordinate with <strong>' + esc(place.name) + '</strong> and be in touch soon.') + '</p>' +
      '<a class="llc-btn llc-btn--navy" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>Questions? Call <span class="llc-nowrap">' + esc(CFG.phoneDisplay) + '</span></span></a>' +
    '</div>';
  }

  function mountInquiry(container, place) {
    container.innerHTML = inquiryFormHTML(place);
    var form = container.querySelector('form');
    var btn = form.querySelector('button[type="submit"]');
    var label = btn.querySelector('.llc-btn__label');
    var msg = form.querySelector('.llc-msg');
    var busy = false;
    var callLink = ' <a href="' + TEL + '"><strong>' + esc(CFG.phoneDisplay) + '</strong></a>.';

    function setBusy(on) {
      busy = on;
      if (!btn.isConnected) return;
      btn.disabled = on;
      btn.classList.toggle('is-loading', on);
      form.setAttribute('aria-busy', on ? 'true' : 'false');
      label.textContent = on ? 'Sending...' : 'Send My Inquiry';
    }
    function showError(html) { msg.innerHTML = html; }
    function done() {
      container.innerHTML = inquirySuccessHTML(place);
      var okBtn = container.querySelector('.llc-success .llc-btn');
      if (okBtn) { try { okBtn.focus({ preventScroll: true }); } catch (x) { okBtn.focus(); } }
      var dlg = container.closest('.llc-modal__dialog');
      if (dlg) dlg.scrollTop = 0;
    }

    // Clear a field's error as soon as the visitor fixes it.
    form.addEventListener('input', function (e) {
      var n = e.target && e.target.name;
      if (n && INQ_FIELDS.indexOf(n) !== -1 && e.target.getAttribute('aria-invalid') === 'true') setInquiryErr(form, n, '');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      msg.textContent = '';
      var v = readInquiry(form);
      if (!validateInquiry(form, v)) { focusFirstInquiryErr(form); return; }
      if (place.direct) {
        var typed = form.elements.placeName ? form.elements.placeName.value.trim() : '';
        place.name = typed || 'Not provided';
        place.type = typed ? placeType(typed) : 'other';
      }

      var body = {
        firstName: v.firstName, lastName: v.lastName, email: v.email, phone: v.phone,
        place: { name: place.name, placeId: place.placeId, address: place.address, phone: place.phone, type: place.type },
        consent: true, source: place.source || 'website-locator', website: v.website
      };
      if (v.nameOnMemorial) body.nameOnMemorial = v.nameOnMemorial;
      if (v.message) body.message = v.message;
      var isBot = !!v.website;

      setBusy(true);
      fetch(CFG.inquiryApi, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (data) { return { status: r.status, ok: r.ok, data: data }; });
      }, function () {
        return { status: 0, ok: false, data: null };
      }).then(function (res) {
        var d = res.data || {};
        var saved = res.ok && d.ok === true;
        var portal = { saved: saved, id: saved && d.id != null ? String(d.id) : '', status: res.status };
        // Bots that fill the hidden field get a quiet "success" and no email copy.
        if (isBot) { done(); return; }

        // Backup copy to the owner's inbox. Skipped on 400 (the family fixes the
        // form and resubmits), so one lead never arrives as two emails.
        var copy = res.status === 400 ? null : sendInquiryCopy(v, place, portal);

        if (saved) {
          track('llc_callback_submit', { form: 'restoration_inquiry', funeral_home: place.name, place_type: place.type, saved_in_portal: 'yes' });
          done();
          return;
        }
        // Portal route not deployed yet (404), or a 2xx we could not confirm: rely on the email copy.
        if (res.status === 404 || (res.ok && !saved)) {
          return copy.then(function (sent) {
            if (sent) {
              track('llc_callback_submit', { form: 'restoration_inquiry', funeral_home: place.name, place_type: place.type, saved_in_portal: 'no' });
              done();
            } else {
              showError('Sorry, we could not send your inquiry right now. Please try again, or call us at' + callLink);
            }
          });
        }
        if (res.status === 400) {
          var shown = applyServerFieldErrors(form, d.fields);
          showError(esc(shown ? 'Please check the highlighted fields.' : (d.message || 'Please check your details and try again.')) +
            (shown ? '' : ' You can also call us at' + callLink));
          focusFirstInquiryErr(form);
          return;
        }
        if (res.status === 429) {
          showError('We received several requests in a short time. Please wait a few minutes and try again, or call us at' + callLink);
          return;
        }
        showError('Sorry, we could not send your inquiry right now. Please try again in a few minutes, or call us at' + callLink);
      }).catch(function () {
        showError('Sorry, we could not send your inquiry right now. Please call us at' + callLink);
      }).then(function () { setBusy(false); });
    });
  }

  /* ---------------------------------------------------------------- Locator */
  function locatorHTML(variant) {
    var id = nextId('zip');
    var head = variant === 'inline'
      ? '<p class="llc-locator__kicker">Funeral Home and Cemetery Locator</p>' +
        '<p class="llc-locator__sub">Enter your ZIP code to see funeral homes and cemeteries near you. Choose yours and send us an inquiry about restoring your loved one\'s memorial. We will reach out to them and to you.</p>'
      : '<p class="llc-locator__kicker">Funeral Home and Cemetery Locator</p>' +
        '<h2 class="llc-locator__title">Find Your Funeral Home or Cemetery</h2>' +
        '<p class="llc-locator__sub">Enter your ZIP code to see funeral homes and cemeteries near you. Choose yours and send us an inquiry about memorial restoration, or call us and we will help.</p>';
    return '' +
      '<div class="llc-locator__panel">' + head +
        '<form class="llc-search" role="search" novalidate>' +
          '<div class="llc-search__field">' + ICON.pin +
            '<label class="llc-sr" for="' + id + '">ZIP code</label>' +
            '<input class="llc-search__input" id="' + id + '" name="zip" type="text" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code" placeholder="Enter ZIP code">' +
          '</div>' +
          '<button type="submit" class="llc-btn llc-btn--gold">' + ICON.search + '<span>Search</span><span class="llc-spin" aria-hidden="true"></span></button>' +
        '</form>' +
        '<div class="llc-msg" role="status" aria-live="polite"></div>' +
        '<div class="llc-callstrip">' +
          '<p class="llc-callstrip__text"><strong>Rather talk to us?</strong> Call Lasting Legacy directly or request a call back.</p>' +
          '<div class="llc-callstrip__actions">' +
            '<a class="llc-bigphone" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>' + esc(CFG.phoneDisplay) + '</span></a>' +
            '<button type="button" class="llc-btn llc-btn--navy llc-btn--sm" data-llc-open="callback">' + ICON.chat + '<span>Request a Call Back</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="llc-results-wrap" aria-live="polite"></div>' +
      '</div>';
  }

  function cardHTML(p, i) {
    var kind = p.kind === 'cemetery' ? 'Cemetery' : 'Funeral home';
    var bits = ['<span class="llc-badge llc-badge--kind">' + esc(p.kindLabel || kind) + '</span>'];
    if (typeof p.distanceMiles === 'number') bits.push('<span>' + esc(p.distanceMiles < 1 ? 'Under 1' : p.distanceMiles.toFixed(1)) + ' mi away</span>');
    if (p.rating) bits.push('<span>&#9733; ' + esc(p.rating.toFixed ? p.rating.toFixed(1) : p.rating) + (p.ratingCount ? ' (' + esc(p.ratingCount) + ')' : '') + '</span>');
    var meta = '<div class="llc-card__meta">' + bits.join('') + '</div>';
    var ask = '<button type="button" class="llc-btn llc-btn--gold" data-llc-fh-ask="' + i + '">' + ICON.chat + '<span>Send an Inquiry</span></button>';
    var call = p.phone ? '<a class="llc-btn llc-btn--ghost llc-btn--sm" href="' + esc(telHref(p.phone)) + '" data-llc-fh-call="' + i + '">' + ICON.phone + '<span>Call</span></a>' : '';
    var dir = p.mapsUri ? '<a class="llc-btn llc-btn--ghost llc-btn--sm" href="' + esc(p.mapsUri) + '" target="_blank" rel="noopener">' + ICON.route + '<span>Directions</span></a>' : '';
    var row2 = (call || dir) ? '<div class="llc-card__row2"' + ((call && dir) ? '' : ' style="grid-template-columns:1fr"') + '>' + call + dir + '</div>' : '';
    return '' +
      '<article class="llc-card">' +
        '<div class="llc-card__top"><span class="llc-card__num">' + (i + 1) + '</span>' +
          '<h4 class="llc-card__name">' + esc(p.name) + '</h4></div>' +
        meta +
        (p.address ? '<p class="llc-card__addr">' + esc(p.address) + '</p>' : '') +
        (p.phone ? '<p class="llc-card__phone">' + esc(p.phone) + '</p>' : '') +
        '<div class="llc-card__actions">' + ask + row2 + '</div>' +
      '</article>';
  }

  function fallbackHTML(text) {
    return '<div class="llc-empty"><p>' + esc(text) + '</p>' +
      '<div class="llc-empty__actions">' +
        '<a class="llc-btn llc-btn--gold" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>Call ' + esc(CFG.phoneDisplay) + '</span></a>' +
        '<button type="button" class="llc-btn llc-btn--ghost" data-llc-open="callback">' + ICON.chat + '<span>Request a Call Back</span></button>' +
      '</div></div>';
  }

  function directPlace(source) {
    return { direct: true, name: '', placeId: '', address: '', phone: '', type: 'other', source: source || 'website-direct' };
  }

  function Locator(root, variant) {
    this.root = root;
    this.variant = variant || 'inline';
    this.places = [];
    this.zip = '';
    if (CFG.direct) {
      // No ZIP lookup: the inquiry form sits right where the locator was.
      root.classList.add('llc-root', 'llc-locator', 'llc-locator--' + this.variant, 'llc-locator--direct');
      root.innerHTML = '<div class="llc-locator__panel"><div class="llc-direct"></div></div>';
      this.input = { focus: function () { var n = root.querySelector('input[name="firstName"]'); if (n) n.focus(); }, value: '' };
      this.search = function () {};
      if (CFG.directUrl) {
        root.querySelector('.llc-direct').innerHTML =
          '<p class="llc-locator__kicker">Memorial Cleaning and Restoration</p>' +
          '<h2 class="llc-locator__title">Honor Their Legacy</h2>' +
          '<p class="llc-locator__sub">Tell us about the memorial and we will follow up with you personally.</p>' +
          '<div class="llc-empty__actions"><a class="llc-btn llc-btn--gold" href="' + esc(CFG.directUrl) + '" data-llc-track="request_service">' + ICON.chat + '<span>' + esc(CFG.directLabel) + '</span></a>' +
          '<a class="llc-btn llc-btn--ghost" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>Call ' + esc(CFG.phoneDisplay) + '</span></a></div>';
        return;
      }
      mountInquiry(root.querySelector('.llc-direct'), directPlace(root.getAttribute('data-llc-source')));
      return;
    }
    root.classList.add('llc-root', 'llc-locator', 'llc-locator--' + this.variant);
    root.innerHTML = locatorHTML(this.variant);
    this.form = root.querySelector('.llc-search');
    this.input = root.querySelector('.llc-search__input');
    this.btn = root.querySelector('.llc-search .llc-btn');
    this.msg = root.querySelector('.llc-msg');
    this.out = root.querySelector('.llc-results-wrap');
    var last = store.get('llc_zip');
    if (last) this.input.value = last;
    var self = this;
    this.input.addEventListener('input', function () { self.input.value = self.input.value.replace(/\D/g, '').slice(0, 5); });
    this.form.addEventListener('submit', function (e) { e.preventDefault(); self.search(self.input.value); });
    root.addEventListener('click', function (e) {
      var call = e.target.closest('[data-llc-fh-call]');
      if (call) {
        var p = self.places[+call.getAttribute('data-llc-fh-call')];
        if (p) {
          track('llc_funeral_home_call', { funeral_home: p.name, zip: self.zip });
          showToast(p, self.zip);
        }
        return;
      }
      var ask = e.target.closest('[data-llc-fh-ask]');
      if (ask) {
        e.preventDefault();
        var q = self.places[+ask.getAttribute('data-llc-fh-ask')];
        if (q && q.name) openInquiry(q);
        else openCallback({ zip: self.zip, source: 'callback_button' });
      }
    });
  }

  Locator.prototype.setMsg = function (text, type) {
    this.msg.className = 'llc-msg' + (type ? ' llc-msg--' + type : '');
    this.msg.textContent = text || '';
  };

  Locator.prototype.search = function (raw) {
    var self = this;
    var zip = String(raw || '').trim();
    this.input.value = zip;
    if (!/^\d{5}$/.test(zip)) {
      this.setMsg('Please enter a valid 5-digit US ZIP code.', 'error');
      this.input.focus();
      return Promise.resolve();
    }
    this.zip = zip;
    store.set('llc_zip', zip);
    track('llc_zip_search', { zip: zip });
    this.setMsg('Looking for funeral homes and cemeteries near ' + zip + '...', 'info');
    this.btn.disabled = true; this.btn.classList.add('is-loading');
    this.out.innerHTML = '<div class="llc-loading" role="status"><span class="llc-spin" aria-hidden="true"></span><span>Searching near ' + esc(zip) + '</span></div>';

    return fetch(CFG.api + '?zip=' + encodeURIComponent(zip), { headers: { Accept: 'application/json' } })
      .then(function (r) {
        return r.json().catch(function () { return { ok: false, code: 'bad_json' }; })
          .then(function (data) { return { status: r.status, data: data }; });
      })
      .then(function (res) {
        var d = res.data || {};
        if (!d.ok) {
          if (d.message) console.warn('[LLC locator]', d.code || res.status, d.message);
          var userFacing = d.code === 'invalid_zip' && d.message
            ? d.message
            : 'We could not load the list right now. Call us and we will help you find your funeral home or cemetery near ' + zip + '.';
          self.setMsg('', '');
          self.out.innerHTML = fallbackHTML(userFacing);
          return;
        }
        self.places = d.results || [];
        self.setMsg('', '');
        if (!self.places.length) {
          self.out.innerHTML = fallbackHTML('We did not find funeral homes or cemeteries near ' + zip + '. Please check the ZIP code, or call us and we will help.');
          return;
        }
        var where = d.location && d.location.formatted_address ? d.location.formatted_address : zip;
        self.out.innerHTML =
          '<div class="llc-results-head"><div><h3>Near ' + esc(zip) + '</h3>' +
          '<p>' + self.places.length + ' funeral homes and cemeteries near ' + esc(where) + '. Choose yours and send an inquiry. We will reach out to them about your loved one\'s memorial.</p></div></div>' +
          '<div class="llc-results">' + self.places.map(function (p, i) { return cardHTML(p, i); }).join('') + '</div>';
      })
      .catch(function (err) {
        console.warn('[LLC locator]', err);
        self.setMsg('', '');
        self.out.innerHTML = fallbackHTML('We could not load the list right now. Call us and we will help you find your funeral home or cemetery.');
      })
      .then(function () { self.btn.disabled = false; self.btn.classList.remove('is-loading'); });
  };

  /* ------------------------------------------------------------------ Modal */
  var modal = null;
  var modalLocator = null;
  var lastFocus = null;

  function buildModal() {
    if (modal) return modal;
    modal = el(
      '<div class="llc-root llc-modal" role="dialog" aria-modal="true" aria-label="Find a funeral home or request a call back">' +
        '<div class="llc-modal__scrim" data-llc-close></div>' +
        '<div class="llc-modal__dialog">' +
          '<div class="llc-modal__head">' +
            '<span class="llc-modal__brand">Lasting Legacy Cleaners</span>' +
            '<div class="llc-modal__head-actions">' +
              '<a class="llc-modal__phone" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>' + esc(CFG.phoneDisplay) + '</span></a>' +
              '<button type="button" class="llc-modal__close" data-llc-close aria-label="Close">&times;</button>' +
            '</div>' +
          '</div>' +
          '<div class="llc-modal__body">' +
            '<div class="llc-view" data-view="locator"><div class="llc-modal-locator"></div></div>' +
            '<div class="llc-view" data-view="callback" hidden>' +
              '<button type="button" class="llc-back" data-llc-view="locator">&larr; Back to search results</button>' +
              '<div class="llc-modal-callback"></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    document.body.appendChild(modal);
    modalLocator = new Locator(modal.querySelector('.llc-modal-locator'), 'modal');
    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-llc-close]')) { closeModal(); return; }
      var v = e.target.closest('[data-llc-view]');
      if (v) showView(v.getAttribute('data-llc-view'));
    });
    // Escape closes from anywhere while open (focus can drop to <body> when views re-render).
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && modal.classList.contains('is-open')) closeModal();
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = modal.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([tabindex="-1"]), select, textarea');
      f = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return modal;
  }

  function showView(name) {
    Array.prototype.forEach.call(modal.querySelectorAll('.llc-view'), function (v) {
      v.hidden = v.getAttribute('data-view') !== name;
    });
    modal.querySelector('.llc-modal__dialog').scrollTop = 0;
  }

  function openModal(view) {
    buildModal();
    if (!modal.classList.contains('is-open')) lastFocus = document.activeElement;
    modal.classList.add('is-open');
    document.body.classList.add('llc-modal-open');
    showView(view);
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('llc-modal-open');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { lastFocus.focus(); } }
  }

  function openLocator(zip) {
    if (CFG.direct && CFG.directUrl) { window.location.href = CFG.directUrl; return; }
    if (CFG.direct) { openInquiry(directPlace()); return; }
    openModal('locator');
    if (zip) modalLocator.search(zip);
    else setTimeout(function () { modalLocator.input.focus(); }, 30);
  }

  function openCallback(prefill) {
    // Place-specific inquiries use the portal form.
    if (prefill && prefill.source === 'locator_card' && prefill.funeralHome) {
      openInquiry({ name: prefill.funeralHome, id: prefill.placeId, address: prefill.funeralHomeAddress, phone: prefill.funeralHomePhone, kind: prefill.placeKind, mapsUri: prefill.placeMapsUri });
      return;
    }
    openModal('callback');
    var box = modal.querySelector('.llc-modal-callback');
    mountCallback(box, prefill || {});
    setTimeout(function () { var n = box.querySelector('input[name="name"]'); if (n) n.focus(); }, 30);
  }

  // place: a locator result ({ name, id, address, phone, kind, mapsUri }) or a contract-shaped place.
  function openInquiry(place) {
    var pl = place && place.direct ? place : placeFromResult(place);
    if (!pl.name && !pl.direct) { openCallback({ source: 'callback_button' }); return; }
    openModal('callback');
    var box = modal.querySelector('.llc-modal-callback');
    mountInquiry(box, pl);
    track('llc_inquiry_open', { funeral_home: pl.name, place_type: pl.type });
    setTimeout(function () {
      var n = box.querySelector('input[name="firstName"]');
      if (n && !box.contains(document.activeElement)) n.focus();
    }, 30);
  }

  /* ------------------------------------------------------------------ Toast */
  var toast = null, toastTimer = null;
  function showToast(place, zip) {
    if (!toast) {
      toast = el('<div class="llc-root llc-toast" role="status" aria-live="polite"><p></p>' +
        '<button type="button" class="llc-btn llc-btn--gold llc-btn--sm" data-llc-toast-cb>Send an Inquiry</button>' +
        '<button type="button" class="llc-toast__x" aria-label="Dismiss">&times;</button></div>');
      document.body.appendChild(toast);
      toast.querySelector('.llc-toast__x').addEventListener('click', function () { toast.classList.remove('is-show'); });
    }
    toast.querySelector('p').innerHTML = '<strong>Calling ' + esc(place.name) + '?</strong> Ask them to call Lasting Legacy at ' + esc(CFG.phoneDisplay) + ' about restoring your loved one\'s memorial. Or send us an inquiry and we will reach out.';
    var b = toast.querySelector('[data-llc-toast-cb]');
    b.onclick = function () {
      toast.classList.remove('is-show');
      openInquiry(place);
    };
    toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-show'); }, 15000);
  }

  /* ------------------------------------------------------ Sitewide CTAs */
  function findAction() {
    // On the home page, "Find" scrolls to the existing provider section; elsewhere it opens the modal.
    return document.getElementById('funreal') ? 'scroll' : 'modal';
  }

  function buildTopbar() {
    if (!CFG.showTopbar || document.querySelector('.llc-topbar')) return;
    var bar = el(
      '<div class="llc-root llc-topbar" role="region" aria-label="Contact Lasting Legacy">' +
        '<div class="llc-topbar__inner">' +
          '<div class="llc-topbar__msg"><strong>Now scheduling spring 2027</strong> memorial cleanings and restorations.</div>' +
          (CFG.directUrl ? '<a class="llc-topbar__m" href="' + esc(CFG.directUrl) + '" data-llc-track="request_service"><strong>Now booking spring 2027.</strong> Reserve a date &rsaquo;</a>' : '') +
          '<div class="llc-topbar__actions">' +
            '<a class="llc-topbar__phone" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>' + esc(CFG.phoneDisplay) + '</span></a>' +
            '<button type="button" class="llc-btn llc-btn--gold llc-btn--sm" data-llc-open="locator">' + (CFG.direct ? ICON.chat + '<span>' + esc(CFG.directLabel) + '</span>' : ICON.pin + '<span>Find a Funeral Home</span>') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
    var header = document.querySelector('.elementor-location-header');
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header);
    else document.body.insertBefore(bar, document.body.firstChild);
  }

  function buildDock() {
    if (!CFG.showDock || document.querySelector('.llc-dock')) return;
    var dock = el(
      '<div class="llc-root llc-dock" role="region" aria-label="Quick contact">' +
        '<a class="llc-btn llc-btn--gold llc-dock__call" href="' + TEL + '" data-llc-track="call_us" aria-label="Call Lasting Legacy at ' + esc(CFG.phoneDisplay) + '">' + ICON.phone +
          '<span class="llc-dock__d">Call ' + esc(CFG.phoneDisplay) + '</span><span class="llc-dock__m">Call Now<small>' + esc(CFG.phoneDisplay) + '</small></span></a>' +
        '<button type="button" class="llc-btn llc-btn--navy" data-llc-open="locator">' + (CFG.direct
          ? ICON.chat + '<span class="llc-dock__d">' + esc(CFG.directLabel) + '</span><span class="llc-dock__m">Spring 2027<small>Reserve a date</small></span></button>'
          : ICON.pin + '<span class="llc-dock__d">Find a Funeral Home</span><span class="llc-dock__m">Find Funeral Home<small>Search by ZIP</small></span></button>') +
      '</div>'
    );
    document.body.appendChild(dock);
    document.body.classList.add('llc-has-dock');
    // Desktop only (CSS-gated): hide the floating dock while a locator or form is in view,
    // so it never covers results or form fields.
    if ('IntersectionObserver' in window) {
      var visible = new Set();
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target); });
        dock.classList.toggle('is-tucked', visible.size > 0);
      }, { threshold: 0.15 });
      var watch = function () {
        Array.prototype.forEach.call(document.querySelectorAll('.llc-locator:not(.llc-locator--modal), form[data-llc-formspree], .llc-band'), function (n) {
          if (!n.__llcWatched) { n.__llcWatched = true; io.observe(n); }
        });
      };
      watch();
      setTimeout(watch, 1500);
    }
  }

  function buildBand() {
    if (!CFG.showBand || document.querySelector('[data-llc-locator]') || document.querySelector('.llc-band')) return;
    var band = el('<section class="llc-root llc-band" aria-label="Find a funeral home"><div data-llc-locator="band"></div></section>');
    var footer = document.querySelector('.elementor-location-footer, footer');
    if (footer && footer.parentNode) footer.parentNode.insertBefore(band, footer);
    else document.body.appendChild(band);
  }

  // Direct mode: the main site collects nothing itself. Every form becomes a button to the landing page.
  function replaceFormsWithButton() {
    if (!(CFG.direct && CFG.directUrl)) return;
    Array.prototype.forEach.call(document.querySelectorAll('form[data-llc-formspree], form.elementor-form'), function (form) {
      if (form.closest('.llc-root')) return;
      var box = el('<div class="llc-root llc-locator llc-locator--inline llc-locator--direct"><div class="llc-locator__panel">' +
        '<p class="llc-locator__kicker">Now Scheduling Spring 2027</p>' +
        '<h2 class="llc-locator__title">Reserve a Spring 2027 Cleaning</h2>' +
        '<p class="llc-locator__sub">Spring 2027 cleanings and memorial restorations are being scheduled now. Tell us about the memorial and we will follow up with you personally.</p>' +
        '<div class="llc-empty__actions"><a class="llc-btn llc-btn--gold" href="' + esc(CFG.directUrl) + '" data-llc-track="request_service">' + ICON.chat + '<span>' + esc(CFG.directLabel) + '</span></a>' +
        '<a class="llc-btn llc-btn--ghost" href="' + TEL + '" data-llc-track="call_us">' + ICON.phone + '<span>Call ' + esc(CFG.phoneDisplay) + '</span></a></div></div></div>');
      form.parentNode.replaceChild(box, form);
    });
  }

  function mountInlineLocators() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-llc-locator]'), function (node) {
      if (node.__llc) return;
      node.__llc = new Locator(node, node.getAttribute('data-llc-locator') || 'inline');
    });
  }

  function firstInlineLocator() {
    var n = document.querySelector('#funreal [data-llc-locator]') || document.querySelector('[data-llc-locator]');
    return n && n.__llc;
  }

  /* --------------------------------------------------------- Global clicks */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var opener = t.closest('[data-llc-open]');
    if (opener) {
      e.preventDefault();
      var what = opener.getAttribute('data-llc-open');
      if (what === 'callback') {
        var loc = opener.closest('.llc-locator');
        var zip = loc && loc.__llcZip ? loc.__llcZip : (store.get('llc_zip') || '');
        openCallback({ zip: zip, source: 'callback_button' });
        return;
      }
      if (what === 'locator') {
        track('llc_find_funeral_home_click', { from: opener.closest('.llc-dock') ? 'dock' : opener.closest('.llc-topbar') ? 'topbar' : 'other' });
        if (CFG.direct && CFG.directUrl) { window.location.href = CFG.directUrl; return; }
        if (findAction() === 'scroll' && !opener.closest('.llc-modal')) {
          var sec = document.getElementById('funreal');
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          var il = firstInlineLocator();
          if (il) setTimeout(function () { try { il.input.focus({ preventScroll: true }); } catch (x) { il.input.focus(); } }, 600);
        } else {
          openLocator();
        }
        return;
      }
    }

    // Existing "Find a Trusted Provider" buttons point to #funreal. On pages without that
    // section (e.g. Our Work) open the locator instead of jumping nowhere.
    var a = t.closest('a[href]');
    if (a) {
      var href = a.getAttribute('href') || '';
      if (/#funreal$/.test(href)) {
        if (document.getElementById('funreal')) {
          var il2 = firstInlineLocator();
          if (il2) setTimeout(function () { try { il2.input.focus({ preventScroll: true }); } catch (x) { il2.input.focus(); } }, 700);
        } else {
          e.preventDefault();
          openLocator();
        }
        return;
      }
      if (/^tel:/i.test(href) && !a.hasAttribute('data-llc-fh-call')) {
        track('llc_call_us_click', { location: a.closest('.llc-dock') ? 'dock' : a.closest('.llc-topbar') ? 'topbar' : 'page' });
      }
    }
  });

  /* -------------------------------------------------------------- Boot */
  function boot() {
    buildTopbar();
    buildBand();
    replaceFormsWithButton();
    mountInlineLocators();
    buildDock();
    // If someone lands on /#funreal, focus the search box.
    if (window.location.hash === '#funreal') {
      var il = firstInlineLocator();
      if (il) setTimeout(function () { try { il.input.focus({ preventScroll: true }); } catch (x) { il.input.focus(); } }, 800);
    }
    // Deep link support: /?zip=46062 runs a search immediately.
    var m = /[?&]zip=(\d{5})(?:&|$)/.exec(window.location.search);
    if (m) {
      var target = firstInlineLocator();
      if (target) { target.search(m[1]); target.root.scrollIntoView({ block: 'start' }); }
      else openLocator(m[1]);
    }
  }

  // Keep the current ZIP on the locator root so "Request a Call Back" can prefill it.
  var origSearch = Locator.prototype.search;
  Locator.prototype.search = function (z) {
    this.root.__llcZip = String(z || '').trim();
    return origSearch.call(this, z);
  };

  window.LLCConnect = { openLocator: openLocator, openCallback: openCallback, openInquiry: openInquiry, config: CFG };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
