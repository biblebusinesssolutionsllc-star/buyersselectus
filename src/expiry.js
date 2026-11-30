// Hides coupons and price drops once they pass their freshness window, so a stale code
// disappears even if the site hasn't been rebuilt. Shows the "nothing right now" note if all expire.
(function () {
  var now = Date.now();
  document.querySelectorAll("[data-expires]").forEach(function (el) {
    if (Date.parse(el.getAttribute("data-expires")) <= now) {
      var item = el.closest(".deal-item") || el;
      el.remove();
      if (item !== el && !item.querySelector("[data-expires]")) item.remove();
    }
  });
  document.querySelectorAll(".deal-lane").forEach(function (lane) {
    if (!lane.querySelector(".deal-item")) lane.remove();
  });
  document.querySelectorAll(".coupon-slot").forEach(function (slot) {
    if (!slot.querySelector("[data-expires]")) {
      var e = slot.querySelector(".coupon-empty");
      if (e) e.hidden = false;
    }
  });
  var deals = document.querySelector(".deals");
  if (deals && !deals.querySelector(".deal-item")) {
    var empty = deals.querySelector(".deals-empty");
    if (empty) empty.hidden = false;
  }
})();
