(function () {
  'use strict';

  /* ---------- Accordion 6 langkah ---------- */
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-sg-step]'));

  function setOpen(item, open) {
    var btn = item.querySelector('.sgStepBtn');
    var panel = item.querySelector('.sgPanel');
    item.classList.toggle('isOpen', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (panel) panel.hidden = !open;
  }

  items.forEach(function (item, idx) {
    var btn = item.querySelector('.sgStepBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (item.classList.contains('isOpen')) {
        setOpen(item, false);
        return;
      }
      items.forEach(function (other) {
        if (other !== item) setOpen(other, false);
      });
      setOpen(item, true);
    });
    btn.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowDown') next = items[(idx + 1) % items.length];
      else if (e.key === 'ArrowUp') next = items[(idx - 1 + items.length) % items.length];
      else if (e.key === 'Home') next = items[0];
      else if (e.key === 'End') next = items[items.length - 1];
      if (next) {
        e.preventDefault();
        next.querySelector('.sgStepBtn').focus();
      }
    });
  });

  /* ---------- Gerbang 1: konfirmasi fakta (simulasi) ---------- */
  var g1 = document.querySelector('[data-g1]');
  if (g1) {
    var g1Btn = g1.querySelector('[data-g1-btn]');
    var g1Note = g1.querySelector('[data-g1-note]');
    g1.addEventListener('click', function (e) {
      if (!g1Btn || !g1Btn.contains(e.target)) return;
      var done = g1.getAttribute('data-state') === 'done';
      g1.setAttribute('data-state', done ? 'pending' : 'done');
      g1Btn.textContent = done ? 'Konfirmasi fakta' : 'Batalkan konfirmasi';
      if (g1Note) {
        g1Note.textContent = done
          ? 'Field Rendah wajib dikonfirmasi manusia sebelum Gerbang 2 terbuka.'
          : 'Fakta terkonfirmasi. Draf dirakit ulang dan persetujuan lama dicabut.';
      }
    });
  }

  /* ---------- Gerbang 2: Setujui / tinjau ulang (simulasi) ---------- */
  var g2 = document.querySelector('[data-g2]');
  if (g2) {
    var g2Btn = g2.querySelector('[data-g2-btn]');
    var g2Note = g2.querySelector('[data-g2-note]');
    var g2Val = g2.querySelector('[data-g2-val]');
    g2.addEventListener('click', function (e) {
      if (!g2Btn || !g2Btn.contains(e.target)) return;
      var done = g2.getAttribute('data-state') === 'done';
      g2.setAttribute('data-state', done ? 'pending' : 'done');
      g2Btn.textContent = done ? 'Setujui' : 'Tinjau ulang';
      g2Btn.classList.toggle('btnPrimary', done);
      g2Btn.classList.toggle('btnSecondary', !done);
      if (g2Val) {
        g2Val.textContent = done ? 'DRAF — BELUM DISETUJUI' : 'FINAL · terkunci pada hash';
      }
      if (g2Note) {
        g2Note.textContent = done
          ? 'Belum ada yang dikirim. Menekan Setujui hanya mengunci berkas final.'
          : 'Disetujui dan dikunci. Belum ada yang dikirim — Anda masih perlu menekan Kirim ke bank.';
      }
    });
  }
})();
