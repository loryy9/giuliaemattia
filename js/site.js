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

  /* ---------- modulo di conferma ---------- */
  var form = $("#rsvpForm");
  var guests = $("#guests");
  var tpl = $("#guestTpl");
  var guestsGroup = $("#guestsGroup");
  var absentGroup = $("#absentGroup");
  var status = $("#formStatus");
  var done = $("#rsvpDone");
  var refInput = form.elements.referente;

  function renumber() {
    $$(".guest", guests).forEach(function (g, i) { $(".guest-n", g).textContent = "Persona " + (i + 1); });
  }

  function addGuest(name, focus) {
    var li = tpl.content.firstElementChild.cloneNode(true);
    var nameInput = $("[data-k=nome]", li);
    if (name) nameInput.value = name;
    $(".guest-remove", li).addEventListener("click", function () {
      li.remove();
      renumber();
    });
    li.classList.add("is-new");
    guests.appendChild(li);
    renumber();
    if (focus) nameInput.focus();
    return li;
  }

  // la prima riga si compila col nome di chi risponde, finché non viene modificata a mano
  refInput.addEventListener("input", function () {
    var first = $(".guest [data-k=nome]", guests);
    if (first && first.dataset.auto === "1") first.value = refInput.value;
  });
  guests.addEventListener("input", function (e) {
    if (e.target.matches("[data-k=nome]")) e.target.dataset.auto = "0";
    var f = e.target.closest(".field");
    f && f.classList.remove("has-error");
  });

  $$("input[name=partecipa]", form).forEach(function (r) {
    r.addEventListener("change", function () {
      var yes = form.elements.partecipa.value === "si";
      guestsGroup.hidden = !yes;
      absentGroup.hidden = yes;
      $(".choice", form).classList.remove("has-error");
      if (yes && !guests.children.length) {
        var li = addGuest(refInput.value.trim());
        $("[data-k=nome]", li).dataset.auto = "1";
      }
    });
  });

  $("#addGuest").addEventListener("click", function () { addGuest("", true); });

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
    var p = form.elements.partecipa.value;
    if (!p) { $(".choice", form).classList.add("has-error"); bad.push(form.elements.partecipa[0]); }
    if (p === "si") {
      $$("[data-k=nome]", guests).forEach(function (i) { if (!i.value.trim()) bad.push(i); });
    }
    bad.forEach(function (el) { var f = el.closest(".field"); f && f.classList.add("has-error"); });
    return bad;
  }

  function collectGuests() {
    return $$(".guest", guests).map(function (g) {
      return {
        nome: $("[data-k=nome]", g).value.trim(),
        eta: $("[data-k=eta]", g).value,
        menu: $("[data-k=menu]", g).value,
        note: $("[data-k=note]", g).value.trim()
      };
    });
  }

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
    var list = yes ? collectGuests() : [];
    var ref = refInput.value.trim();
    var adults = list.filter(function (g) { return g.eta === "Adulto"; }).length;

    var data = {
      access_key: C.web3formsKey,
      subject: yes
        ? "Ci saranno: " + ref + " (" + list.length + (list.length === 1 ? " persona)" : " persone)")
        : "Non ci saranno: " + ref,
      from_name: "Sito Giulia & Mattia",
      email: form.elements.email.value.trim(),
      "Chi risponde": ref,
      "Telefono": form.elements.telefono.value.trim() || "-",
      "Partecipa": yes ? "Sì" : "No",
      botcheck: form.elements.botcheck.checked
    };
    if (yes) {
      data["Numero persone"] = list.length + " (adulti " + adults + ", bambini/ragazzi " + (list.length - adults) + ")";
      data["Ospiti"] = list.map(function (g, i) {
        return (i + 1) + ". " + g.nome + " | " + g.eta + " | " + g.menu + (g.note ? " | " + g.note : "");
      }).join("\n");
    } else {
      data["Per conto di"] = form.elements.assenti.value.trim() || "-";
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
    guests.innerHTML = "";
    guestsGroup.hidden = true;
    absentGroup.hidden = true;
    done.hidden = true;
    form.hidden = false;
    refInput.focus();
  });
})();
