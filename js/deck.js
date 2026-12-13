/* ============================================================
   Presentazione a slide
   - si apre da sola alla prima visita (poi resta nel menu)
   - #presentazione nell'URL la riapre sempre
   - ogni slide può avere più "passi" (zoom dentro una foto)
   - le slide con data-map usano una mappa satellitare 3D (MapLibre)
   ============================================================ */
(function () {
  "use strict";

  var C = window.WEDDING;
  var SEEN_KEY = "gm-presentazione-vista";
  var MAPLIBRE = "https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl";

  var deck = document.getElementById("deck");
  var slides = Array.prototype.slice.call(deck.querySelectorAll(".slide"));
  var progress = deck.querySelector(".deck-progress");
  var btnPrev = deck.querySelector("[data-deck-prev]");
  var btnNext = deck.querySelector("[data-deck-next]");
  var hint = deck.querySelector(".deck-hint");
  var outside = [document.querySelector(".topbar"), document.querySelector("main"), document.querySelector(".footer")];
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var cur = -1, step = 0, lockedUntil = 0, isOpen = false;

  slides.forEach(function () { progress.appendChild(document.createElement("li")); });
  var dots = Array.prototype.slice.call(progress.children);

  function stepsOf(s) { return s.dataset.zoom ? JSON.parse(s.dataset.zoom).length : 1; }
  function now() { return performance.now(); }
  function lock(ms) { lockedUntil = now() + ms; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- navigazione ---------- */
  function show(i, st) {
    var prev = cur;
    var dir = i >= prev ? 1 : -1;

    if (i === prev) {
      step = st;
      applyStep(slides[i], st);
      lock(reduce ? 300 : 850);
      updateUi();
      return;
    }

    // "porta" di uscita: la copertina zooma dentro la &
    var leaving = slides[prev];
    if (leaving && leaving.hasAttribute("data-portal-exit")) {
      var p = leaving.querySelector("[data-portal]");
      if (p) {
        var r = p.getBoundingClientRect(), sr = leaving.getBoundingClientRect();
        leaving.style.transformOrigin = (r.left - sr.left + r.width / 2) + "px " + (r.top - sr.top + r.height * 0.55) + "px";
      }
    }

    slides.forEach(function (s, k) {
      s.classList.toggle("is-active", k === i);
      s.classList.toggle("is-past", k < i);
      if (k === i) s.removeAttribute("inert"); else s.setAttribute("inert", "");
    });

    cur = i;
    step = st;
    var s = slides[i];
    deck.classList.toggle("on-map", !!s.dataset.map);
    deck.classList.toggle("on-light", s.hasAttribute("data-light"));

    if (s.dataset.zoom) applyStep(s, st, true);
    if (s.dataset.map) mapEnter(s, dir); else mapLeave();
    // slide senza mappa prima della rotta: intanto, a mappa nascosta, si scaricano le immagini del volo
    if (!s.dataset.map && slides[i + 1] && slides[i + 1].dataset.map === "route") warmRoute();
    if (i === slides.length - 1) markSeen();

    lock(reduce ? 400 : 900);
    updateUi();
  }

  function next() {
    if (now() < lockedUntil) return;
    if (step < stepsOf(slides[cur]) - 1) show(cur, step + 1);
    else if (cur < slides.length - 1) show(cur + 1, 0);
    hint.classList.add("is-gone");
  }
  function prev() {
    if (now() < lockedUntil) return;
    if (step > 0) show(cur, step - 1);
    else if (cur > 0) show(cur - 1, stepsOf(slides[cur - 1]) - 1);
  }

  function updateUi() {
    dots.forEach(function (d, k) { d.classList.toggle("done", k <= cur); });
    btnPrev.disabled = cur === 0 && step === 0;
    btnNext.disabled = cur === slides.length - 1;
  }

  /* ---------- zoom dentro le foto ---------- */
  function applyStep(s, st, instant) {
    if (!s.dataset.zoom) return;
    var pts = JSON.parse(s.dataset.zoom), p = pts[st];
    // una slide può avere più foto: ogni passo sceglie la sua con "i"
    var imgs = s.querySelectorAll(".zoom-stage img");
    var img = imgs[p.i || 0] || imgs[0];
    var stage = img.parentNode;
    Array.prototype.forEach.call(imgs, function (im) { im.classList.toggle("is-on", im === img); });

    var place = function () {
      var W0 = stage.clientWidth, H0 = stage.clientHeight;
      var nw = img.naturalWidth || 1600, nh = img.naturalHeight || 1000;
      var k = Math.max(W0 / nw, H0 / nh);
      var W = nw * k, H = nh * k;
      var px = (W0 - W) / 2 + p.x * W, py = (H0 - H) / 2 + p.y * H;
      var tx = Math.min(0, Math.max(W0 - p.s * W0, W0 / 2 - p.s * px));
      var ty = Math.min(0, Math.max(H0 - p.s * H0, H0 / 2 - p.s * py));
      if (instant) img.style.transition = "none";
      img.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + p.s + ")";
      if (instant) { img.offsetWidth; img.style.transition = ""; }
    };
    if (img.complete) place(); else img.addEventListener("load", place, { once: true });

    var caps = s.querySelectorAll(".zoom-caps p");
    Array.prototype.forEach.call(caps, function (c, k) { c.classList.toggle("is-on", k === st); });
  }

  /* ---------- mappa satellitare ---------- */
  var map = null, mapPromise = null, marker = null, mapToken = 0;

  function loadMap() {
    if (mapPromise) return mapPromise;
    mapPromise = new Promise(function (resolve, reject) {
      var css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = MAPLIBRE + ".css";
      document.head.appendChild(css);

      var js = document.createElement("script");
      js.src = MAPLIBRE + ".js";
      js.onerror = reject;
      js.onload = function () {
        try {
          map = new maplibregl.Map({
            container: "deckMap",
            style: {
              version: 8,
              projection: { type: "globe" },
              sky: { "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 8, 0] },
              sources: {
                sat: {
                  type: "raster",
                  tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
                  tileSize: 256,
                  maxzoom: 19,
                  attribution: "Esri, Maxar, Earthstar Geographics"
                },
                labels: {
                  type: "raster",
                  tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"],
                  tileSize: 256,
                  maxzoom: 19
                },
                route: { type: "geojson", data: line([]) },
                ends: {
                  type: "geojson",
                  data: { type: "FeatureCollection", features: [pt(C.route.from), pt(C.route.to)] }
                }
              },
              layers: [
                { id: "sat", type: "raster", source: "sat" },
                { id: "labels", type: "raster", source: "labels", paint: { "raster-opacity": 0.9 } },
                { id: "route-glow", type: "line", source: "route", layout: { "line-cap": "round" }, paint: { "line-color": "#F9A5B5", "line-width": 10, "line-opacity": 0.25, "line-blur": 6 } },
                { id: "route", type: "line", source: "route", layout: { "line-cap": "round" }, paint: { "line-color": "#F9A5B5", "line-width": 3 } },
                { id: "ends", type: "circle", source: "ends", paint: { "circle-radius": 6, "circle-color": "#F9A5B5", "circle-stroke-color": "#2A201C", "circle-stroke-width": 2, "circle-opacity": 0, "circle-stroke-opacity": 0 } }
              ]
            },
            center: [10, 32],
            zoom: 1.3,
            interactive: false,
            attributionControl: { compact: true },
            fadeDuration: 0,
            maxTileCacheSize: 300
          });
          map.on("error", function () { /* tile mancanti: ignora */ });
          map.on("load", function () {
            var el = document.createElement("div");
            el.className = "venue-pin";
            el.style.opacity = "0";
            el.style.transition = "opacity .6s";
            marker = new maplibregl.Marker({ element: el }).setLngLat([C.venue.lng, C.venue.lat]).addTo(map);
            resolve(map);
            preload(map);
          });
        } catch (e) { reject(e); }
      };
      document.head.appendChild(js);
    });
    return mapPromise;
  }

  function pt(c) { return { type: "Feature", geometry: { type: "Point", coordinates: [c.lng, c.lat] } }; }
  function line(coords) { return { type: "Feature", geometry: { type: "LineString", coordinates: coords } }; }

  // arco di cerchio massimo Malpensa → Mombasa
  var arc = (function () {
    var rad = Math.PI / 180, a = C.route.from, b = C.route.to;
    var la1 = a.lat * rad, lo1 = a.lng * rad, la2 = b.lat * rad, lo2 = b.lng * rad;
    var d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((la2 - la1) / 2), 2) + Math.cos(la1) * Math.cos(la2) * Math.pow(Math.sin((lo2 - lo1) / 2), 2)));
    var out = [];
    for (var i = 0; i <= 120; i++) {
      var f = i / 120, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      var x = A * Math.cos(la1) * Math.cos(lo1) + B * Math.cos(la2) * Math.cos(lo2);
      var y = A * Math.cos(la1) * Math.sin(lo1) + B * Math.cos(la2) * Math.sin(lo2);
      var z = A * Math.sin(la1) + B * Math.sin(la2);
      out.push([Math.atan2(y, x) / rad, Math.atan2(z, Math.sqrt(x * x + y * y)) / rad]);
    }
    return out;
  })();

  function setRoute(f) {
    if (!map) return;
    var n = Math.max(0, Math.round(f * (arc.length - 1)));
    map.getSource("route").setData(line(f <= 0 ? [] : arc.slice(0, n + 1)));
    var o = f > 0 ? 1 : 0;
    map.setPaintProperty("ends", "circle-opacity", o);
    map.setPaintProperty("ends", "circle-stroke-opacity", o);
  }

  function drawRoute(tok, ms) {
    return new Promise(function (resolve) {
      var t0 = now();
      (function frame() {
        if (tok !== mapToken) return resolve();
        var f = Math.min(1, (now() - t0) / ms);
        setRoute(1 - Math.pow(1 - f, 3));
        if (f < 1) requestAnimationFrame(frame); else resolve();
      })();
    });
  }

  function small() { return window.innerWidth < 700; }
  function venueOffset() { return [0, small() ? -110 : -40]; }
  function venueZoom() { return small() ? 15.2 : 16; }
  // vista finale, inclinata in 3D
  function venueView() {
    return { center: [C.venue.lng, C.venue.lat], zoom: venueZoom(), pitch: 55, bearing: -25, offset: venueOffset() };
  }
  // stessa vista ma piatta: il volo arriva così, l'inclinazione si aggiunge dopo
  function venueFlat(z) {
    return { center: [C.venue.lng, C.venue.lat], zoom: z || venueZoom(), pitch: 0, bearing: 0, offset: venueOffset() };
  }
  function routeView() {
    var cam = map.cameraForBounds([[C.route.from.lng, C.route.to.lat], [C.route.to.lng, C.route.from.lat]], {
      padding: small() ? { top: 70, bottom: 360, left: 30, right: 30 } : { top: 100, bottom: 100, left: 640, right: 100 }
    });
    if (!cam) return { center: [22, 22], zoom: 2, pitch: 0, bearing: 0 };
    return { center: cam.center, zoom: Math.min(cam.zoom, 3.2), pitch: 0, bearing: 0 };
  }
  function routeClose() {
    var r = routeView();
    return Object.assign({}, r, { zoom: r.zoom + 0.9 });
  }
  function startView() {
    return { center: [-5, 38], zoom: small() ? 0.9 : 1.4, pitch: 0, bearing: 0 };
  }

  // Mentre si guardano copertina e data, la mappa (ancora invisibile) scarica
  // le immagini che serviranno: il globo, una "scala" di zoom sopra il borgo
  // (così durante la discesa c'è sempre un livello pronto) e la vista della rotta.
  var preloading = false;
  function preload(m) {
    preloading = true;
    var views = [startView(), venueFlat(4), venueFlat(6), venueFlat(8), venueFlat(10), venueFlat(12), venueFlat(14),
                 venueFlat(), venueView(), routeClose(), routeView()];
    var i = 0;
    (function nextView() {
      if (!preloading || i >= views.length) { preloading = false; return; }
      m.jumpTo(views[i++]);
      var done = false;
      var go = function () { if (done) return; done = true; clearTimeout(t); nextView(); };
      var t = setTimeout(go, 2000);
      m.once("idle", go);
    })();
  }

  // i nomi dei luoghi sono un secondo strato di immagini: li nascondiamo
  // durante il volo e li mostriamo all'arrivo
  function labels(on) {
    if (map) map.setLayoutProperty("labels", "visibility", on ? "visible" : "none");
  }
  function cut(on) {
    document.getElementById("deckMap").classList.toggle("is-cut", on);
  }
  function flyThen(tok, opts) {
    return new Promise(function (resolve) {
      map.once("moveend", function () { resolve(tok === mapToken); });
      map.flyTo(opts);
    });
  }

  function land(s) { s.classList.add("is-landed"); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  var VENUE_FLIGHT = 3800, VENUE_TILT = 1500, ROUTE_FLIGHT = 3200, ROUTE_DRAW = 1500;

  function mapEnter(s, dir) {
    var tok = ++mapToken;
    s.classList.remove("is-landed");
    loadMap().then(function (m) {
      if (tok !== mapToken) return;
      preloading = false;
      m.resize();
      m.stop();
      cut(false);
      var pin = marker.getElement();

      /* --- dal globo al borgo: volo piatto, poi inclinazione 3D --- */
      if (s.dataset.map === "venue") {
        setRoute(0);
        if (dir < 0 || reduce) {
          m.jumpTo(venueView());
          labels(true);
          pin.style.opacity = "1";
          land(s);
          return;
        }
        pin.style.opacity = "0";
        labels(false);
        m.jumpTo(startView());
        wait(200).then(function () {
          if (tok !== mapToken) return;
          return flyThen(tok, Object.assign(venueFlat(), { duration: VENUE_FLIGHT, curve: 1.42, essential: true }));
        }).then(function (ok) {
          if (!ok) return;
          labels(true);
          pin.style.opacity = "1";
          land(s);
          m.easeTo(Object.assign(venueView(), { duration: VENUE_TILT, easing: easeOut }));
          return new Promise(function (r) { m.once("moveend", function () { r(tok === mapToken); }); });
        }).then(function (ok) {
          if (!ok) return;
          m.easeTo({ bearing: m.getBearing() + 35, duration: 40000, easing: function (t) { return t; } });
        });
      }

      /* --- dal borgo alla rotta: si allontana dal borgo in un unico volo continuo --- */
      if (s.dataset.map === "route") {
        pin.style.transition = "none";
        pin.style.opacity = "0";
        pin.offsetWidth;
        pin.style.transition = "opacity .6s";
        labels(true);
        if (dir < 0 || reduce) {
          m.jumpTo(routeView());
          setRoute(1);
          land(s);
          return;
        }
        setRoute(0);
        // se la mappa non è già sul borgo (es. presentazione aperta a metà) partiamo da lì
        if (m.getZoom() < 10) m.jumpTo(venueView());
        flyThen(tok, Object.assign(routeView(), { duration: ROUTE_FLIGHT, curve: 1.6, essential: true })).then(function (ok) {
          if (!ok) return;
          land(s);
          drawRoute(tok, ROUTE_DRAW);
        });
      }
    }).catch(function () {
      // niente WebGL o niente rete: mostra comunque il testo
      land(s);
    });
  }

  function warmRoute() {
    var tok = mapToken;
    setTimeout(function () {
      if (tok !== mapToken || !map) return;
      var mid = { center: [(C.venue.lng + C.route.to.lng) / 2, (C.venue.lat + C.route.to.lat) / 2], zoom: 3, pitch: 0, bearing: 0 };
      var views = [venueFlat(9), venueFlat(6), mid, routeView()], i = 0;
      (function nextView() {
        if (tok !== mapToken) return;
        if (i >= views.length) { map.jumpTo(venueView()); return; }
        map.jumpTo(views[i++]);
        var done = false;
        var go = function () { if (done) return; done = true; clearTimeout(t); nextView(); };
        var t = setTimeout(go, 2500);
        map.once("idle", go);
      })();
    }, 1000); // aspetta che la mappa sia sparita
  }

  function mapLeave() {
    mapToken++;
    if (map) { map.stop(); cut(false); }
  }

  /* ---------- apertura / chiusura ---------- */
  function markSeen() {
    try { localStorage.setItem(SEEN_KEY, "1"); } catch (e) {}
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    deck.hidden = false;
    document.body.classList.add("deck-open");
    outside.forEach(function (el) { el && el.setAttribute("inert", ""); });
    cur = -1;
    slides.forEach(function (s) { s.classList.remove("is-past", "is-active", "is-landed"); s.style.transformOrigin = ""; });
    hint.classList.remove("is-gone");
    lockedUntil = 0;
    show(0, 0);
    deck.setAttribute("tabindex", "-1");
    deck.focus({ preventScroll: true });
    loadMap().catch(function () {});
  }

  function close(target) {
    if (!isOpen) return;
    isOpen = false;
    markSeen();
    mapLeave();
    deck.hidden = true;
    document.body.classList.remove("deck-open");
    outside.forEach(function (el) { el && el.removeAttribute("inert"); });
    if (location.hash === "#presentazione") history.replaceState(null, "", location.pathname + location.search);
    if (target) {
      var el = document.querySelector(target);
      if (el) setTimeout(function () { el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }, 250);
    }
  }

  /* ---------- input ---------- */
  deck.addEventListener("wheel", function (e) {
    e.preventDefault();
    if (Math.abs(e.deltaY) < 12 && Math.abs(e.deltaX) < 12) return;
    var d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (d > 0) next(); else prev();
  }, { passive: false });

  var touchY = null, touchX = null;
  deck.addEventListener("touchstart", function (e) {
    touchY = e.touches[0].clientY; touchX = e.touches[0].clientX;
  }, { passive: true });
  deck.addEventListener("touchend", function (e) {
    if (touchY === null) return;
    var dy = touchY - e.changedTouches[0].clientY, dx = touchX - e.changedTouches[0].clientX;
    touchY = null;
    if (Math.max(Math.abs(dy), Math.abs(dx)) < 45) return;
    var d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    if (d > 0) next(); else prev();
  });

  document.addEventListener("keydown", function (e) {
    if (!isOpen) return;
    var k = e.key;
    var onControl = e.target !== deck && /^(BUTTON|A|INPUT)$/.test(e.target.tagName);
    if (onControl && (k === " " || k === "Enter")) return;
    if (k === "ArrowDown" || k === "ArrowRight" || k === "PageDown" || k === " " || k === "Enter" && e.target === deck) { e.preventDefault(); next(); }
    else if (k === "ArrowUp" || k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); prev(); }
    else if (k === "Escape") close();
  });

  btnNext.addEventListener("click", function () { lockedUntil = Math.min(lockedUntil, now() + 350); next(); });
  btnPrev.addEventListener("click", function () { lockedUntil = Math.min(lockedUntil, now() + 350); prev(); });
  deck.querySelectorAll("[data-deck-close]").forEach(function (b) { b.addEventListener("click", function () { close(); }); });
  deck.querySelectorAll("[data-deck-goto]").forEach(function (b) { b.addEventListener("click", function () { close(b.dataset.deckGoto); }); });

  window.addEventListener("resize", function () {
    if (isOpen && cur >= 0 && slides[cur].dataset.zoom) applyStep(slides[cur], step, true);
  });
  window.addEventListener("hashchange", function () { if (location.hash === "#presentazione") open(); });

  window.GMDeck = { open: open, close: close };

  /* ---------- prima visita ---------- */
  var seen = false;
  try { seen = localStorage.getItem(SEEN_KEY) === "1"; } catch (e) {}
  if (!seen || location.hash === "#presentazione") open();
})();
