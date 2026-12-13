// Face Couture app mode: native tab bar, native save/share, haptics.
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('fc-app');
  var Cap = window.Capacitor || null;
  var P = (Cap && Cap.Plugins) || {};
  var isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());

  function tap(style) { if (window.FCNative) window.FCNative.tap(style); }

  // ---------- bottom tab bar (drives the studio's existing tabs) ----------
  // every AI feature lives in the Studio tab's AI Studio; the website's older AI tab is never shown in the app
  var ICONS = {
    edit: '<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    beauty: '<path d="M9 21h6"/><path d="M10 21V11h4v10"/><path d="M10 11l1-6.5c.2-1 1.8-1 2 0l1 6.5"/>',
    frames: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><rect x="7.5" y="7.5" width="9" height="9" rx="1.5"/>',
    formats: '<rect x="3" y="6" width="8" height="12" rx="1.6"/><rect x="13" y="9" width="8" height="6" rx="1.4"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/>',
    share: '<path d="M12 15V3.5"/><path d="M7.5 8L12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>'
  };
  var LABELS = { edit: 'Studio', beauty: 'Beauty', frames: 'Frames', formats: 'Formats', video: 'Video', share: 'Save' };

  function buildTabBar() {
    if (document.getElementById('fcTabBar')) return;
    var src = document.querySelectorAll('nav.tabs button[data-tab]');
    if (!src.length) return;
    var bar = document.createElement('nav');
    bar.id = 'fcTabBar';
    bar.setAttribute('aria-label', 'Studio sections');
    Array.prototype.forEach.call(src, function (b) {
      var t = b.dataset.tab;
      if (!ICONS[t]) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.tab = t;
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[t] + '</svg><span>' + LABELS[t] + '</span>';
      btn.addEventListener('click', function () {
        tap('LIGHT');
        b.click();
        if (!inStudio()) { sync(); return; }
        var ws = document.querySelector('.workspace');
        if (ws && !ws.classList.contains('expanded')) { var ex = document.getElementById('expandPhoto'); if (ex) ex.click(); }
        var pnl = document.querySelector('.workspace.expanded .panel');
        if (pnl) { pnl.scrollTo({ top: 0, behavior: 'smooth' }); sync(); return; }
        var panel = document.querySelector('.panel');
        var stage = document.querySelector('.stage');
        var target = (t === 'edit' || !panel) ? (stage || panel) : panel;
        if (target) {
          var head = document.querySelector('header');
          var y = target.getBoundingClientRect().top + window.scrollY - (head ? head.offsetHeight : 0) - 4;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
        sync();
      });
      btn.hidden = b.hidden; if (b.hidden) new MutationObserver(function () { btn.hidden = b.hidden; }).observe(b, { attributes: true, attributeFilter: ['hidden'] });
      bar.appendChild(btn);
    });
    document.body.appendChild(bar);
    sync();
  }
  function sync() {
    var active = document.querySelector('nav.tabs button.active');
    var t = active ? active.dataset.tab : 'edit';
    Array.prototype.forEach.call(document.querySelectorAll('#fcTabBar button'), function (x) {
      x.classList.toggle('on', x.dataset.tab === t);
    });
  }

  // ---------- welcome screen vs. full-screen studio ----------
  function inStudio() { return root.classList.contains('fc-studio'); }
  function enterStudio() {
    if (!inStudio()) root.classList.add('fc-studio');
    var ws = document.querySelector('.workspace');
    var ex = document.getElementById('expandPhoto');
    if (ws && ex && !ws.classList.contains('expanded')) ex.click();
    addNewPhotoButton();
    addToolStrip();
    sync();
  }
  function addNewPhotoButton() {
    if (document.getElementById('fcStudioBar')) return;
    var stage = document.querySelector('.stage');
    if (!stage) return;
    var bar = document.createElement('div');
    bar.id = 'fcStudioBar';
    var logo = document.querySelector('header .logoSvg');
    bar.innerHTML = '<button type="button" class="fcNew">＋ Photo</button>' + (logo ? '<img alt="" src="' + logo.getAttribute('src') + '">' : '') + '<button type="button" class="fcSave">Save</button>';
    bar.querySelector('.fcNew').addEventListener('click', function () { tap('LIGHT'); var f = document.getElementById('file'); if (f) f.click(); });
    bar.querySelector('.fcSave').addEventListener('click', function () {
      tap('MEDIUM');
      var s = document.getElementById('saveBarBtn');
      if (s && document.body.classList.contains('ownPhoto')) s.click();
      else { var q = document.getElementById('quickSave'); if (q) q.click(); }
    });
    stage.insertBefore(bar, stage.firstChild);
  }
  // ---------- quick tools strip: every tool one tap away ----------
  var TOOLS = [
    ['Looks', { tab: 'edit', find: 'Finishes' }], ['Blemish', { tab: 'beauty', group: 'Skin', ctl: 'beauty-blemish' }], ['Smooth skin', { tab: 'beauty', group: 'Skin', ctl: 'beauty-smooth' }],
    ['Lipstick', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-tint' }], ['Gloss', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-gloss' }], ['Lashes', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-lashes' }], ['Liner', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-eyeLiner' }],
    ['Eyeshadow', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-eyeShadow' }], ['Blush', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-blush' }], ['Contour', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-contour' }],
    ['Brows', { tab: 'beauty', group: 'Makeup', ctl: 'beauty-browMakeup' }], ['Eye lift', { tab: 'beauty', group: 'Facial features', ctl: 'beauty-eyeLift' }],
    ['Nose', { tab: 'beauty', group: 'Facial features', ctl: 'beauty-nose' }], ['Hair', { tab: 'beauty', group: 'Hair', ctl: 'beauty-hairShine' }],
    ['Crop', { click: '#quickCrop' }], ['Rotate', { click: '#quickRotate' }], ['Caption', { tab: 'edit', find: 'Add a caption' }]
  ];
  function goTool(t) {
    tap('LIGHT');
    if (t.click) { var c = document.querySelector(t.click); if (c) c.click(); return; }
    var tb = document.querySelector('nav.tabs button[data-tab="' + t.tab + '"]'); if (tb) tb.click();
    if (t.group) { var gb = Array.prototype.find.call(document.querySelectorAll('.beautyGroups button'), function (b) { return b.textContent.trim() === t.group; }); if (gb && !gb.classList.contains('active') && gb.getAttribute('aria-pressed') !== 'true') gb.click(); }
    setTimeout(function () {
      var target = null;
      if (t.ctl) { var inp = document.getElementById(t.ctl); target = inp && (inp.closest('.range') || inp); }
      if (t.find) target = Array.prototype.find.call(document.querySelectorAll('#edit h2,#edit h3,#edit summary'), function (h) { return h.textContent.indexOf(t.find) > -1; });
      if (!target) return;
      if (target.tagName === 'SUMMARY' && target.parentNode && !target.parentNode.open) target.parentNode.open = true;
      var panel = document.querySelector('.workspace.expanded .panel');
      var head = (document.getElementById('fcTools') ? document.getElementById('fcTools').offsetHeight : 0) + (document.querySelector('.editorActions') ? document.querySelector('.editorActions').offsetHeight : 0) + 12;
      if (panel) { var y = target.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - head; panel.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
      else target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      target.classList.add('fcFlash'); setTimeout(function () { target.classList.remove('fcFlash'); }, 1600);
      sync();
    }, 350);
  }
  function addToolStrip() {
    if (document.getElementById('fcTools')) return;
    var panel = document.querySelector('.panel'); if (!panel) return;
    var strip = document.createElement('div'); strip.id = 'fcTools'; strip.setAttribute('aria-label', 'Quick tools');
    TOOLS.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; if (/^(Lipstick|Gloss|Lashes|Liner|Eyeshadow|Blush|Contour|Brows)$/.test(x[0])) b.dataset.wo = '1'; b.onclick = function () { goTool(x[1]); }; strip.appendChild(b); });
    panel.insertBefore(strip, panel.firstChild);
  }

  function watchStudio() {
    var sample = document.getElementById('heroSample');
    if (sample) sample.addEventListener('click', function () { setTimeout(enterStudio, 50); });
    // the quiz's "See it on the sample first" shows the result in the studio
    document.addEventListener('click', function (ev) { if (ev.target && ev.target.closest && ev.target.closest('#quizSample')) setTimeout(enterStudio, 400); }, true);
    var check = function () { if (document.body.classList.contains('ownPhoto')) enterStudio(); };
    if (window.MutationObserver) new MutationObserver(check).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    check();
  }


  // ---------- native behaviour: back button, offline notice, outside links, review prompt ----------
  function toastMsg(t) { try { if (typeof window.toast === 'function') window.toast(t); } catch (e) {} }
  function setupNative() {
    if (!isNative) return;
    // Android back button: close an open sheet first, never drop the user out mid-edit
    // facecouture://pack (the "Make a Platform Pack" App Shortcut) opens Platform Pack
    if (P.App && P.App.addListener) P.App.addListener('appUrlOpen', function (e) {
      if (!e || !/^facecouture:\/\/pack/i.test(e.url || '')) return;
      if (document.body.classList.contains('ownPhoto')) { enterStudio(); goPack(); return; }
      var c = document.getElementById('fcPackCard'); if (c) { try { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (x) {} c.classList.add('fcFlash'); setTimeout(function () { c.classList.remove('fcFlash'); }, 1600); }
    });
    if (P.App && P.App.addListener) P.App.addListener('backButton', function () {
      var open = document.querySelector('.proSheet.show,.proSheet.open,#photoSheet.show,#cropSheet.show,#cropSheet.open');
      if (open) { var c = open.querySelector('[data-close],.close,button[aria-label*="lose"],#photoSheetDone'); if (c) c.click(); else open.classList.remove('show', 'open'); return; }
      if (inStudio()) { toastMsg('Tap Save to keep your photo. Press back again to leave.'); if (window.__fcBackArm) { P.App.exitApp(); } window.__fcBackArm = true; setTimeout(function () { window.__fcBackArm = false; }, 2500); return; }
      P.App.exitApp();
    });
    // connection notice (beauty tools work offline; AI tools need a connection)
    if (P.Network && P.Network.addListener) P.Network.addListener('networkStatusChange', function (s) {
      root.classList.toggle('fc-offline', !s.connected);
      toastMsg(s.connected ? 'Back online.' : 'You are offline. Looks, beauty tools and saving still work.');
    });
    // links to other sites open in the in-app browser sheet
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href^="http"]');
      if (!a || a.hasAttribute('download')) return;
      ev.preventDefault();
      if (P.Browser) P.Browser.open({ url: a.href, presentationStyle: 'popover' }); else window.open(a.href, '_blank');
    }, true);
    // ask for a store rating only after a few successful saves (never gated or rewarded)
    window.addEventListener('fc:saved', function () {
      try {
        var n = +(localStorage.getItem('fc-saves') || 0) + 1; localStorage.setItem('fc-saves', n);
        var asked = localStorage.getItem('fc-review-asked');
        if (n >= 3 && !asked && P.InAppReview && P.InAppReview.requestReview) { localStorage.setItem('fc-review-asked', '1'); setTimeout(function () { P.InAppReview.requestReview(); }, 1500); }
      } catch (e) {}
    });
  }

  // the full-screen editor only opens once the studio is showing; on the welcome screen (for example after
  // choosing "For men", which switches the Beauty Lab group) it would cover the screen and freeze every button
  function guardEditor() {
    if (typeof window.setExpandedPreview !== 'function' || window.setExpandedPreview.__fcGuard) return;
    var orig = window.setExpandedPreview;
    var guarded = function (expanded) { if (expanded && !inStudio()) return; return orig.apply(this, arguments); };
    guarded.__fcGuard = true; window.setExpandedPreview = guarded;
    var ws = document.querySelector('.workspace');
    if (ws && ws.classList.contains('expanded') && !inStudio()) orig(false);
  }

  // website-style file tools are left out of the app: the ZIP set (Platform Pack saves every size to Photos)
  // and the project file (.json) save/open
  function hideFileTools() {
    var batch = document.getElementById('batch'); if (batch && batch.parentNode && batch.parentNode.classList.contains('adv')) batch.parentNode.hidden = true;
    Array.prototype.forEach.call(document.querySelectorAll('h3'), function (h) {
      if ((h.textContent || '').trim() !== 'Save your project') return;
      var n = h; while (n) { var next = n.nextElementSibling; n.hidden = true; n.style.display = 'none'; n = next; if (n && /^H[23]$/.test(n.tagName)) break; }
    });
  }
  // every AI result can be reported (sent to the Face Couture team, no photo is sent)
  function addReport() {
    var res = document.querySelector('.luxeRes'); if (!res || res.querySelector('.fcReport') || !res.querySelector('#luxeStage canvas')) return; // only under a finished AI image
    var acts = res.querySelector('.luxeActs') || res;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'fcReport'; b.textContent = 'Report this result';
    b.onclick = function () {
      var why = window.prompt('What was wrong with this AI result? (Your photo is not sent.)'); if (!why) return;
      var title = (res.querySelector('.luxeTop b') || {}).textContent || '';
      var done = function () { toastMsg('Thank you. Our team will review it.'); b.disabled = true; b.textContent = 'Reported'; };
      if (window.FCApi && window.FCApi.url) window.FCApi.api('/api/report', { task: title, reason: String(why).slice(0, 500) }).then(done).catch(function () { toastMsg('You\'re offline. Please try again later.'); });
      else done();
    };
    acts.appendChild(b);
  }

  // men's mode: the welcome screen's AI buttons use the same men's icons as the studio
  function menIcons() {
    var men = root.getAttribute('data-fcstyle') === 'men';
    var map = { outfit: ['\u{1F457}', '\u{1F454}'], shoes: ['\u{1F460}', '\u{1F45E}'], looks: ['\u{1F484}', '\u2728'] };
    Object.keys(map).forEach(function (k) { Array.prototype.forEach.call(document.querySelectorAll('button[data-k="' + k + '"] > i'), function (i) { var want = map[k][men ? 1 : 0]; if (i.textContent !== want) i.textContent = want; }); });
  }

  // welcome screen: Platform Pack first (one photo sized and framed for every app), above the AI Studio buttons
  function goPack() {
    var tb = document.querySelector('#fcTabBar button[data-tab="share"]') || document.querySelector('nav.tabs button[data-tab="share"]'); if (tb) tb.click();
    setTimeout(function () {
      var h = Array.prototype.find.call(document.querySelectorAll('h2,h3'), function (x) { return (x.textContent || '').trim().indexOf('Platform Pack') === 0 && x.offsetParent; });
      if (!h) return;
      var panel = document.querySelector('.workspace.expanded .panel');
      var head = (document.getElementById('fcTools') ? document.getElementById('fcTools').offsetHeight : 0) + (document.querySelector('.editorActions') ? document.querySelector('.editorActions').offsetHeight : 0) + 12;
      if (panel) { var y = h.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - head; panel.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
      else h.scrollIntoView({ behavior: 'smooth', block: 'start' });
      h.classList.add('fcFlash'); setTimeout(function () { h.classList.remove('fcFlash'); }, 1600);
      var sb = document.querySelector('#packSets [data-set="' + PACKSET + '"]'); if (sb) { var _t = window.toast; window.toast = function () {}; try { sb.click(); } finally { window.toast = _t; } } // pre-picked quietly: no message over the Platform Pack buttons
    }, 450);
  }
  var PACKSET = 'social';
  function addPackCard() {
    if (document.getElementById('fcPackCard')) return;
    var anchor = document.getElementById('styleRow') || document.getElementById('fcMagic'); if (!anchor || !anchor.parentNode) return;
    var c = document.createElement('div'); c.id = 'fcPackCard';
    c.innerHTML = '<b>Platform Pack</b><p>Every size in one tap, saved to Photos.</p>' +
      '<div class="fcPills" role="group" aria-label="Platforms"><button type="button" data-set="social" class="on" aria-pressed="true">Social</button><button type="button" data-set="pro" aria-pressed="false">Work</button><button type="button" data-set="dating" aria-pressed="false">Dating</button></div>' +
      '<button type="button" class="fcPackGo">Choose a photo</button>' +
      '<button type="button" class="fcPackSample">No photo handy? Use the sample portrait</button>';
    Array.prototype.forEach.call(c.querySelectorAll('.fcPills button'), function (b) {
      b.addEventListener('click', function () {
        tap('LIGHT'); PACKSET = b.dataset.set;
        Array.prototype.forEach.call(c.querySelectorAll('.fcPills button'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      });
    });
    c.querySelector('.fcPackGo').addEventListener('click', function () {
      tap('MEDIUM');
      if (document.body.classList.contains('ownPhoto')) { enterStudio(); goPack(); return; }
      window.__fcGoPack = true;
      var up = document.getElementById('heroGlow') || document.getElementById('file'); if (up) up.click();
    });
    // the built-in sample portrait goes in like a chosen photo, so every tool (and saving) works with it
    c.querySelector('.fcPackSample').addEventListener('click', function () {
      tap('LIGHT');
      // the whole sample photo, not the head-only crop used on the website's before/after card
      var full = null;
      try { full = window.frameStyle === 'men' ? (typeof MAN_PHOTO === 'string' ? MAN_PHOTO : null) : (typeof demoImage !== 'undefined' && demoImage && demoImage.src) || null; } catch (e) {}
      var im = document.querySelector('.heroBA img.baImg:not(.baAfter)') || document.querySelector('img.baImg');
      var src = full || (im && im.src);
      if (!src) return;
      fetch(src).then(function (r) { return r.blob(); }).then(function (b) {
        var f = new File([b], 'face-couture-sample.jpg', { type: b.type || 'image/jpeg' }), inp = document.getElementById('file'); if (!inp) return;
        var dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files;
        inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
      }).catch(function () {});
    });
    anchor.parentNode.insertBefore(c, anchor);
  }
  // welcome headline: Platform Pack is what Face Couture is about; the AI tools live in the studio's AI Studio
  function heroText() {
    var hero = document.querySelector('.intro.heroNew'); if (!hero) return;
    var eb = hero.querySelector('.eyebrow'), h1 = hero.querySelector('h1'), hp = h1 && h1.nextElementSibling;
    var H = 'One photo.<br><span>Every platform, framed on you.</span>';
    if (eb && eb.textContent !== 'Platform Pack \u00b7 Makeup Artist Mode') eb.textContent = 'Platform Pack \u00b7 Makeup Artist Mode';
    if (h1 && h1.innerHTML !== H) h1.innerHTML = H;
    var P = 'Sized and framed on your face for profiles, stories, work and dating. Polish it first with beauty tools that run right on your phone.';
    if (hp && hp.tagName === 'P' && hp.textContent !== P) hp.textContent = P;
  }

  // Video tab: the photo and music fields show as app buttons (no "Choose Files / No file chosen")
  function fileButtons() {
    [['videoPhotos', 'Add photos', function (f) { return f.length ? f.length + (f.length === 1 ? ' photo added' : ' photos added') + ' \u2713' : 'Add photos'; }],
     ['videoAudio', 'Choose music or voiceover', function (f) { return f.length ? 'Audio added \u2713' : 'Choose music or voiceover'; }]].forEach(function (x) {
      var inp = document.getElementById(x[0]); if (!inp || inp.__fcBtn) return; inp.__fcBtn = true;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fcFileBtn'; b.textContent = x[1];
      b.addEventListener('click', function () { tap('LIGHT'); inp.click(); });
      inp.addEventListener('change', function () { b.textContent = x[2](inp.files || []); });
      inp.parentNode.insertBefore(b, inp.nextSibling);
    });
    var clr = document.getElementById('clearVideoAudio'); var au = document.getElementById('videoAudio');
    if (clr && au && !clr.__fcBtn) { clr.__fcBtn = true; clr.addEventListener('click', function () { setTimeout(function () { var b = au.nextSibling; if (b && b.className === 'fcFileBtn') b.textContent = 'Choose music or voiceover'; }, 50); }); }
  }

  // Platform Pack: show which set is picked; picking single sizes clears it
  function packSetHighlight() {
    var sets = document.getElementById('packSets'); if (!sets || sets.__fc) return; sets.__fc = true;
    sets.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-set]'); if (!b) return;
      Array.prototype.forEach.call(sets.querySelectorAll('[data-set]'), function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); });
    var chips = document.getElementById('packChips');
    if (chips) chips.addEventListener('click', function () { Array.prototype.forEach.call(sets.querySelectorAll('[data-set]'), function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); });
  }

  // Platform Pack result: the saved sizes are shown right under the Save button, each labelled with its apps and size
  var packUrls = [];
  window.fcPackResult = function (made, r) {
    var save = document.getElementById('packSave'); if (!save || !made || !made.length) return;
    packUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); packUrls = [];
    var old = document.getElementById('fcPackDone'); if (old) old.parentNode.removeChild(old);
    var d = document.createElement('div'); d.id = 'fcPackDone';
    var head = r === 'pending' ? 'Your pack is ready' : r === 'downloaded' ? 'Saved' : 'Saved to Photos ✓';
    d.innerHTML = '<b>' + head + '</b><span>' + made.length + (made.length === 1 ? ' size' : ' sizes') + ', each framed on your face</span><div class="fcPackGrid"></div><button type="button" class="fcPackShare">Share these photos</button>';
    var grid = d.querySelector('.fcPackGrid');
    made.forEach(function (m) {
      var u = URL.createObjectURL(m.file); packUrls.push(u);
      var f = document.createElement('figure');
      f.innerHTML = '<div class="fcPackImg" style="aspect-ratio:' + m.w + '/' + m.h + '"><img alt=""></div><figcaption></figcaption>';
      f.querySelector('img').src = u; f.querySelector('img').alt = m.names.join(', ') + ' size';
      f.querySelector('figcaption').innerHTML = '<b></b><small></small>';
      f.querySelector('figcaption b').textContent = m.names.join(' · ');
      f.querySelector('figcaption small').textContent = m.w + ' × ' + m.h;
      grid.appendChild(f);
    });
    d.querySelector('.fcPackShare').addEventListener('click', function () {
      tap('LIGHT'); try { navigator.share({ files: made.map(function (m) { return m.file; }), title: 'Face Couture Platform Pack' }); } catch (e) {}
    });
    save.parentNode.insertBefore(d, save.nextSibling);
    setTimeout(function () { try { d.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {} }, 120);
  };

  // every new photo opens on Platform Pack (from the welcome screen, "+ Photo" or the camera)
  function photoToPack() {
    var t = null;
    function cur() { try { return typeof source !== 'undefined' ? source : null; } catch (e) { return null; } }
    document.addEventListener('change', function (e) {
      if (!e.target || e.target.id !== 'file') return;
      var was = cur(), n = 0; clearInterval(t);
      t = setInterval(function () {
        if (++n > 80) { clearInterval(t); return; }
        if (cur() && cur() !== was && document.body.classList.contains('ownPhoto')) { clearInterval(t); window.__fcGoPack = false; setTimeout(function () { enterStudio(); goPack(); }, 600); }
      }, 250);
    }, true);
  }

  // welcome screen: one main button (in the Platform Pack card) and an example of one photo in several sizes
  function welcome() {
    var hero = document.querySelector('.intro.heroNew'); if (!hero) return;
    if (!document.getElementById('fcSizes')) {
      var src = (document.querySelector('.heroBA img.baAfter') || {}).src; var card = document.getElementById('fcPackCard');
      if (src && card) {
        var s = document.createElement('div'); s.id = 'fcSizes';
        var tiles = [['Post', '4/5', 0.8], ['Square', '1/1', 1], ['Story', '9/16', 0.5625], ['Pin', '2/3', 0.667]];
        s.innerHTML = '<p>One photo, framed for each app</p><div class="fcSizeRow">' + tiles.map(function (t) {
          return '<figure style="flex:' + t[2] + ' 1 0"><div style="aspect-ratio:' + t[1] + '"><img alt="" src=""></div><figcaption>' + t[0] + '</figcaption></figure>';
        }).join('') + '</div>';
        Array.prototype.forEach.call(s.querySelectorAll('img'), function (im) { im.src = src; });
        card.parentNode.insertBefore(s, card.nextSibling);
      }
    }
  }

  // version 1.0: Try it on, Change the scene, Accessories and Shoes are not in the app (they return in 1.1, see RESTORE-AI-TOOLS.md)
  function noTryOn() {
    if (!window.__FC_NO_TRYON) return;
    ['fcWowOutfit', 'fcWowBg', 'fcWowAcc', 'fcWowShoes', 'fcTravel', 'fcTryCats', 'fcOwnOutfit'].forEach(function (id) {
      var e = document.getElementById(id); if (e && e.parentNode) e.parentNode.removeChild(e);
    });
    window.__fcPickTry = function () {};
    // 1.0 has no AI at all: the AI Studio section is not part of the app (it returns in 1.1)
    if (window.__FC_NO_AI) ['fcWow', 'luxe', 'luxeOv', 'fcMyRes', 'fcAISHead', 'luxeConsentRow'].forEach(function (id) {
      var e = document.getElementById(id); if (e && e.parentNode) e.parentNode.removeChild(e);
    });
  }

  // for the app-zone preview the face sits in the clear middle area (left of the buttons, above the caption)
  function zoneFrame(i, iw, ih) {
    try {
      var o = beauty.faceOutline; if (!o || o.length < 3) return null;
      var xs = o.map(function (p) { return p.x; }), ys = o.map(function (p) { return p.y; });
      var fx0 = Math.min.apply(0, xs), fx1 = Math.max.apply(0, xs), fy0 = Math.min.apply(0, ys), fy1 = Math.max.apply(0, ys), fw = fx1 - fx0, fh = fy1 - fy0;
      var top = Math.max(0, fy0 - 0.35 * fh), bot = Math.min(1, fy1 + 0.14 * fh), cx = (fx0 + fx1) / 2, cy = (top + bot) / 2;
      var cw = presets[i][3], ch = presets[i][4], sc = Math.max(cw / iw, ch / ih), w = iw * sc, h = ih * sc;
      var z = Math.max(0.3, Math.min(1, 0.56 * ch / ((bot - top) * h), 0.68 * cw / (fw * 1.2 * w))), W = w * z, H = h * z;
      var cl = function (v) { return Math.max(0, Math.min(1, v)); };
      var x = Math.abs(cw - W) > 1 ? cl((0.41 * cw - cx * W) / (cw - W)) : 0.5, y = Math.abs(ch - H) > 1 ? cl((0.43 * ch - cy * H) / (ch - H)) : 0.5;
      return { x: x, y: y, z: z, mode: 'fill' };
    } catch (e) { return null; }
  }
  // the TikTok / Reels / Story guides are drawn on the 9:16 size, framed on the face
  function zonesOn916() {
    var pp = document.getElementById('platformPreview'); if (!pp || pp.__fc) return; pp.__fc = true;
    var back = null;
    document.addEventListener('change', function (e) { if (e.target && e.target.id === 'file') back = null; }, true);
    pp.addEventListener('change', function () {
      var v = pp.value;
      if (!/^(tiktok|reels|safe)$/.test(v)) {
        // leaving the app-zone preview: back to the size and framing the person had before
        try { var tt = document.getElementById('toast'); if (tt) { tt.classList.remove('show'); tt.style.display = 'none'; } } catch (e) {}
        if (back) { try { var b = back; back = null; frameState[b.i] = b.f; choose(b.active); pp.value = v; if (typeof schedule === 'function') schedule(); } catch (e) {} }
        return;
      }
      try {
        var i = presets.findIndex(function (p) { return p[0] === (v === 'tiktok' ? 'tiktok' : 'ig-story'); });
        if (i < 0) return;
        if (back && back.i !== i) { frameState[back.i] = back.f; }
        else if (presets[active][3] === 1080 && presets[active][4] === 1920 && !back) return;
        if (!back || back.i !== i) back = { i: i, f: Object.assign({}, frameState[i]), active: back ? back.active : active };
        Promise.resolve(ensureFace()).then(function (ok) {
          if (ok) { var d = baseCanvas(100); frameState[i] = zoneFrame(i, d.width, d.height) || faceFrame(i, d.width, d.height, headBox()); }
          choose(i); pp.value = v; if (typeof schedule === 'function') schedule();
          setTimeout(function () { if (pp.value === v && typeof window.toast === 'function') window.toast('Showing the 9:16 ' + (v === 'tiktok' ? 'TikTok' : v === 'reels' ? 'Reels' : 'Story') + ' size, framed on your face.'); }, 80);
        });
      } catch (e) {}
    });
  }

  // while an app-zone preview is on, the Face / Full photo buttons step aside so the zones read clearly;
  // once the face is found, the Beauty tab's "Detect face" button says so instead of looking disabled
  function zonesAndFace() {
    var pp = document.getElementById('platformPreview');
    if (pp && !pp.__fcz) { pp.__fcz = true; pp.addEventListener('change', function () { root.classList.toggle('fcZones', /^(tiktok|reels|safe)$/.test(pp.value)); }); }
    if (pp && pp.value !== 'tiktok' && pp.value !== 'reels' && pp.value !== 'safe') root.classList.remove('fcZones');
    var d = document.getElementById('detectFace');
    if (d) {
      var n = 0; try { n = detectedFaces.length; } catch (e) {}
      var want = n > 0 ? 'Face found \u2713' : 'Detect face';
      if (d.textContent !== want) d.textContent = want;
      d.classList.toggle('fcFound', n > 0);
    }
  }
  function init() {
    hideFileTools(); fileButtons(); packSetHighlight(); photoToPack(); zonesOn916();
    noTryOn(); if (window.__FC_NO_TRYON && window.MutationObserver) new MutationObserver(noTryOn).observe(document.body, { childList: true, subtree: true });
    welcome(); setTimeout(welcome, 1600);
    zonesAndFace(); setInterval(zonesAndFace, 700);
    setInterval(menIcons, 700); document.addEventListener('click', function () { setTimeout(menIcons, 80); }, true);
    if (window.MutationObserver) new MutationObserver(function () { addReport(); }).observe(document.body, { childList: true, subtree: true });
    guardEditor();
    addPackCard(); setTimeout(addPackCard, 1500);
    heroText(); var hn = 0, ht = setInterval(function () { heroText(); if (++hn > 12) clearInterval(ht); }, 500);
    setupNative();
    buildTabBar();
    watchStudio();
    var nav = document.querySelector('nav.tabs');
    if (nav && window.MutationObserver) new MutationObserver(sync).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
