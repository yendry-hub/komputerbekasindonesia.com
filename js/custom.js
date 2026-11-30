/**
 * komputerbekasindonesia.com — Lightweight UI, WhatsApp Tracking & Built-in Visitor Counter
 * Zero external library dependencies for maximum Core Web Vitals performance.
 */
(function () {
  'use strict';

  var CONFIG = {
    siteId: 'komputerbekasindonesia.com',
    // Google Ads Conversion ID untuk klik WA/Telepon
    adsConversionSendTo: 'AW-783745259/APiECIyovZYBEOuB3PUC',
    // GRATIS: Isi dengan URL Web App Google Apps Script Anda untuk mencatat klik WA
    // ke Google Sheets + menampilkan Built-in Visitor Counter global di footer.
    // Contoh: 'https://script.google.com/macros/s/AKfycb.../exec'
    trackerEndpoint: 'https://script.google.com/macros/s/AKfycbwRpTD7CtcyxjXY72J2xg4huI3_654XPYrBumgbr0D0LYCL9en74V_p8kMzcqwhkyY/exec'
  };

  /* 1. Sticky Header Shadow & Mobile Menu Toggle */
  var header = document.getElementById('siteHeader');
  var navToggle = document.getElementById('navToggle');
  var navLinks = document.getElementById('navLinks');

  if (header) {
    window.addEventListener('scroll', function () {
      header.classList.toggle('scrolled', window.scrollY > 24);
    }, { passive: true });
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', function () {
      var isOpen = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });

    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navLinks.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* 2. Helper: Send Beacon / Keepalive POST (kompatibel dengan Google Apps Script) */
  function postEvent(url, payload) {
    if (!url) return;
    try {
      var params = new URLSearchParams(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, params);
      } else {
        fetch(url, {
          method: 'POST',
          body: params,
          mode: 'no-cors',
          keepalive: true
        }).catch(function () {});
      }
    } catch (e) {
      // Abaikan error jaringan agar tidak mengganggu pembukaan WhatsApp
    }
  }

  /* 3. Local Diagnostic Counter (akses cepat via ?stats=1) */
  function recordLocalEvent(key) {
    try {
      var data = JSON.parse(localStorage.getItem('kbi_local_stats') || '{}');
      data[key] = (data[key] || 0) + 1;
      data.lastUpdated = new Date().toISOString();
      localStorage.setItem('kbi_local_stats', JSON.stringify(data));
      return data;
    } catch (e) {
      return {};
    }
  }

  /* 4. Universal WhatsApp, Phone & Email Click Tracking */
  document.querySelectorAll('[data-wa-track]').forEach(function (el) {
    el.addEventListener('click', function () {
      var locationTag = el.getAttribute('data-wa-track') || 'unknown';

      // a) Kirim ke Google Sheets via Google Apps Script (jika trackerEndpoint diisi)
      postEvent(CONFIG.trackerEndpoint, {
        type: 'wa_click',
        site: CONFIG.siteId,
        button: locationTag,
        page_url: window.location.href
      });

      // b) Kirim ke Google Analytics 4 (GA4) & Google Ads Conversion
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'whatsapp_click', {
          event_category: 'engagement',
          event_label: locationTag,
          site_domain: CONFIG.siteId
        });
        if (CONFIG.adsConversionSendTo) {
          window.gtag('event', 'conversion', {
            send_to: CONFIG.adsConversionSendTo
          });
        }
      }

      // c) Catat statistik lokal browser
      recordLocalEvent('wa_clicks');
    });
  });

  document.querySelectorAll('[data-phone-track]').forEach(function (el) {
    el.addEventListener('click', function () {
      var locationTag = el.getAttribute('data-phone-track') || 'phone';
      postEvent(CONFIG.trackerEndpoint, {
        type: 'phone_click',
        site: CONFIG.siteId,
        button: locationTag,
        page_url: window.location.href
      });
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'phone_click', {
          event_category: 'engagement',
          event_label: locationTag,
          site_domain: CONFIG.siteId
        });
        if (CONFIG.adsConversionSendTo) {
          window.gtag('event', 'conversion', {
            send_to: CONFIG.adsConversionSendTo
          });
        }
      }
      recordLocalEvent('phone_clicks');
    });
  });

  document.querySelectorAll('[data-email-track]').forEach(function (el) {
    el.addEventListener('click', function () {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'email_click', {
          event_category: 'engagement',
          event_label: 'email_contact',
          site_domain: CONFIG.siteId
        });
      }
    });
  });

  /* 5. Built-in Visitor Counter (Zero Third-Party Spam) */
  function initVisitorCounter() {
    var badge = document.getElementById('visitorCounterBadge');
    var textEl = document.getElementById('visitorCounterText');
    if (!badge || !textEl) return;

    var sessionKey = 'kbi_visit_counted';
    var alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(sessionKey) === '1';
      if (!alreadyCounted) {
        sessionStorage.setItem(sessionKey, '1');
        recordLocalEvent('local_visits');
      }
    } catch (e) {}

    // Jika Google Apps Script Web App sudah dipasang, tampilkan angka global real-time
    if (CONFIG.trackerEndpoint) {
      var endpointUrl = CONFIG.trackerEndpoint +
        '?type=visit&site=' + encodeURIComponent(CONFIG.siteId) +
        '&hit=' + (alreadyCounted ? '0' : '1');

      fetch(endpointUrl, { method: 'GET', cache: 'no-store' })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (data && typeof data.total === 'number') {
            var totalFmt = data.total.toLocaleString('id-ID');
            var todayFmt = typeof data.today === 'number' ? data.today.toLocaleString('id-ID') : null;
            textEl.textContent = todayFmt
              ? 'Pengunjung Hari Ini: ' + todayFmt + ' | Total: ' + totalFmt
              : 'Total Pengunjung: ' + totalFmt;
            badge.hidden = false;
          }
        })
        .catch(function () {});
      return;
    }

    // Mode pengecekan pribadi pemilik via URL ?stats=1
    if (window.location.search.indexOf('stats=1') !== -1) {
      try {
        var local = JSON.parse(localStorage.getItem('kbi_local_stats') || '{}');
        textEl.textContent = 'Stats Perangkat Ini — Kunjungan: ' + (local.local_visits || 0) +
          ' | Klik WA: ' + (local.wa_clicks || 0);
        badge.hidden = false;
      } catch (e) {}
    }
  }

  initVisitorCounter();
})();
