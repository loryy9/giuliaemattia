/* ============================================================
   Sito: menu, conto alla rovescia, modulo di conferma
   ============================================================ */
(function () {
  "use strict";

  var C = window.WEDDING;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- testi da config ---------- */
  $$("[data-rsvp-deadline]").forEach(function (el) { el.textContent = C.rsvpDeadline; });

  /* ---------- presentazione ---------- */
  $$("[data-deck-open]").forEach(function (b) {
    b.addEventListener("click", function () {
      closeMenu();
      window.GMDeck && window.GMDeck.open();
    });
  });

  /* ---------- menu ---------- */
  var topbar = $(".topbar"), menu = $("#menu"), toggle = $(".menu-toggle");
  function closeMenu() { menu.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); }
  toggle.addEventListener("click", function () {
    var open = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  $$("a", menu).forEach(function (a) { a.addEventListener("click", closeMenu); });
  window.addEventListener("scroll", function () {
    topbar.classList.toggle("is-scrolled", window.scrollY > 10);
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    var links = $$("a[href^='#']", menu);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) { l.classList.toggle("is-current", l.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["giorno", "dove", "programma", "viaggio", "rsvp"].forEach(function (id) { var el = document.getElementById(id); el && io.observe(el); });
  }

  /* ---------- conto alla rovescia ---------- */
  var target = new Date(C.date).getTime();
  function pad(n, l) { n = String(n); while (n.length < l) n = "0" + n; return n; }
  function tick() {
    var ms = target - Date.now();
    var d = Math.max(0, Math.floor(ms / 864e5));
    var h = Math.max(0, Math.floor(ms / 36e5) % 24);
    var m = Math.max(0, Math.floor(ms / 6e4) % 60);
    var cd = $("[data-countdown-grid]");
    if (cd) {
      $("[data-cd=d]", cd).textContent = d;
      $("[data-cd=h]", cd).textContent = pad(h, 2);
      $("[data-cd=m]", cd).textContent = pad(m, 2);
    }
    var txt = ms > 864e5 ? "Mancano " + d + " giorni" : ms > -864e5 ? "È oggi" : "Grazie per esserci stati";
    $$("[data-countdown]").forEach(function (el) { el.textContent = txt; });
  }
  tick();
  setInterval(tick, 30000);

  /* ---------- modulo di conferma ----------
     1. chi compila scrive il suo nome e aggiunge gli altri invitati
     2. sceglie sì / no
     3. se sì, compare una scheda "menu e allergie" per ogni nome inserito */
  var form = $("#rsvpForm");
  var people = $("#people");
  var personTpl = $("#personTpl");
  var diets = $("#diets");
  var dietTpl = $("#dietTpl");
  var dietGroup = $("#dietGroup");
  var status = $("#formStatus");
  var done = $("#rsvpDone");
  var refInput = form.elements.referente;
  var nextId = 1;
  var cards = {}; // id persona -> scheda menu e allergie

  // elenco delle persone, chi compila per primo
  function persons() {
    var list = [{ id: "me", nome: refInput.value.trim(), bambino: false, label: "Tu" }];
    $$(".person", people).forEach(function (row, i) {
      list.push({
        id: row.dataset.id,
        nome: $("[data-k=nome]", row).value.trim(),
        bambino: $("[data-k=bambino]", row).checked,
        label: "Invitato " + (i + 1)
      });
    });
    return list;
  }

  function renderDiets() {
    var list = persons(), keep = {};
    list.forEach(function (p) {
      var card = cards[p.id];
      if (!card) {
        card = cards[p.id] = dietTpl.content.firstElementChild.cloneNode(true);
        card.classList.add("is-new");
        if (p.id === "me") card.classList.add("guest--me");
      }
      $(".guest-me", card).textContent = p.nome || p.label;
      $(".chips", card).setAttribute("aria-label", "Menu e allergie di " + (p.nome || p.label));
      diets.appendChild(card); // appendChild sposta: l'ordine segue quello dei nomi
      keep[p.id] = true;
    });
    Object.keys(cards).forEach(function (id) {
      if (!keep[id]) { diets.removeChild(cards[id]); delete cards[id]; }
    });
  }

  function renumber() {
    $$(".person", people).forEach(function (row, i) { $(".person-n", row).textContent = "Invitato " + (i + 1); });
  }

  function addPerson() {
    var row = personTpl.content.firstElementChild.cloneNode(true);
    row.dataset.id = String(nextId++);
    row.classList.add("is-new");
    $(".guest-remove", row).addEventListener("click", function () {
      people.removeChild(row);
      renumber();
      renderDiets();
    });
    people.appendChild(row);
    renumber();
    renderDiets();
    $("[data-k=nome]", row).focus();
  }

  $("#addGuest").addEventListener("click", addPerson);
  refInput.addEventListener("input", renderDiets);
  people.addEventListener("input", renderDiets);

  $$("input[name=partecipa]", form).forEach(function (r) {
    r.addEventListener("change", function () {
      dietGroup.hidden = form.elements.partecipa.value !== "si";
      $(".choice", form).classList.remove("has-error");
    });
  });

  form.addEventListener("input", function (e) {
    var f = e.target.closest(".field");
    f && f.classList.remove("has-error");
  });

  function setStatus(msg, isError) {
    status.textContent = msg;
    status.classList.toggle("is-error", !!isError);
  }

  function validate() {
    var bad = [];
    $$(".has-error", form).forEach(function (el) { el.classList.remove("has-error"); });
    if (!refInput.value.trim()) bad.push(refInput);
    var email = form.elements.email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) bad.push(email);
    $$(".person [data-k=nome]", people).forEach(function (i) { if (!i.value.trim()) bad.push(i); });
    if (!form.elements.partecipa.value) { $(".choice", form).classList.add("has-error"); bad.push(form.elements.partecipa[0]); }
    bad.forEach(function (el) { var f = el.closest(".field"); f && f.classList.add("has-error"); });
    return bad;
  }

  function collectGuests() {
    return persons().map(function (p) {
      var card = cards[p.id];
      return {
        nome: p.nome,
        bambino: p.bambino,
        dieta: card ? $$("[data-diet]:checked", card).map(function (c) { return c.value; }) : [],
        note: card ? $("[data-k=note]", card).value.trim() : ""
      };
    });
  }

  renderDiets();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = validate();
    if (bad.length) {
      setStatus("Manca qualcosa: controllate i campi evidenziati.", true);
      bad[0].focus();
      return;
    }

    if (!C.web3formsKey || C.web3formsKey.indexOf("INSERISCI") === 0) {
      setStatus("Il modulo non è ancora collegato: manca la chiave Web3Forms in js/config.js.", true);
      return;
    }

    var yes = form.elements.partecipa.value === "si";
    var list = collectGuests();
    var ref = refInput.value.trim();
    var kids = list.filter(function (g) { return g.bambino; }).length;

    var data = {
      access_key: C.web3formsKey,
      subject: yes
        ? "Ci saranno: " + ref + " (" + list.length + (list.length === 1 ? " persona)" : " persone)")
        : "Non ci saranno: " + ref + (list.length > 1 ? " (" + list.length + " persone)" : ""),
      from_name: "Sito Giulia & Mattia",
      email: form.elements.email.value.trim(),
      "Chi risponde": ref,
      "Partecipa": yes ? "Sì" : "No",
      botcheck: form.elements.botcheck.checked
    };
    if (yes) {
      data["Numero persone"] = list.length + " (adulti " + (list.length - kids) + ", bambini " + kids + ")";
      data["Ospiti"] = list.map(function (g, i) {
        var needs = g.dieta.concat(g.note ? ["Note: " + g.note] : []);
        return (i + 1) + ". " + g.nome + (g.bambino ? " (bambino/a)" : "") + " | " + (needs.length ? needs.join(", ") : "nessuna esigenza");
      }).join("\n");
      var withNeeds = list.filter(function (g) { return g.dieta.length || g.note; });
      data["Menu e allergie"] = withNeeds.length
        ? withNeeds.map(function (g) { return g.nome + ": " + g.dieta.concat(g.note ? [g.note] : []).join(", "); }).join("\n")
        : "Nessuna esigenza";
    } else {
      data["Persone"] = list.map(function (g) { return g.nome; }).join(", ");
    }
    data["Messaggio"] = form.elements.messaggio.value.trim() || "-";

    var btn = $("button[type=submit]", form);
    btn.disabled = true;
    setStatus("Invio in corso…");

    fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (res) {
        if (!res.success) throw new Error(res.message || "invio non riuscito");
        $("#rsvpDoneText").textContent = yes
          ? "Vi aspettiamo il 27 agosto: " + list.map(function (g) { return g.nome; }).join(", ") + "."
          : "Ci dispiace che non possiate esserci. Grazie per avercelo fatto sapere.";
        form.hidden = true;
        done.hidden = false;
        done.scrollIntoView({ behavior: "smooth", block: "center" });
        setStatus("");
      })
      .catch(function () {
        setStatus("Non siamo riusciti a inviare la risposta. Riprovate tra poco, o scriveteci direttamente.", true);
      })
      .then(function () { btn.disabled = false; });
  });

  $("#rsvpAgain").addEventListener("click", function () {
    form.reset();
    $$(".person", people).forEach(function (row) { people.removeChild(row); });
    Object.keys(cards).forEach(function (id) { diets.removeChild(cards[id]); delete cards[id]; });
    renderDiets();
    dietGroup.hidden = true;
    done.hidden = true;
    form.hidden = false;
    refInput.focus();
  });
})();
