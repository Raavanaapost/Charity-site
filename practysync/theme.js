/* Which look to show: 1 (sunrise logo) or 2 (green P logo). Add ?look=2 to any address to switch; the choice is remembered. */
(function () {
  var m = /[?&]look=([12])/.exec(location.search), k = "ps.look", v = null;
  try { if (m) localStorage.setItem(k, m[1]); v = localStorage.getItem(k); } catch (e) {}
  document.documentElement.setAttribute("data-look", (m && m[1]) || v || "1");
})();
