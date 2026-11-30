/* ==========================================================================
   Grok Sites — pricing.js
   ONE place to change prices. Every element with data-price="<key>" on the
   site is filled from this object when the page loads.
   The HTML also contains the same numbers as fallback text (for visitors
   without JavaScript) — if you change a price here, run
   `grep -rn 'data-price' *.html` and update the fallback text too.
   ========================================================================== */
window.GS_PRICING = {
  build: "$500",          // one-time website build
  care: "$99",            // monthly managed hosting & care
  careHours: "1 hour",    // update time included per month (human-equivalent)
  careUpdates: "4",       // typical number of small updates per month
  annualTotal: "$1,188",  // 12 x care (annual prepay)
  annualBuild: "$0"       // build price with annual prepay offer
};
(function () {
  var p = window.GS_PRICING;
  document.querySelectorAll("[data-price]").forEach(function (el) {
    var k = el.getAttribute("data-price");
    if (Object.prototype.hasOwnProperty.call(p, k)) el.textContent = p[k];
  });
})();
