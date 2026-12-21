/* ==========================================================================
   NovaStudio Pro — 60fps GPU-Composited 3D Parallax, Storyboard & Live Data
   ========================================================================== */

(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  /* ------------------------------------------------------------------------
     1. Top Navigation Scroll State & Prism Scroll Progress Hairline
     ------------------------------------------------------------------------ */
  var topbar = document.getElementById('topbar');
  var scrollProgressEl = document.getElementById('scroll-progress');
  var lastScrollY = window.scrollY || 0;
  var navHidden = false;

  /* ------------------------------------------------------------------------
     2. Hero 5-Layer 3D Parallax Showcase Engine (rAF, translate3d only)
     ------------------------------------------------------------------------ */
  var heroEl = document.getElementById('hero');
  var heroStage = document.getElementById('hero-parallax-stage');
  var heroRig = document.getElementById('hero-parallax-rig');
  var heroZLayers = heroStage ? Array.prototype.slice.call(heroStage.querySelectorAll('.hero-z-layer')) : [];

  /* ------------------------------------------------------------------------
     3. Section 2: Apple-Style 3D Perspective Reveal
     ------------------------------------------------------------------------ */
  var showcaseStage = document.getElementById('showcase-stage');
  var hardwareFrame = document.getElementById('hardware-frame');

  /* ------------------------------------------------------------------------
     4. Section 2: Interactive 5-Step Guided Simple Mode Tabs
     ------------------------------------------------------------------------ */
  var wfTabs = Array.prototype.slice.call(document.querySelectorAll('[data-wf-tab]'));
  var wfPanels = Array.prototype.slice.call(document.querySelectorAll('[data-wf-panel]'));

  function selectWorkflowTab(idx) {
    if (!wfTabs.length || idx < 0 || idx >= wfTabs.length) return;
    wfTabs.forEach(function (tab, i) {
      var on = i === idx;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    wfPanels.forEach(function (panel, i) {
      var on = i === idx;
      panel.classList.toggle('is-active', on);
      panel.hidden = !on;
    });
  }

  wfTabs.forEach(function (tab, idx) {
    tab.addEventListener('click', function () {
      selectWorkflowTab(idx);
    });
  });

  /* Step 05 Interactive Hardware Encoder Selector */
  var encBtns = Array.prototype.slice.call(document.querySelectorAll('.wf-enc-btn'));
  var encSpeedBadge = document.getElementById('wf-enc-speed');
  encBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      encBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      if (encSpeedBadge && btn.getAttribute('data-enc-speed')) {
        encSpeedBadge.textContent = btn.getAttribute('data-enc-speed');
      }
    });
  });

  /* Comparison Table Category Filter Tabs */
  var cmpFilters = Array.prototype.slice.call(document.querySelectorAll('[data-cmp-filter]'));
  var cmpRows = Array.prototype.slice.call(document.querySelectorAll('tr[data-cmp-cat]'));
  cmpFilters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var cat = btn.getAttribute('data-cmp-filter');
      cmpFilters.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      cmpRows.forEach(function (row) {
        row.hidden = (cat !== 'all' && row.getAttribute('data-cmp-cat') !== cat);
      });
    });
  });
  var workflowSection = document.getElementById('workflow');
  var storySteps = workflowSection ? Array.prototype.slice.call(workflowSection.querySelectorAll('.story-step')) : [];
  var propItems = workflowSection ? Array.prototype.slice.call(workflowSection.querySelectorAll('.prop-item')) : [];
  var propDots = workflowSection ? Array.prototype.slice.call(workflowSection.querySelectorAll('.prop-dot')) : [];
  var stageStepNum = document.getElementById('stage-step-num');
  var stageStepBadge = document.getElementById('stage-step-badge');
  var stageStepTelemetry = document.getElementById('stage-step-telemetry');

  var STEP_META = [
    { num: 'STEP 01 / 05', badge: 'YOUTUBE / LOCAL', telemetry: 'Auto-Transcript Ingest · Zero Cloud Queue' },
    { num: 'STEP 02 / 05', badge: '9:16 DUAL-CAM', telemetry: 'Neural YuNet Face Detection · Auto Fullscreen' },
    { num: 'STEP 03 / 05', badge: 'WHISPER + AI', telemetry: 'Offline Whisper · <0.2s Fast-Scout · BYOK / Ollama' },
    { num: 'STEP 04 / 05', badge: 'STORY ARCS', telemetry: 'Multi-Beat Narrative Stitching · Dead-Air Trim' },
    { num: 'STEP 05 / 05', badge: '4K GPU · 8–15X', telemetry: 'NVENC / AMF / QSV / VideoToolbox · -14 LUFS Master' }
  ];

  var activeStepIndex = 0;
  var manualLockUntil = 0;

  function setActiveStep(idx) {
    if (idx < 0 || idx >= storySteps.length) return;
    activeStepIndex = idx;
    for (var i = 0; i < storySteps.length; i++) {
      var on = i === idx;
      storySteps[i].classList.toggle('is-active', on);
      storySteps[i].setAttribute('aria-current', on ? 'step' : 'false');
      if (propItems[i]) propItems[i].classList.toggle('is-active', on);
      if (propDots[i]) {
        propDots[i].classList.toggle('is-active', on);
        propDots[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    var meta = STEP_META[idx];
    if (meta) {
      if (stageStepNum) stageStepNum.textContent = meta.num;
      if (stageStepBadge) stageStepBadge.textContent = meta.badge;
      if (stageStepTelemetry) stageStepTelemetry.textContent = meta.telemetry;
    }
  }

  storySteps.forEach(function (stepEl, idx) {
    stepEl.addEventListener('click', function () {
      manualLockUntil = performance.now() + 900;
      setActiveStep(idx);
    });
    stepEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        manualLockUntil = performance.now() + 900;
        setActiveStep(idx);
      }
    });
  });

  propDots.forEach(function (dot, idx) {
    dot.addEventListener('click', function () {
      manualLockUntil = performance.now() + 900;
      setActiveStep(idx);
      if (storySteps[idx] && window.innerWidth >= 960) {
        storySteps[idx].scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
      }
    });
  });

  /* ------------------------------------------------------------------------
     5. Smooth Pointer State (Desktop only — disabled on touch / reduced motion)
     ------------------------------------------------------------------------ */
  var targetPointerX = 0;
  var targetPointerY = 0;
  var pointerX = 0;
  var pointerY = 0;

  if (!prefersReducedMotion && !isCoarsePointer) {
    window.addEventListener('pointermove', function (e) {
      var w = window.innerWidth || 1;
      var h = window.innerHeight || 1;
      targetPointerX = (e.clientX / w - 0.5) * 2; // -1 to 1
      targetPointerY = (e.clientY / h - 0.5) * 2; // -1 to 1
    }, { passive: true });
  }

  /* Hardware Frame Cursor-Reactive Glass Sheen */
  if (hardwareFrame && !prefersReducedMotion && !isCoarsePointer) {
    hardwareFrame.addEventListener('pointermove', function (e) {
      var rect = hardwareFrame.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      hardwareFrame.style.setProperty('--sheen-x', x.toFixed(1) + 'px');
      hardwareFrame.style.setProperty('--sheen-y', y.toFixed(1) + 'px');
      hardwareFrame.style.setProperty('--sheen-opacity', '1');
    }, { passive: true });

    hardwareFrame.addEventListener('pointerleave', function () {
      hardwareFrame.style.setProperty('--sheen-opacity', '0');
    }, { passive: true });
  }

  /* Bento Grid Pointer-Tracked Metallic Border Glow + Subtle 3D Micro-Tilt */
  var bentoCards = Array.prototype.slice.call(document.querySelectorAll('.bento-card'));
  if (!prefersReducedMotion && !isCoarsePointer && bentoCards.length) {
    bentoCards.forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var rect = card.getBoundingClientRect();
        var x = e.clientX - rect.left;
        var y = e.clientY - rect.top;
        card.style.setProperty('--mx', x.toFixed(1) + 'px');
        card.style.setProperty('--my', y.toFixed(1) + 'px');
        var nx = (x / Math.max(rect.width, 1) - 0.5) * 2;
        var ny = (y / Math.max(rect.height, 1) - 0.5) * 2;
        card.style.transform = 'perspective(900px) rotateX(' + (-ny * 2.2).toFixed(2) + 'deg) rotateY(' + (nx * 2.2).toFixed(2) + 'deg) translate3d(0,-2px,0)';
      }, { passive: true });
      card.addEventListener('pointerleave', function () {
        card.style.transform = '';
      }, { passive: true });
    });
  }

  /* ------------------------------------------------------------------------
     6. Main 60fps requestAnimationFrame Loop (GPU transform: translate3d only)
     ------------------------------------------------------------------------ */
  var smoothScrollY = window.scrollY || 0;
  var isMobileViewport = window.innerWidth < 960;
  var isCompactHero = window.innerWidth <= 768;

  window.addEventListener('resize', function () {
    isMobileViewport = window.innerWidth < 960;
    isCompactHero = window.innerWidth <= 768;
  }, { passive: true });

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  /* ------------------------------------------------------------------------
     Cinematic multi-plane hero + panoramic scroll story
     ------------------------------------------------------------------------ */
  var cine = document.getElementById('hero');
  var cineLayers = cine ? Array.prototype.slice.call(cine.querySelectorAll('.cine-layer')) : [];
  var cineCopy = document.getElementById('cine-copy');
  var story = document.getElementById('story');
  var storyPano = document.getElementById('story-pano');
  var storyChaps = story ? Array.prototype.slice.call(story.querySelectorAll('[data-chap]')) : [];
  var storyBars = story ? Array.prototype.slice.call(story.querySelectorAll('.story-progress span')) : [];
  var storyIdx = 0;
  var smoothHeroP = 0;
  var lastFrameTime = performance.now();

  function updateCinematic(dt) {
    var vh = window.innerHeight || 900;
    var vw = window.innerWidth || 1440;
    var motion = prefersReducedMotion ? 0 : 1;

    if (cine && cineLayers.length) {
      var cr = cine.getBoundingClientRect();
      if (cr.bottom > 0) {
        var total = Math.max(cine.offsetHeight - vh, 1);
        var rawP = clamp(-cr.top / total, 0, 1) * motion;
        smoothHeroP = prefersReducedMotion ? rawP : smoothHeroP + (rawP - smoothHeroP) * (1 - Math.exp(-9.0 * dt));
        var p = smoothHeroP;
        for (var i = 0; i < cineLayers.length; i++) {
          var L = cineLayers[i];
          var mx = parseFloat(L.getAttribute('data-mx')) || 0;
          var my = parseFloat(L.getAttribute('data-my')) || 0;
          var sy = parseFloat(L.getAttribute('data-sy')) || 0;
          var sc = parseFloat(L.getAttribute('data-sc')) || 0;
          var tx = pointerX * mx * motion;
          var ty = pointerY * my * motion + p * sy * vh;
          L.style.transform = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + (1 + p * sc).toFixed(4) + ')';
          if (L.hasAttribute('data-fade')) L.style.opacity = clamp(1 - p * 1.9, 0, 1).toFixed(3);
        }
        if (cineCopy) {
          cineCopy.style.opacity = clamp(1 - p * 2.6, 0, 1).toFixed(3);
          cineCopy.style.transform = 'translate3d(0,' + (p * -0.06 * vh).toFixed(2) + 'px,0)';
          cineCopy.style.pointerEvents = p > 0.35 ? 'none' : '';
        }
      }
    }

    if (story && storyChaps.length) {
      var sr = story.getBoundingClientRect();
      if (sr.bottom > 0 && sr.top < vh) {
        var stotal = Math.max(story.offsetHeight - vh, 1);
        var sp = clamp(-sr.top / stotal, 0, 1);
        if (storyPano) {
          var maxShift = Math.max(storyPano.offsetWidth - vw, 0);
          storyPano.style.transform = 'translate3d(' + (-sp * maxShift).toFixed(1) + 'px,0,0) scale(' + (1.06 - sp * 0.06).toFixed(4) + ')';
        }
        var idx = Math.min(storyChaps.length - 1, Math.floor(sp * storyChaps.length));
        if (idx !== storyIdx) {
          storyIdx = idx;
          storyChaps.forEach(function (c, j) { c.classList.toggle('is-active', j === idx); });
          storyBars.forEach(function (b, j) { b.classList.toggle('is-active', j === idx); });
        }
      }
    }
  }

  function updateFrame() {
    var now = performance.now();
    var dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;

    var scrollY = window.scrollY || 0;
    var dampFast = 1 - Math.exp(-10 * dt);
    var dampPtr = 1 - Math.exp(-6.5 * dt);
    smoothScrollY += (scrollY - smoothScrollY) * dampFast;
    if (Math.abs(scrollY - smoothScrollY) < 0.2) smoothScrollY = scrollY;

    pointerX += (targetPointerX - pointerX) * dampPtr;
    pointerY += (targetPointerY - pointerY) * dampPtr;

    updateCinematic(dt);

    // Topbar glass elevation + auto-hide on scroll down / reveal on scroll up
    if (topbar) {
      topbar.classList.toggle('is-scrolled', scrollY > 24);
      var delta = scrollY - lastScrollY;
      if (scrollY <= 64) {
        if (navHidden) {
          navHidden = false;
          topbar.classList.remove('is-hidden');
        }
      } else if (delta > 6 && !navHidden) {
        navHidden = true;
        topbar.classList.add('is-hidden');
      } else if (delta < -6 && navHidden) {
        navHidden = false;
        topbar.classList.remove('is-hidden');
      }
      lastScrollY = scrollY;
    }
    if (scrollProgressEl) {
      var docH = Math.max(document.documentElement.scrollHeight - (window.innerHeight || 900), 1);
      var pct = clamp(scrollY / docH, 0, 1);
      scrollProgressEl.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
    }

    if (!prefersReducedMotion) {
      var motionScale = isMobileViewport || isCoarsePointer ? 0.35 : 1;

      // A) Hero 5-layer 3D depth parallax (scroll + smooth pointer tilt on desktop/tablet)
      if (heroStage && heroZLayers.length && !isCompactHero) {
        var stageRect = heroStage.getBoundingClientRect();
        var vhHero = window.innerHeight || 900;
        if (stageRect.bottom > -120 && stageRect.top < vhHero + 120) {
          // Scroll progress (-1 to 1 centered as stage scrolls through viewport)
          var centerOffset = (stageRect.top + stageRect.height * 0.5 - vhHero * 0.62) / vhHero;
          var sp = clamp(centerOffset, -1, 1);

          if (heroRig) {
            var tiltY = pointerX * 2.2 * motionScale;
            var tiltX = pointerY * -1.4 * motionScale;
            heroRig.style.transform =
              'rotateX(' + tiltX.toFixed(2) + 'deg) rotateY(' + tiltY.toFixed(2) + 'deg)';
          }

          for (var i = 0; i < heroZLayers.length; i++) {
            var layer = heroZLayers[i];
            var sy = parseFloat(layer.getAttribute('data-scroll-y')) || 0;
            var px = parseFloat(layer.getAttribute('data-pointer-x')) || 0;
            var py = parseFloat(layer.getAttribute('data-pointer-y')) || 0;

            var tx = pointerX * px * motionScale;
            var ty = (sp * sy + pointerY * py) * motionScale;
            layer.style.transform =
              'translate3d(' + tx.toFixed(2) + 'px, ' + ty.toFixed(2) + 'px, 0)';
          }
        }
      }

      // B) Section 2: Apple-style 3D perspective tilt reveal (16deg/0.92 -> 0deg/1.0)
      if (showcaseStage && hardwareFrame) {
        if (isMobileViewport) {
          hardwareFrame.style.transform = 'translate3d(0, 0, 0)';
        } else {
          var sRect = showcaseStage.getBoundingClientRect();
          var vh = window.innerHeight || 900;
          // 0 when top enters bottom of screen, 1 when frame reaches upper-center sweet spot
          var rawP = (vh * 0.92 - sRect.top) / (vh * 0.68);
          var p = clamp(rawP, 0, 1);
          // Smooth ease-out cubic
          var eased = 1 - Math.pow(1 - p, 3);
          var rotX = (1 - eased) * 16;
          var sc = 0.92 + eased * 0.08;
          var ty = (1 - eased) * 28;
          hardwareFrame.style.transform =
            'translate3d(0, ' + ty.toFixed(2) + 'px, 0) rotateX(' + rotX.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
        }
      }

      // C) Section 3: Subtle floating pointer parallax on active 3D workflow prop
      if (propItems[activeStepIndex] && !isMobileViewport && !isCoarsePointer) {
        var activeProp = propItems[activeStepIndex];
        activeProp.style.setProperty('--prop-px', (pointerX * -12).toFixed(2) + 'px');
        activeProp.style.setProperty('--prop-py', (pointerY * -10).toFixed(2) + 'px');
      }
    }

    // D) Scroll-driven active step detection for 5-step storyboard (desktop)
    if (!isMobileViewport && storySteps.length && performance.now() > manualLockUntil) {
      var targetLine = (window.innerHeight || 900) * 0.46;
      var bestIdx = activeStepIndex;
      var bestDist = Infinity;
      for (var s = 0; s < storySteps.length; s++) {
        var r = storySteps[s].getBoundingClientRect();
        var center = r.top + r.height * 0.5;
        var dist = Math.abs(center - targetLine);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = s;
        }
      }
      if (bestIdx !== activeStepIndex) {
        setActiveStep(bestIdx);
      }
    }

    window.requestAnimationFrame(updateFrame);
  }

  window.requestAnimationFrame(updateFrame);

  /* ------------------------------------------------------------------------
     7. Lightweight IntersectionObserver Scroll Reveals
     ------------------------------------------------------------------------ */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ------------------------------------------------------------------------
     8. Currency Auto-Detection & Live GitHub Release Version Sync (Preserved)
     ------------------------------------------------------------------------ */
  var RATES = {
    GBP: { symbol: '£20', code: 'GBP' },
    USD: { symbol: '$25', code: 'USD' },
    EUR: { symbol: '€23', code: 'EUR' },
    CAD: { symbol: 'CA$35', code: 'CAD' },
    AUD: { symbol: 'A$39', code: 'AUD' },
    JPY: { symbol: '¥3,800', code: 'JPY' },
    INR: { symbol: '₹2,100', code: 'INR' },
    BRL: { symbol: 'R$149', code: 'BRL' }
  };

  function detectCurrency() {
    try {
      var saved = localStorage.getItem('nova_site_currency');
      if (saved && RATES[saved]) return saved;
    } catch (e) {}

    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''])
      .map(function (l) { return String(l).toUpperCase(); });

    if (tz.indexOf('Europe/London') === 0 || langs.some(function (l) { return l.indexOf('-GB') !== -1; })) return 'GBP';
    if (tz.indexOf('Asia/Tokyo') === 0 || langs.some(function (l) { return l.indexOf('JA') === 0; })) return 'JPY';
    if (tz.indexOf('Asia/Kolkata') === 0 || tz.indexOf('Asia/Calcutta') === 0 || langs.some(function (l) { return l.indexOf('-IN') !== -1; })) return 'INR';
    if (tz.indexOf('America/Sao_Paulo') === 0 || langs.some(function (l) { return l.indexOf('-BR') !== -1; })) return 'BRL';
    if (tz.indexOf('Australia/') === 0 || langs.some(function (l) { return l.indexOf('-AU') !== -1; })) return 'AUD';
    if (tz.indexOf('America/Toronto') === 0 || tz.indexOf('America/Vancouver') === 0 || tz.indexOf('America/Edmonton') === 0 || langs.some(function (l) { return l.indexOf('-CA') !== -1; })) return 'CAD';
    if (tz.indexOf('Europe/') === 0) return 'EUR';
    if (tz.indexOf('America/') === 0 || langs.some(function (l) { return l.indexOf('-US') !== -1; })) return 'USD';
    return 'GBP';
  }

  function applyCurrency(curr) {
    var cfg = RATES[curr] || RATES.GBP;
    document.querySelectorAll('[data-price-short]').forEach(function (el) {
      el.textContent = cfg.symbol;
    });
    document.querySelectorAll('[data-price-code]').forEach(function (el) {
      el.textContent = cfg.code;
    });
    var sel = document.getElementById('currency-select');
    if (sel) sel.value = cfg.code;
  }

  applyCurrency(detectCurrency());

  var currencySel = document.getElementById('currency-select');
  if (currencySel) {
    currencySel.addEventListener('change', function () {
      var next = currencySel.value;
      try { localStorage.setItem('nova_site_currency', next); } catch (e) {}
      applyCurrency(next);
    });
  }

  function applyLatestVersion(rawTag) {
    if (!rawTag) return;
    var tag = String(rawTag).trim();
    if (!tag) return;
    if (tag.charAt(0).toLowerCase() !== 'v') tag = 'v' + tag;
    document.querySelectorAll('[data-latest-version]').forEach(function (el) {
      el.textContent = tag;
    });
  }

  if (typeof fetch === 'function') {
    fetch('https://api.github.com/repos/zionsky0/NovaStudio-Pro/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (data) {
        if (data && data.tag_name) applyLatestVersion(data.tag_name);
      })
      .catch(function () {
        fetch('version.json')
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (data) {
            if (data && data.version) applyLatestVersion(data.version);
          })
          .catch(function () {});
      });
  }
  /* ------------------------------------------------------------------------
     9. Post-Download First-Launch Guide Modal & 30s Demo Video Lightbox
     ------------------------------------------------------------------------ */
  // Drop a local MP4 path (e.g. 'assets/demo.mp4') or YouTube embed URL here to auto-enable the "Watch 30s Demo" button:
  var DEMO_VIDEO_URL = '';

  var dlModal = document.getElementById('dl-modal');
  var dlModalTag = document.getElementById('dl-modal-tag');
  var dlModalTitle = document.getElementById('dl-modal-title');
  var dlModalSteps = document.getElementById('dl-modal-steps');
  var demoTriggerWrap = document.getElementById('demo-trigger-wrap');
  var demoTrigger = document.getElementById('demo-trigger');
  var demoModal = document.getElementById('demo-modal');
  var demoVideoSlot = document.getElementById('demo-video-slot');

  function closeAllModals() {
    if (dlModal) dlModal.hidden = true;
    if (demoModal) {
      demoModal.hidden = true;
      if (demoVideoSlot) demoVideoSlot.innerHTML = '';
    }
  }

  document.querySelectorAll('[data-close-modal]').forEach(function (el) {
    el.addEventListener('click', closeAllModals);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAllModals();
  });

  document.querySelectorAll('[data-dl-os]').forEach(function (link) {
    link.addEventListener('click', function () {
      if (!dlModal || !dlModalSteps) return;
      var os = link.getAttribute('data-dl-os');
      if (os === 'mac') {
        if (dlModalTag) dlModalTag.textContent = 'MACOS DOWNLOAD STARTED';
        if (dlModalTitle) dlModalTitle.textContent = 'First Launch on macOS';
        dlModalSteps.innerHTML =
          '<li><span>Unzip <strong>NovaStudio-Pro-macOS-AppleSilicon.zip</strong> and drag <strong>NovaStudio Pro.app</strong> into Applications.</span></li>' +
          '<li><span>For first launch only: <strong>Right-click → Open</strong> (or allow in System Settings → Privacy &amp; Security).</span></li>';
      } else {
        if (dlModalTag) dlModalTag.textContent = 'WINDOWS DOWNLOAD STARTED';
        if (dlModalTitle) dlModalTitle.textContent = 'First Launch on Windows';
        dlModalSteps.innerHTML =
          '<li><span>Open <strong>NovaStudio-Pro-Setup.exe</strong> once your browser finishes downloading.</span></li>' +
          '<li><span>If Windows SmartScreen appears, click <strong>More info → Run anyway</strong> to complete setup.</span></li>';
      }
      dlModal.hidden = false;
    });
  });

  if (DEMO_VIDEO_URL && demoTriggerWrap && demoTrigger && demoModal && demoVideoSlot) {
    demoTriggerWrap.hidden = false;
    demoTrigger.addEventListener('click', function () {
      var isYouTube = /youtube\.com|youtu\.be/.test(DEMO_VIDEO_URL);
      if (isYouTube) {
        demoVideoSlot.innerHTML = '<iframe src="' + DEMO_VIDEO_URL + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
      } else {
        demoVideoSlot.innerHTML = '<video src="' + DEMO_VIDEO_URL + '" controls autoplay playsinline></video>';
      }
      demoModal.hidden = false;
    });
  }
})();
