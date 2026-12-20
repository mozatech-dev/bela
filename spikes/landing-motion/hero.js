(function () {
  'use strict';
  var figure = document.querySelector('[data-hm-root]');
  if (!figure) return;
  var world = figure.querySelector('[data-hm-world]');
  var btn = figure.querySelector('[data-hm-replay]');
  var label = figure.querySelector('[data-hm-replay-label]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var TOTAL = 3300; /* 2900ms timeline + stagger maks 180ms + jeda aman */
  var timer = 0;
  var playing = false;

  function syncButton() {
    if (!btn || !label) return;
    if (reduce.matches) {
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    label.textContent = playing ? 'Lewati animasi' : 'Putar ulang';
  }

  function stop() {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    if (playing || figure.classList.contains('isPlaying')) {
      playing = false;
      figure.classList.remove('isPlaying');
      syncButton();
    }
  }

  function play() {
    if (reduce.matches) return;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    figure.classList.remove('isPlaying');
    void world.offsetWidth; /* reflow agar animasi bisa diputar ulang */
    figure.classList.add('isPlaying');
    playing = true;
    timer = setTimeout(stop, TOTAL);
    syncButton();
  }

  if (btn) {
    btn.addEventListener('click', function () {
      if (playing) stop();
      else play();
    });
  }

  /* Putar sekali saat terlihat; tidak ada loop berulang. */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        if (entries[0] && entries[0].isIntersecting) {
          io.disconnect();
          if (!figure.dataset.played) {
            figure.dataset.played = '1';
            if (!reduce.matches) play();
          }
        }
      },
      { threshold: 0.35 }
    );
    io.observe(world);
  } else if (!reduce.matches && !figure.dataset.played) {
    figure.dataset.played = '1';
    play();
  }

  /* Jangan habiskan animasi saat tab tersembunyi. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && playing) stop();
  });

  if (reduce.addEventListener) {
    reduce.addEventListener('change', function () {
      if (reduce.matches) stop();
      syncButton();
    });
  }
  syncButton();
})();
