(function () {
  document.documentElement.classList.add("js");

  // Mobile menu
  var btn = document.querySelector(".menu-btn");
  var menu = document.getElementById("menu");
  if (btn && menu) {
    var close = function () { menu.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", close); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("open")) { close(); btn.focus(); }
    });
  }

  // Footer year
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // Work filters
  var filters = document.querySelector(".filters");
  if (filters) {
    var cards = document.querySelectorAll(".work-card[data-cat]");
    filters.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-filter]");
      if (!b) return;
      filters.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      var f = b.getAttribute("data-filter");
      cards.forEach(function (c) { c.hidden = !(f === "all" || c.getAttribute("data-cat").split(" ").indexOf(f) > -1); });
    });
  }

  // Preselect plan on contact page from ?plan=
  var planSel = document.getElementById("plan");
  if (planSel) {
    var m = location.search.match(/[?&]plan=([a-z-]+)/);
    if (m) { var opt = planSel.querySelector('option[value="' + m[1] + '"]'); if (opt) planSel.value = m[1]; }
  }

  // Contact form: posts to /api/contact (Pages worker -> gs-groksites-form Worker -> email to Grok Sites)
  // Spam protection: honeypot, load-time field, Cloudflare Turnstile (explicit render, reset after each attempt).
  var form = document.getElementById("start-form");
  if (form) {
    var loadedField = form.querySelector("#form_loaded_at");
    if (loadedField) loadedField.value = String(Date.now());
    var esc = function (t) { return String(t).replace(/[<>&"]/g, ""); };
    var showMsg = function (html, isError) {
      var msg = document.getElementById("form-msg");
      msg.innerHTML = html;
      msg.classList.add("show");
      msg.classList.toggle("error", !!isError);
      msg.setAttribute("role", isError ? "alert" : "status");
      if (msg.focus) msg.focus();
    };
    var resetTurnstile = function () {
      try {
        if (window.turnstile && window.gsContactTurnstileId !== undefined) window.turnstile.reset(window.gsContactTurnstileId);
      } catch (err) { /* widget not ready */ }
    };
    var fallback = ' Please try again, or email us at <a href="mailto:hello@groksites.com">hello@groksites.com</a>.';
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var btn = form.querySelector('button[type="submit"]');
      var btnHtml = btn ? btn.innerHTML : "";
      var val = function (sel) { var el = form.querySelector(sel); return el ? el.value : ""; };
      var checked = form.querySelector('input[name="current"]:checked');
      var token = "";
      try {
        if (window.turnstile && window.gsContactTurnstileId !== undefined) token = window.turnstile.getResponse(window.gsContactTurnstileId) || "";
      } catch (err) { token = ""; }
      if (!token) {
        showMsg("<strong>Please complete the verification.</strong><br>Tick the verification box above the button, then send again.", true);
        return;
      }
      var data = {
        name: val("#name"), business: val("#business"), email: val("#email"), phone: val("#phone"),
        type: val("#type"), plan: val("#plan"), current: checked ? checked.value : "",
        url: val("#url"), msg: val("#msg"), company_website: val("#company_website"),
        form_loaded_at: val("#form_loaded_at"),
        "cf-turnstile-response": token
      };
      if (btn) { btn.disabled = true; btn.textContent = "Sending\u2026"; }
      fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json", "accept": "application/json" },
        body: JSON.stringify(data)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (body) { return { ok: r.ok && body.ok, body: body }; });
      }).then(function (res) {
        if (res.ok) {
          form.reset();
          if (loadedField) loadedField.value = String(Date.now());
          showMsg("<strong>Thanks" + (data.name ? ", " + esc(data.name) : "") + " \u2014 your brief was sent.</strong><br>We\u2019ll reply by email with next steps and a free demo plan.", false);
        } else {
          var detail = res.body && res.body.error ? esc(res.body.error) : "Something went wrong.";
          showMsg("<strong>Sorry, your message wasn\u2019t sent.</strong><br>" + detail + fallback, true);
        }
      }).catch(function () {
        showMsg("<strong>Sorry, your message wasn\u2019t sent.</strong><br>We couldn\u2019t reach the server." + fallback, true);
      }).then(function () {
        resetTurnstile();
        if (btn) { btn.disabled = false; btn.innerHTML = btnHtml; }
      });
    });
  }

  // Reveal on scroll
  var els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && els.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add("in"); });
  }
})();
