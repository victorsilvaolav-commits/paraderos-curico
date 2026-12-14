// Común a todas las páginas (14-12, diagnóstico de accesibilidad): ajustes de lectura, menú «Paraderos» y avisos al lector de pantalla.
(function () {
  'use strict';
  var raiz = document.documentElement;

  // ---------- ajustes de lectura: letra y contraste, guardados en el celular y aplicados en todas las páginas ----------
  // (el <head> ya los aplicó antes de dibujar; aquí solo se marcan los botones y se cambian)
  [['letra', 'grande'], ['contraste', 'contraste']].forEach(function (p) {
    var b = document.getElementById(p[0]);
    if (!b) return;
    function pon(v) {
      raiz.classList.toggle(p[1], v); b.setAttribute('aria-pressed', v);
      try { localStorage.setItem(p[0], v ? '1' : ''); } catch (e) {}
    }
    b.setAttribute('aria-pressed', raiz.classList.contains(p[1]));
    b.addEventListener('click', function () { pon(!raiz.classList.contains(p[1])); });
  });

  // ---------- aviso al lector de pantalla (región role=status) ----------
  var estado = document.getElementById('estado');
  window.avisar = function (t) {
    if (!estado) return;
    estado.textContent = '';
    setTimeout(function () { estado.textContent = t; }, 60);   // vaciar y volver a poner: así se anuncia aunque se repita
  };

  // ---------- menú «Paraderos»: se cierra con Escape, al tocar afuera y al elegir ----------
  var menu = document.querySelector('.menu');
  if (menu) {
    var resumen = menu.querySelector('summary');
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { menu.open = false; resumen.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    Array.prototype.forEach.call(menu.querySelectorAll('a'), function (a) {
      a.addEventListener('click', function () { menu.open = false; });
    });
  }
})();
