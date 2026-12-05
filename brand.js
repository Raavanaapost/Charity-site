/* Which brand and look this address shows. One app, several faces:
   - Thaamarai, formerly Gurushishya (kalaikoodam.raavanaa.org); the old Gurushishya pictures stay in /assets (gs-*)
   - Practysync (any address with "practysync" in it): the maroon and gold "classic" look with the Practysync logo
   - Practysync "blue": the earlier navy and teal look, kept as a saved design. Add ?look=blue to see it, ?look=classic to go back.
   For testing, add ?brand=ps or ?brand=gs to any address. Choices are remembered until the tab is closed.
   On the Practysync addresses, index-ps.html is served, which sets window.BRAND before this runs. */
(function () {
  var get = function (re, key) { var q = re.exec(location.search), v = null; try { if (q) sessionStorage.setItem(key, q[1]); v = sessionStorage.getItem(key); } catch (e) { v = q && q[1]; } return v; };
  var forced = get(/[?&]brand=(ps|gs)\b/, "brand"), look = get(/[?&]look=(classic|blue)\b/, "look");
  var B = window.BRAND;
  var id = forced || (B && B.id) || (/practysync/i.test(location.hostname) ? "ps" : "gs");
  B = window.BRAND = id === "ps" ? { id: "ps", name: "Practysync", look: look === "blue" ? "blue" : "classic" } : { id: "gs", name: "Thaamarai", look: "" };
  var d = document, ps = B.id === "ps", blue = B.look === "blue";
  d.documentElement.setAttribute("data-brand", B.id);
  if (B.look) d.documentElement.setAttribute("data-look", B.look);
  d.write('<link rel="stylesheet" href="' + (blue ? "/styles-ps.css" : "/styles.css") + '">');
  if (!ps) return;
  d.title = "Practysync";
  var set = function (sel, attr, val) { var e = d.querySelector(sel); if (e) e.setAttribute(attr, val); };
  var dir = blue ? "/assets/ps/" : "/assets/ps5/";
  if (blue) set('meta[name="theme-color"]', "content", "#F7FAFD");
  set('meta[name="description"]', "content", "Practysync: practice makes perfect. A simple way to learn, practise and improve.");
  set('link[rel="manifest"]', "href", "/manifest-ps.webmanifest");
  set('link[rel="icon"][sizes="32x32"]', "href", dir + "icon-32.png");
  set('link[rel="icon"][sizes="48x48"]', "href", dir + "icon-48.png");
  set('link[rel="apple-touch-icon"]', "href", dir + "icon-180.png");
})();
