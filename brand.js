/* Which brand this address shows. One app, two faces:
   Gurushishya (kalaikoodam.raavanaa.org) and PractySync (practysync.com).
   For testing, add ?brand=ps or ?brand=gs to any address; it is remembered until the tab is closed.
   On the PractySync site the build puts index-ps.html in place, which sets window.BRAND before this runs. */
(function () {
  var B = window.BRAND;
  if (!B) {
    var q = /[?&]brand=(ps|gs)\b/.exec(location.search), v = null;
    try { if (q) sessionStorage.setItem("brand", q[1]); v = sessionStorage.getItem("brand"); } catch (e) {}
    var id = v || (/practysync/i.test(location.hostname) ? "ps" : "gs");
    B = window.BRAND = id === "ps" ? { id: "ps", name: "PractySync" } : { id: "gs", name: "Gurushishya" };
  }
  var d = document, ps = B.id === "ps";
  d.documentElement.setAttribute("data-brand", B.id);
  d.write('<link rel="stylesheet" href="' + (ps ? "/styles-ps.css" : "/styles.css") + '">');
  if (!ps) return;
  d.title = "PractySync";
  var set = function (sel, attr, val) { var e = d.querySelector(sel); if (e) e.setAttribute(attr, val); };
  set('meta[name="theme-color"]', "content", "#F7FAFD");
  set('meta[name="description"]', "content", "PractySync: practice makes perfect. Teachers set the practice, students tap Start.");
  set('link[rel="manifest"]', "href", "/manifest-ps.webmanifest");
  set('link[rel="icon"][sizes="32x32"]', "href", "/assets/ps/icon-32.png");
  set('link[rel="icon"][sizes="48x48"]', "href", "/assets/ps/icon-48.png");
  set('link[rel="apple-touch-icon"]', "href", "/assets/ps/icon-180.png");
})();
