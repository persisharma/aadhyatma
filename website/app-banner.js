/*
 * App banner for every subpage (the six home pages have their own; /get/ is the store hand-off itself).
 *
 * On an Android phone or an iPhone/iPad, a slim strip at the very top of the page: icon, "Vedansh · free · Gita,
 * Panchang, Japa" and a "Get the app" button that goes to /get/, which picks the right store. The page itself never
 * redirects. iOS Safari skips it on a page that carries Apple's own Smart App Banner tag. Closing it hides it for
 * 14 days (same key as the banner script.js used to show, so anyone who closed that one stays closed).
 *
 * Load it synchronously as the first thing inside <body> (<script src="/app-banner.js"></script>): the strip is then
 * in place before the page paints, so nothing jumps. Fixed top bars ([data-bar], .vc-bar) sit just under the strip
 * and slide up to the top as it scrolls away; sticky bars need nothing.
 *
 * Tags: utm_source is the page path ("/pandit/mk-shastri/" gives pandit-mk-shastri, the source the page's own app
 * links use, so /stats/ credits the page that brought the tap), utm_medium=banner. Tests: app/tests/app-banner.test.mjs.
 */
(function () {
  'use strict';
  var KEY = 'vedansh-banner-closed', WAIT = 14 * 864e5;
  // [brand, line, button, close]: the words the classic pages' banner has always used.
  var TEXT = {
    en: ['Vedansh', 'Free · Gita, Panchang, Japa', 'Get the app', 'Close'],
    hi: ['वेदांश', 'मुफ़्त · गीता, पंचांग, जप', 'ऐप पाएँ', 'बंद करें'],
    gu: ['વેદાંશ', 'મફત · ગીતા, પંચાંગ, જપ', 'એપ મેળવો', 'બંધ કરો'],
    kn: ['ವೇದಾಂಶ', 'ಉಚಿತ · ಗೀತೆ, ಪಂಚಾಂಗ, ಜಪ', 'ಆ್ಯಪ್ ಪಡೆಯಿರಿ', 'ಮುಚ್ಚಿ'],
    mr: ['वेदांश', 'मोफत · गीता, पंचांग, जप', 'ॲप मिळवा', 'बंद करा'],
    te: ['వేదాంశ్', 'ఉచితం · గీత, పంచాంగం, జపం', 'యాప్ పొందండి', 'మూసివేయండి']
  };
  function sourceOf(path) {
    return (path.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '-').toLowerCase() || 'home').slice(0, 40);
  }
  function phoneOf(ua, touchPoints) {
    if (/Android/i.test(ua)) return 'android';
    // iPadOS reports itself as a Mac, so a Mac with touch points is an iPad (same test as /get/).
    if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ios';
    return null;
  }
  function isDark(color) {
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(color || '');
    if (!m || m[4] === '0') return null;
    return 0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3] < 128;
  }
  window.vedanshAppBanner = { TEXT: TEXT, sourceOf: sourceOf, phoneOf: phoneOf, isDark: isDark };

  var doc = document, root = doc.documentElement, body = doc.body;
  var ua = navigator.userAgent || '';
  var phone = phoneOf(ua, navigator.maxTouchPoints || 0);
  if (!body || !phone || root.classList.contains('vab-on')) return;
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Snapchat|Twitter|LinkedInApp|GSA\//.test(ua);
  var iosSafari = phone === 'ios' && !inApp && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
  if (iosSafari && doc.querySelector('meta[name="apple-itunes-app"]')) return;
  try { if (Date.now() - Number(localStorage.getItem(KEY) || 0) < WAIT) return; } catch (e) { /* private mode */ }

  // Styled like the phone's own smart app banner (iOS Safari / App Store): a neutral system bar in the system font
  // and a small grey capsule with bold blue text, so it reads as the phone's strip and not as one more page button.
  // The blues and greys are a shade deeper than Apple's so text keeps 4.5:1 on the capsule and the bar.
  var style = doc.createElement('style');
  style.textContent =
    '.vab{position:relative;z-index:61;display:flex;align-items:center;gap:10px;padding:10px 12px 10px 4px;' +
      'box-sizing:border-box;font:400 15px/1.3 -apple-system,BlinkMacSystemFont,system-ui,Roboto,"Noto Sans",' +
      '"Noto Sans Devanagari",sans-serif;-webkit-font-smoothing:antialiased;text-align:left}' +
    '.vab-light{--vab-dim:#6c6c70;background:#f2f2f7;color:#000;border-bottom:1px solid rgba(60,60,67,.18)}' +
    '.vab-dark{--vab-dim:#98989f;background:#1c1c1e;color:#fff;border-bottom:1px solid rgba(84,84,88,.6)}' +
    '.vab-x{flex:none;width:30px;height:44px;margin:0 -6px 0 0;padding:0;border:0;background:none;' +
      'color:var(--vab-dim);font:400 22px/1 -apple-system,system-ui,sans-serif;cursor:pointer}' +
    '.vab img{flex:none;width:44px;height:44px;border-radius:10px;box-shadow:0 0 0 1px rgba(0,0,0,.08)}' +
    '.vab-text{flex:1;min-width:0;display:flex;flex-direction:column}' +
    // Pages style [lang="hi"] (font, line-height 1.75); the banner's own text ignores that, so it is the same everywhere.
    '.vab [lang]{font-family:inherit;line-height:inherit;letter-spacing:normal}' +
    // One line each, cut with "…" like the phone's banner; the padding keeps Devanagari marks inside the clip.
    '.vab-text b,.vab-text small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:.12em 0}' +
    '.vab-text b{font-weight:600;font-size:15px}' +
    '.vab-text small{font-size:12.5px;color:var(--vab-dim)}' +
    '.vab-go{flex:none;padding:5px 15px;border-radius:999px;background:rgba(118,118,128,.12);color:#005ec4;' +
      'font-weight:700;font-size:14px;line-height:1.4;text-decoration:none;white-space:nowrap}' +
    '.vab-dark .vab-go{background:rgba(118,118,128,.24);color:#5aa9ff}' +
    'html.vab-on [data-bar],html.vab-on .vc-bar{top:var(--vab-top,0px)!important}';

  var lang = (root.lang || 'en').slice(0, 2).toLowerCase();
  if (!TEXT[lang]) lang = 'en';
  // Hindi and English both go in, marked like the page's own text, so a page with its own हि/EN switch (/pandit/)
  // flips the banner with everything else; on a page without one, the other language is removed below.
  var langs = lang === 'hi' || lang === 'en' ? ['hi', 'en'] : [lang];
  function both(i, tag) {
    return langs.map(function (l) { return '<' + tag + ' class="' + l + '" lang="' + l + '">' + TEXT[l][i] + '</' + tag + '>'; }).join('');
  }
  var href = '/get/?utm_source=' + encodeURIComponent(sourceOf(location.pathname)) + '&utm_medium=banner';

  var dark = isDark(getComputedStyle(body).backgroundColor);
  if (dark === null) dark = isDark(getComputedStyle(root).backgroundColor);
  var bar = doc.createElement('aside');
  bar.className = 'vab ' + (dark ? 'vab-dark' : 'vab-light');
  bar.setAttribute('aria-label', TEXT[lang][0]);
  bar.innerHTML =
    '<button class="vab-x" type="button" aria-label="' + TEXT[lang][3] + '">&times;</button>' +
    '<img src="/images/icon-68.webp" width="40" height="40" alt="">' +
    '<span class="vab-text">' + both(0, 'b') + both(1, 'small') + '</span>' +
    '<a class="vab-go" href="' + href + '">' + both(2, 'span') + '</a>';
  doc.head.appendChild(style);
  body.insertBefore(bar, body.firstChild);

  if (langs.length > 1) {
    var shown = langs.filter(function (l) { return getComputedStyle(bar.querySelector('b.' + l)).display !== 'none'; });
    if (shown.length !== 1) {
      Array.prototype.forEach.call(bar.querySelectorAll('[lang]'), function (el) { if (el.lang !== lang) el.remove(); });
    }
  }

  function place() {
    root.style.setProperty('--vab-top', Math.max(0, bar.offsetHeight - window.scrollY) + 'px');
  }
  root.classList.add('vab-on');
  place();
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);

  bar.querySelector('.vab-x').addEventListener('click', function () {
    removeEventListener('scroll', place);
    removeEventListener('resize', place);
    root.classList.remove('vab-on');
    root.style.removeProperty('--vab-top');
    bar.remove();
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* closes for this page only */ }
  });
})();
