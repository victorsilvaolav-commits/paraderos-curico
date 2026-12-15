(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var raiz = document.documentElement, cuerpo = document.body;

  // (letra y contraste: en comun.js, igual en todas las páginas)
  var avisar = window.avisar || function () {};

  // ---------- escuchar: la voz del propio celular ----------
  var voz = window.speechSynthesis, activo = null, turno = 0;
  function reposo() { if (activo) { $('span', activo).textContent = activo.dataset.texto; activo = null; } }
  function elegirVoz() {
    var v = voz.getVoices().filter(function (x) { return /^es/i.test(x.lang); });
    function de(re) { return v.filter(function (x) { return re.test(x.lang); })[0]; }
    return de(/CL/i) || de(/US|419|MX|AR|CO/i) || v[0];
  }
  $$('.oir').forEach(function (b) {
    b.dataset.texto = $('span', b).textContent;
    if (!voz) { b.hidden = true; return; }
    b.addEventListener('click', function () {
      var mismo = activo === b, mio = ++turno;
      voz.cancel(); reposo();
      if (mismo) return;
      activo = b; $('span', b).textContent = 'Detener';
      // frase por frase: Chrome en Android corta los textos largos
      var frases = b.dataset.voz.match(/[^.:]+[.:]?/g).filter(function (t) { return t.trim(); }), v = elegirVoz();
      frases.forEach(function (t, i) {
        var u = new SpeechSynthesisUtterance(t.trim());
        u.lang = v ? v.lang : 'es-CL'; if (v) u.voice = v; u.rate = 0.95;
        if (i === frases.length - 1) u.onend = function () { if (mio === turno) reposo(); };
        u.onerror = function () { if (mio === turno) reposo(); };
        voz.speak(u);
      });
    });
  });
  if (voz) { voz.getVoices(); window.addEventListener('pagehide', function () { voz.cancel(); }); }

  // ---------- correo a Tránsito ----------
  var enviar = $('#enviar');
  function correo() {
    var d = cuerpo.dataset, p = $('input[name=problema]:checked').value;
    enviar.href = 'mailto:' + d.correo + '?subject=' + encodeURIComponent('Paradero ' + d.codigo + ' (' + d.nombre + '): ' + p) +
      '&body=' + encodeURIComponent('Hola:\r\n\r\nQuiero avisar de un problema en un paradero.\r\n\r\nParadero: ' + d.nombre +
        '\r\nCódigo: ' + d.codigo + '\r\nProblema: ' + p + '\r\n\r\nDetalle: ');
  }
  if (enviar) { $$('input[name=problema]').forEach(function (i) { i.addEventListener('change', correo); }); correo(); }
  var copiar = $('#copiar');
  if (copiar) copiar.addEventListener('click', function () {
    var t = copiar.dataset.copiar, listo = function () { copiar.textContent = 'Correo copiado'; avisar('Correo copiado'); setTimeout(function () { copiar.textContent = 'Copiar el correo'; }, 2500); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(listo, viejo); else viejo();
    function viejo() { var a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.appendChild(a); a.select(); try { document.execCommand('copy'); listo(); } catch (x) {} document.body.removeChild(a); }
  });

  // ---------- mapas ----------
  var NS = 'http://www.w3.org/2000/svg';
  function el(n, a, t) {
    var e = document.createElementNS(NS, n);
    for (var k in a) e.setAttribute(k, a[k]);
    if (t) e.textContent = t;
    return e;
  }
  function Mapa(caja, clave, otras) {
    var L = window.MAPA.lineas[clave], B = window.MAPA.base, self = this;
    var svg = el('svg', { 'aria-hidden': 'true' });
    function trazo(d, color, ancho) {
      svg.appendChild(el('path', { d: d, fill: 'none', stroke: color, 'stroke-width': ancho, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
    }
    // Curicó de fondo (14-12): áreas verdes y agua con los colores del mapa de la lámina A, y la línea del tren
    svg.appendChild(el('path', { d: B.verde, fill: '#d4e5c8' })); svg.appendChild(el('path', { d: B.lago, fill: '#a8c6e3' }));
    trazo(B.agua, '#a8c6e3', 2.4);
    trazo(B.menor, '#dededa', 1.3); trazo(B.mayor, '#bfbfba', 3);
    trazo(B.tren, '#77777c', 3.4); trazo(B.tren, '#ffffff', 1.4); svg.lastChild.setAttribute('stroke-dasharray', '5 5'); svg.lastChild.setAttribute('stroke-linecap', 'butt');
    (otras || []).forEach(function (o) { trazo(window.MAPA.lineas[o].d, window.MAPA.lineas[o].color, 2.5); svg.lastChild.setAttribute('opacity', '.55'); });
    trazo(L.d, '#fff', 10); trazo(L.d, L.color, 6);
    var capa = el('g'); svg.appendChild(capa); caja.appendChild(svg);
    // rótulos por importancia: el paradero, el destino, los lugares y las calles. Los que chocan no se dibujan.
    var tipo = function (t) { return L.lugares.filter(function (l) { return l[1] === t; }); };
    // la Plaza de Armas va antes que los lugares del recorrido, como «Centro · Plaza de Armas» en el mapa del cartel
    var ciudad = B.ciudad.map(function (c) { return [c[0], 'ciudad', c[2], c[3], c[1]]; });
    var plaza = ciudad.filter(function (c) { return c[0] === 'Plaza de Armas'; }), resto = ciudad.filter(function (c) { return c[0] !== 'Plaza de Armas'; });
    var rot = [['Usted está aquí', 'aqui', L.aqui[0], L.aqui[1]], [L.destino, 'fin', L.fin[0], L.fin[1]]].concat(plaza, tipo('lugar'), resto, tipo('calle'));
    var TONO = { verde: '#2f6b3a', agua: '#245f91', tren: '#4a4a4f' };
    var pts = L.d.slice(1).split('L').map(function (q) { return q.split(' ').map(Number); });
    var xs = pts.map(function (q) { return q[0]; }), ys = pts.map(function (q) { return q[1]; });
    var mm = [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)];

    // en el visor, los botones flotan sobre el mapa: «Ver todo» encuadra en lo que queda libre y los nombres los esquivan (14-12)
    function botones() {
      if (caja.id !== 'visor-mapa') return [];
      var c = caja.getBoundingClientRect();
      return $$('.visor-mover button, .visor-botones button').map(function (b) {
        var q = b.getBoundingClientRect(); return [q.left - c.left - 4, q.top - c.top - 4, q.right - c.left + 4, q.bottom - c.top + 4];
      });
    }
    var abajo = 0, corre = 0;   // píxeles tapados abajo, y cuánto correr el centro hacia un lado
    this.todo = function () {
      var W = caja.clientWidth, H = caja.clientHeight, w = W, h = H;
      if (!w || !h) return;
      var bs = botones(), izq = 0, der = W; abajo = corre = 0;
      if (bs.length) {
        var tope = Math.min.apply(0, bs.map(function (b) { return b[1]; }));
        if (tope >= 240) { abajo = H - tope; h = tope; }          // de pie: el mapa va arriba de los botones
        else {                                                    // acostado: va entre los dos grupos
          bs.forEach(function (b) { if (b[2] < W / 2) izq = Math.max(izq, b[2]); else der = Math.min(der, b[0]); });
          w = der - izq; corre = (izq + der - W) / 2;
        }
      }
      var esc = Math.max((mm[2] - mm[0]) / Math.max(60, w - 110), (mm[3] - mm[1]) / Math.max(60, h - 110)); // metros por píxel
      this.v = { x: (mm[0] + mm[2]) / 2 - corre * esc, y: (mm[1] + mm[3]) / 2 + abajo / 2 * esc, e: esc, max: esc * 1.3 };
      this.pinta();
    };
    this.pinta = function () {
      var v = self.v, w = caja.clientWidth, h = caja.clientHeight, e = v.e;
      v.x = Math.min(mm[2] + 300 + Math.abs(corre) * e, Math.max(mm[0] - 300 - Math.abs(corre) * e, v.x)); v.y = Math.min(mm[3] + 300 + abajo / 2 * e, Math.max(mm[1] - 300, v.y));
      svg.setAttribute('viewBox', [v.x - w * e / 2, v.y - h * e / 2, w * e, h * e].join(' '));
      while (capa.firstChild) capa.removeChild(capa.firstChild);
      var T = parseFloat(getComputedStyle(raiz).fontSize) * 0.8, ocupa = [], textos = el('g');
      var px = function (x) { return (x - v.x) / e + w / 2; }, py = function (y) { return (y - v.y) / e + h / 2; };
      var camino = []; // el trazado en píxeles, cada 6 px: los nombres evitan taparlo
      for (var k = 1; k < pts.length; k++) {
        var ax = px(pts[k - 1][0]), ay = py(pts[k - 1][1]), bx = px(pts[k][0]), by = py(pts[k][1]), n = Math.min(400, Math.ceil(Math.hypot(bx - ax, by - ay) / 6)) || 1;
        for (var j = 0; j <= n; j++) camino.push([ax + (bx - ax) * j / n, ay + (by - ay) * j / n]);
      }
      var tapa = function (c) { return camino.filter(function (q) { return q[0] > c[0] - 3 && q[0] < c[2] + 3 && q[1] > c[1] - 2 && q[1] < c[3] + 2; }).length; };
      var mx = function (x) { return (x - w / 2) * e + v.x; }, my = function (y) { return (y - h / 2) * e + v.y; };
      var bot = caja.parentNode.querySelector('.ampliar'); // los nombres no quedan bajo el botón
      if (bot) ocupa.push([bot.offsetLeft - 4, bot.offsetTop - 4, w, h]);
      ocupa = ocupa.concat(botones());
      // flechas de sentido, como las del cartel (flechas.py): círculo del color de la línea con una punta blanca, una por tramo recto
      var F = L.f.map(function (q) { return [px(q[0]), py(q[1])]; }), total = 0, hecho = 0, R = 6.5;
      for (var s = 1; s < F.length; s++) total += Math.hypot(F[s][0] - F[s - 1][0], F[s][1] - F[s - 1][1]);
      for (s = 1; s < F.length; s++) {
        var A = F[s - 1], Z = F[s], lg = Math.hypot(Z[0] - A[0], Z[1] - A[1]);
        if (lg >= 34) {
          var ux = (Z[0] - A[0]) / lg, uy = (Z[1] - A[1]) / lg, nf = Math.max(1, Math.floor(lg / 120));
          for (var f = 0; f < nf; f++) {
            var tt = (f + 0.5) / nf, dd = hecho + lg * tt, cx = A[0] + (Z[0] - A[0]) * tt, cy = A[1] + (Z[1] - A[1]) * tt;
            if (dd < 24 || dd > total - 24 || cx < 0 || cy < 0 || cx > w || cy > h) continue;
            var pt = function (a, b) { return mx(cx + ux * R * a - uy * R * b) + ',' + my(cy + uy * R * a + ux * R * b); };
            capa.appendChild(el('circle', { cx: mx(cx), cy: my(cy), r: R * e, fill: L.color, stroke: '#fff', 'stroke-width': 1.4 * e }));
            capa.appendChild(el('polygon', { points: [pt(0.62, 0), pt(-0.42, 0.55), pt(-0.12, 0), pt(-0.42, -0.55)].join(' '), fill: '#fff' }));
          }
        }
        hecho += lg;
      }
      // norte, arriba a la derecha
      var nx = w - 24, ny = 24;
      capa.appendChild(el('circle', { cx: mx(nx), cy: my(ny), r: 17 * e, fill: '#fff', stroke: '#161618', 'stroke-width': 1.5 * e }));
      capa.appendChild(el('polygon', { points: [[nx, ny - 13], [nx + 5, ny - 3], [nx - 5, ny - 3]].map(function (q) { return mx(q[0]) + ',' + my(q[1]); }).join(' '), fill: '#161618' }));
      capa.appendChild(el('text', { x: mx(nx), y: my(ny + 11), 'text-anchor': 'middle', 'font-size': 12 * e, 'font-weight': 700, fill: '#161618' }, 'N'));
      ocupa.push([nx - 21, ny - 21, w, ny + 21]);
      rot.forEach(function (r) {
        if (r[1] === 'calle' || r[1] === 'ciudad') return;
        var x = px(r[2]), y = py(r[3]), g = r[1] === 'aqui' ? 10 : 6;
        ocupa.push([x - g, y - g, x + g, y + g, r]);
      });
      rot.forEach(function (r) {
        var t = r[1], x = px(r[2]), y = py(r[3]), fuerte = t === 'aqui' || t === 'fin';
        if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return;
        if (t !== 'calle' && t !== 'ciudad') capa.appendChild(el('circle', { cx: r[2], cy: r[3], r: (t === 'aqui' ? 9 : 5) * e, fill: t === 'lugar' ? '#fff' : '#161618', stroke: t === 'lugar' ? '#161618' : '#fff', 'stroke-width': 2.6 * e }));
        var an = r[0].length * T * 0.5 + (fuerte ? 14 : 4), al = T * 1.35, d = t === 'aqui' ? 14 : 10;
        var op = t === 'ciudad' ? [[x - an / 2, y - al / 2], [x - an / 2, y - al - 8], [x - an / 2, y + 8], [x + 8, y - al / 2], [x - an - 8, y - al / 2],
            [x - an / 2, y - al - 22], [x - an / 2, y + 22], [x + 22, y - al / 2], [x - an - 22, y - al / 2], [x + 10, y + 10], [x - an - 10, y + 10], [x + 10, y - al - 10], [x - an - 10, y - al - 10]]
          : t === 'calle' ? [[x + 8, y - al / 2], [x - an - 8, y - al / 2], [x - an / 2, y - al - 6], [x - an / 2, y + 6]]
          : [[x + d, y - al / 2], [x - d - an, y - al / 2], [x - an / 2, y + d], [x - an / 2, y - d - al], [x + d * 0.6, y + d * 0.7], [x - d * 0.6 - an, y + d * 0.7], [x + d * 0.6, y - d * 0.7 - al], [x - d * 0.6 - an, y - d * 0.7 - al]];
        // el paradero y el destino siempre llevan su nombre: si no caben centrados, se corren hacia adentro
        var plz = t === 'ciudad' && r[0] === 'Plaza de Armas';
        // la Plaza queda dentro del recorrido: si su nombre no cabe al lado, va más lejos con una línea que lo une a su punto
        if (plz) [30, 48, 66].forEach(function (k) { op = op.concat([[x + k, y - al / 2], [x - an - k, y - al / 2], [x - an / 2, y - al - k], [x - an / 2, y + k],
          [x + k * 0.7, y + k * 0.7], [x - an - k * 0.7, y + k * 0.7], [x + k * 0.7, y - al - k * 0.7], [x - an - k * 0.7, y - al - k * 0.7]]); });
        if (fuerte || plz) op = op.concat(op.map(function (o) { return [Math.min(w - an - 5, Math.max(5, o[0])), Math.min(h - al - 5, Math.max(5, o[1]))]; }));
        op = op.map(function (o, i) { return { o: o, t: tapa([o[0], o[1], o[0] + an, o[1] + al]), i: i }; })
          .sort(function (a, b) { return a.t - b.t || a.i - b.i; }).filter(function (q) { return (t !== 'calle' && t !== 'ciudad') || q.t < 4; }).map(function (q) { return q.o; });
        for (var i = 0; i < op.length; i++) {
          var c = [op[i][0], op[i][1], op[i][0] + an, op[i][1] + al];
          if (c[0] < 4 || c[1] < 4 || c[2] > w - 4 || c[3] > h - 4) continue;
          if (ocupa.some(function (o) { return o[4] !== r && c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]; })) continue;
          ocupa.push(c);
          if (plz) {
            var lx = Math.max(c[0], Math.min(c[2], x)), ly = Math.max(c[1], Math.min(c[3], y));
            if (Math.hypot(lx - x, ly - y) > 14) textos.appendChild(el('line', { x1: mx(x), y1: my(y), x2: mx(lx), y2: my(ly), stroke: '#2f6b3a', 'stroke-width': 1.5 * e }));
            textos.appendChild(el('circle', { cx: r[2], cy: r[3], r: 5 * e, fill: '#2f6b3a', stroke: '#fff', 'stroke-width': 2 * e }));
          }
          if (fuerte) textos.appendChild(el('rect', { x: mx(c[0]), y: my(c[1]), width: an * e, height: al * e, rx: 4 * e, fill: t === 'aqui' ? '#161618' : '#fff', stroke: '#161618', 'stroke-width': 1.5 * e }));
          var a = { x: mx((c[0] + c[2]) / 2), y: my((c[1] + c[3]) / 2 + T * 0.32), 'text-anchor': 'middle', 'font-size': T * e, 'font-weight': t === 'calle' ? 500 : t === 'ciudad' ? 600 : 700, fill: t === 'aqui' ? '#fff' : t === 'calle' ? '#3d3d42' : t === 'ciudad' ? TONO[r[4]] : '#161618' };
          if (t === 'ciudad') a['font-style'] = 'italic';
          if (!fuerte) { a.stroke = '#fff'; a['stroke-width'] = 4 * e; a['paint-order'] = 'stroke'; a['stroke-linejoin'] = 'round'; }
          textos.appendChild(el('text', a, r[0]));
          break;
        }
      });
      capa.appendChild(textos);
    };
    this.zoom = function (f, x, y) {
      var v = self.v, w = caja.clientWidth, h = caja.clientHeight;
      if (x === undefined) { x = w / 2; y = h / 2; }
      var n = Math.min(v.max, Math.max(0.4, v.e * f));
      v.x += (x - w / 2) * (v.e - n); v.y += (y - h / 2) * (v.e - n); v.e = n; self.pinta();
    };
    this.mueve = function (dx, dy) { self.v.x -= dx * self.v.e; self.v.y -= dy * self.v.e; self.pinta(); };
  }

  function chico(d) {
    var b = $('.mapa', d);
    if (!d.open || !b) return;
    if (!b._m) b._m = new Mapa($('.mapa-vista', b), b.dataset.mapa);
    b._m.todo();
  }
  $$('details.linea').forEach(function (d) { d.addEventListener('toggle', function () { chico(d); }); });

  // ---------- mapa a la vista, con las líneas del paradero que tienen recorrido ----------
  var grande = $('.mapa.alto'), fichas = $$('.elegir button'), claves = fichas.map(function (f) { return f.dataset.ver; });
  function resto(k) { return claves.filter(function (c) { return c !== k; }); }
  function elige(k, anunciar) {
    var L = window.MAPA.lineas[k];
    fichas.forEach(function (f) { f.setAttribute('aria-pressed', f.dataset.ver === k); });
    $('.cual').textContent = L.nombre + ' → ' + L.destino;
    if (anunciar) avisar('Mapa: ' + L.nombre + ', va a ' + L.destino);
    grande.dataset.mapa = k; $('.mapa-vista', grande).textContent = '';
    grande._m = new Mapa($('.mapa-vista', grande), k, resto(k)); grande._m.todo();
  }
  fichas.forEach(function (f) { f.addEventListener('click', function () { elige(f.dataset.ver, true); }); });
  elige(claves[0]);
  $('#letra').addEventListener('click', function () { grande._m.todo(); $$('details.linea').forEach(chico); });

  var visor = $('#visor'), hueco = $('#visor-mapa'), M = null, dedos = {};
  $$('.mapa').forEach(function (b) {
    b.addEventListener('click', function () {
      var L = window.MAPA.lineas[b.dataset.mapa];
      $('#visor-titulo').textContent = L.nombre + ' → ' + L.destino;
      visor.setAttribute('aria-label', 'Mapa: ' + L.nombre + ', va a ' + L.destino);
      hueco.textContent = ''; dedos = {}; visor.showModal(); M = new Mapa(hueco, b.dataset.mapa, b === grande ? resto(b.dataset.mapa) : []); M.todo();
    });
  });
  $('#cerrar').addEventListener('click', function () { visor.close(); });
  $('#mas').addEventListener('click', function () { M.zoom(1 / 1.6); });
  $('#menos').addEventListener('click', function () { M.zoom(1.6); });
  $('#todo').addEventListener('click', function () { M.todo(); });
  var PASO = { n: [0, 1], s: [0, -1], o: [1, 0], e: [-1, 0] };   // mover hacia el norte = el dibujo baja
  function mover(k) { var p = PASO[k]; M.mueve(p[0] * hueco.clientWidth / 3, p[1] * hueco.clientHeight / 3); }
  $$('[data-mover]').forEach(function (b) { b.addEventListener('click', function () { mover(b.dataset.mover); }); });
  visor.addEventListener('keydown', function (e) {
    var k = { ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'o', ArrowRight: 'e' }[e.key];
    if (k && M) { e.preventDefault(); mover(k); }
    else if ((e.key === '+' || e.key === '=') && M) { e.preventDefault(); M.zoom(1 / 1.6); }
    else if (e.key === '-' && M) { e.preventDefault(); M.zoom(1.6); }
  });
  hueco.addEventListener('pointerdown', function (e) {
    try { hueco.setPointerCapture(e.pointerId); } catch (x) {}
    dedos[e.pointerId] = [e.clientX, e.clientY];
  });
  hueco.addEventListener('pointermove', function (e) {
    var a = dedos[e.pointerId];
    if (!a) return;
    var otro = Object.keys(dedos).filter(function (i) { return +i !== e.pointerId; })[0], n = [e.clientX, e.clientY];
    if (otro !== undefined) {
      var o = dedos[otro], r = hueco.getBoundingClientRect();
      var antes = Math.hypot(a[0] - o[0], a[1] - o[1]), ahora = Math.hypot(n[0] - o[0], n[1] - o[1]);
      if (antes > 10 && ahora > 10) M.zoom(antes / ahora, (n[0] + o[0]) / 2 - r.left, (n[1] + o[1]) / 2 - r.top);
    } else M.mueve(n[0] - a[0], n[1] - a[1]);
    dedos[e.pointerId] = n;
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { hueco.addEventListener(t, function (e) { delete dedos[e.pointerId]; }); });
  hueco.addEventListener('wheel', function (e) {
    e.preventDefault();
    var r = hueco.getBoundingClientRect();
    M.zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  window.addEventListener('resize', function () {
    if (visor.open && M) M.todo();
    grande._m.todo();
    $$('details.linea').forEach(chico);
  });
})();
