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

  // Sample contact form (no backend yet)
  var form = document.getElementById("start-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = document.getElementById("form-msg");
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var name = (form.querySelector("#name") || {}).value || "";
      msg.innerHTML = "<strong>Thanks" + (name ? ", " + name.replace(/[<>&"]/g, "") : "") + " — this is a sample confirmation.</strong><br>The form isn’t connected yet, so nothing was sent. Once it’s live, we’ll reply with next steps and a free demo plan.";
      msg.classList.add("show");
      msg.setAttribute("role", "status");
      msg.focus && msg.focus();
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
