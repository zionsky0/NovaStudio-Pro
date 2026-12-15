/* ==========================================================================
   NovaStudio Pro — 60fps GPU-Composited 3D Parallax, Storyboard & Live Data
   ========================================================================== */

(function () {
  'use strict';

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

  /* ------------------------------------------------------------------------
     1. Top Navigation Scroll State
     ------------------------------------------------------------------------ */
  var topbar = document.getElementById('topbar');

  /* ------------------------------------------------------------------------
     2. Hero 4-Layer 3D Parallax + Sandwiched Typography Engine (rAF)
     ------------------------------------------------------------------------ */
  var heroEl = document.getElementById('hero');
  var heroLayers = heroEl ? Array.prototype.slice.call(heroEl.querySelectorAll('[data-parallax-depth]')) : [];
  var heroType = document.getElementById('hero-sandwich-type');

  /* ------------------------------------------------------------------------
     3. Section 2: Apple-Style 3D Perspective Reveal
     ------------------------------------------------------------------------ */
  var showcaseStage = document.getElementById('showcase-stage');
  var hardwareFrame = document.getElementById('hardware-frame');

  /* ------------------------------------------------------------------------
     4. Section 3: 5-Step Simple Mode Storyboard
     ------------------------------------------------------------------------ */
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

  /* Bento Grid Pointer-Tracked Metallic Border Glow */
  var bentoCards = Array.prototype.slice.call(document.querySelectorAll('.bento-card'));
  if (!prefersReducedMotion && !isCoarsePointer && bentoCards.length) {
    bentoCards.forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - rect.left).toFixed(1) + 'px');
        card.style.setProperty('--my', (e.clientY - rect.top).toFixed(1) + 'px');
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

  function updateFrame() {
    var scrollY = window.scrollY || 0;
    smoothScrollY += (scrollY - smoothScrollY) * 0.14;
    if (Math.abs(scrollY - smoothScrollY) < 0.2) smoothScrollY = scrollY;

    pointerX += (targetPointerX - pointerX) * 0.08;
    pointerY += (targetPointerY - pointerY) * 0.08;

    // Topbar glass elevation
    if (topbar) {
      topbar.classList.toggle('is-scrolled', scrollY > 24);
    }

    if (!prefersReducedMotion) {
      var motionScale = isMobileViewport || isCoarsePointer ? 0.35 : 1;

      // A) Hero 4-layer 3D depth parallax + sandwiched typography descent behind prism (desktop/tablet)
      if (heroEl && !isCompactHero) {
        var heroHeight = heroEl.offsetHeight || 860;
        var heroProgress = clamp(smoothScrollY / heroHeight, 0, 1.25);

        if (heroProgress <= 1.2) {
          for (var i = 0; i < heroLayers.length; i++) {
            var layer = heroLayers[i];
            var depth = parseFloat(layer.getAttribute('data-parallax-depth')) || 0;
            var px = parseFloat(layer.getAttribute('data-pointer-shift')) || 0;

            var translateY = smoothScrollY * depth * motionScale;
            var shiftX = pointerX * px * motionScale;
            var shiftY = pointerY * (px * 0.45) * motionScale;
            var scale = 1 + heroProgress * Math.abs(depth) * 0.08 * motionScale;

            layer.style.transform =
              'translate3d(calc(-50% + ' + shiftX.toFixed(2) + 'px), ' +
              (translateY + shiftY).toFixed(2) + 'px, 0) scale(' + scale.toFixed(4) + ')';
          }

          // Sandwiched headline drifts gently down behind the foreground cinema lens on scroll
          if (heroType) {
            var typeY = smoothScrollY * (isMobileViewport ? 0.16 : 0.36);
            var typeShiftX = pointerX * -6 * motionScale;
            var typeOpacity = clamp(1 - heroProgress * 1.15, 0, 1);
            heroType.style.transform =
              'translate3d(' + typeShiftX.toFixed(2) + 'px, ' + typeY.toFixed(2) + 'px, 0)';
            heroType.style.opacity = typeOpacity.toFixed(3);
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
})();
