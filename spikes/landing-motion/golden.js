(function () {
  'use strict';
  var track = document.querySelector('[data-gw-track]');
  if (!track) return;
  var stage = track.querySelector('[data-gw-stage]');
  var minEl = track.querySelector('[data-gw-min]');
  var caps = Array.prototype.slice.call(track.querySelectorAll('[data-gw-cap]'));
  var steps = Array.prototype.slice.call(track.querySelectorAll('[data-gw-step]'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Ambang fase (progress 0..1): BELA bekerja di 0–0.30 (menit 0–5),
     gerbang manusia 0.30–0.84, persetujuan manusia >= 0.84. */
  var STEP_AT = [0.035, 0.085, 0.135, 0.185, 0.235, 0.3];
  var CAP_AT = [0, 0.1, 0.38, 0.84];

  var raf = 0;
  var visible = false;
  var attached = false;
  var lastCap = -1;
  var lastDone = -1;
  var approved = false;

  function render() {
    raf = 0;
    if (reduce.matches) return;
    var rect = track.getBoundingClientRect();
    var total = track.offsetHeight - (window.innerHeight || 1);
    var p = total > 0 ? -rect.top / total : 0;
    p = Math.max(0, Math.min(1, p));
    stage.style.setProperty('--p', p.toFixed(4));

    /* Menit 0–5 dipetakan ke 30% scroll pertama (skala diperbesar), 5–60 ke sisanya. */
    var minute = p <= 0.3 ? (p / 0.3) * 5 : 5 + ((p - 0.3) / 0.7) * 55;
    var m = Math.min(60, Math.floor(minute + 0.0001));
    if (minEl) minEl.textContent = (m < 10 ? '0' : '') + m;

    var cap = 0;
    for (var i = 0; i < CAP_AT.length; i++) {
      if (p >= CAP_AT[i]) cap = i;
    }
    if (cap !== lastCap) {
      lastCap = cap;
      for (var c = 0; c < caps.length; c++) {
        caps[c].classList.toggle('isActive', c === cap);
      }
    }

    var done = 0;
    for (var s = 0; s < STEP_AT.length; s++) {
      if (p >= STEP_AT[s]) done = s + 1;
    }
    if (done !== lastDone) {
      lastDone = done;
      for (var k = 0; k < steps.length; k++) {
        steps[k].classList.toggle('isDone', k < done);
      }
    }

    var app = p >= 0.84;
    if (app !== approved) {
      approved = app;
      stage.classList.toggle('isApproved', app);
    }
  }

  function onScroll() {
    if (!visible || reduce.matches) return;
    if (!raf) raf = requestAnimationFrame(render);
  }

  function attach() {
    if (attached) return;
    attached = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
  }

  function detach() {
    if (!attached) return;
    attached = false;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function setFinalStatic() {
    detach();
    if (stage) {
      stage.style.removeProperty('--p');
      stage.classList.add('isApproved');
    }
    if (minEl) minEl.textContent = '60';
    for (var c = 0; c < caps.length; c++) {
      caps[c].classList.toggle('isActive', c === caps.length - 1);
    }
    for (var k = 0; k < steps.length; k++) steps[k].classList.add('isDone');
    lastCap = -1;
    lastDone = -1;
    approved = false;
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !reduce.matches) {
          attach();
          onScroll();
        } else {
          detach();
        }
      },
      { rootMargin: '10% 0px' }
    );
    io.observe(track);
  } else {
    visible = true;
    attach();
    onScroll();
  }

  if (reduce.addEventListener) {
    reduce.addEventListener('change', function () {
      if (reduce.matches) {
        setFinalStatic();
      } else {
        stage.style.removeProperty('--p');
        stage.classList.remove('isApproved');
        lastCap = -1;
        lastDone = -1;
        approved = false;
        if (visible) {
          attach();
          onScroll();
        }
      }
    });
  }

  if (reduce.matches) setFinalStatic();
})();
