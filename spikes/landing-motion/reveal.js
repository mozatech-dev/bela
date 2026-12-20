(function () {
  'use strict';
  /* Section reveal berbasis IntersectionObserver.
     Elemen di viewport saat mount tidak disembunyikan (LCP aman, tanpa kilat);
     hanya elemen di bawah fold yang diberi .isPre lalu .isIn saat terlihat. */
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var els = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  if (!els.length) return;
  if (reduce.matches || !('IntersectionObserver' in window)) return;

  root.classList.add('jsReveal');
  var vh = window.innerHeight || 1;
  var below = [];
  els.forEach(function (el) {
    if (el.getBoundingClientRect().top > vh * 0.9) {
      el.classList.add('isPre');
      below.push(el);
    }
  });

  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('isIn');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );
  below.forEach(function (el) {
    io.observe(el);
  });

  if (reduce.addEventListener) {
    reduce.addEventListener('change', function (e) {
      if (e.matches) root.classList.remove('jsReveal');
    });
  }
})();
