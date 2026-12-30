  // ---- the tabs (2026-12-28-1311) -----------------------------------------------------------------------------------------------------------------
  //   triad_page.html                             the six tabs, open on Kinds
  //   triad_page.html#tab=build                   the same, open on another one: kinds, scale, degree, key, build or ear
  //   triad_page.html#tab=ear&locked              that tab alone, with no tab row
  // The tabs with a triad take settings: key=G (Eb, F%23), kind=minor (kinds), scale=dorian (scale, degree), degree=2 (degree).
  // Each tab is a program of its own, started when it is first opened. Only the open tab stands in the document, so two tabs may use the same ids; a tab that is left keeps its state, and what it plays stops.
  // 2026-12-29-1323a: the tabs share one skeleton (make-triad-page.mjs); its two drawings get their size here, for every tab: the keyboard fills the room that a neck takes, the staff has room for the digits under a middle C.
  function sameKeys(strip, keys) { strip.setAttribute("viewBox", "0 0 332 78"); for (var k in keys) keys[k].querySelector("rect").setAttribute("height", keys[k].getAttribute("class").indexOf("black") >= 0 ? 47 : 76); }
  function sameStaff(staff, st) { staff.setAttribute("viewBox", "0 0 " + st.width + " " + (st.height + 12)); }
  var TABS = { @@TABS@@ }, LINE = Object.create(null), wrong = "", opened = {}, now = null, room = document.getElementById("room"), bar = document.getElementById("tabs");
  location.hash.slice(1).split("&").forEach(function (p) { var i = p.indexOf("="), v = i < 0 ? "" : p.slice(i + 1); try { v = decodeURIComponent(v); } catch (e) {} LINE[i < 0 ? p : p.slice(0, i)] = v; });
  function one(name, words, otherwise) {
    if (!(name in LINE)) return otherwise; if (words.indexOf(LINE[name]) >= 0) return LINE[name];
    var w = words.map(function (x) { return name + "=" + x; }), last = w.pop(); wrong = wrong || "There is no " + name + " \"" + LINE[name] + "\" here. Write " + w.join(", ") + " or " + last + "."; return otherwise;
  }
  function show(id) {
    if (now) { now.stop(); now.nodes.forEach(function (n) { room.removeChild(n); }); }
    var t = opened[id], first = !t;
    if (first) { var piece = document.getElementById("tab-" + (TABS[id][2] || id)).content.cloneNode(true); t = opened[id] = { nodes: Array.prototype.slice.call(piece.childNodes), stop: function () {} }; piece.querySelector(".wrap").setAttribute("data-mode", id); }
    t.nodes.forEach(function (n) { room.appendChild(n); }); now = t;
    if (first) { t.stop = start(id) || t.stop; if (wrong) { bar.textContent = ""; room.textContent = wrong; return; } } else window.dispatchEvent(new Event("resize"));      // the frame may have another width by now
    document.querySelector("title").textContent = TABS[id][1];
    Array.prototype.forEach.call(bar.children, function (b) { b.setAttribute("aria-selected", b.getAttribute("data-tab") === id ? "true" : "false"); });
  }
  var from = one("tab", Object.keys(TABS), "kinds");
  if ("locked" in LINE) bar.parentNode.removeChild(bar);
  else Object.keys(TABS).forEach(function (id) { var b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("data-tab", id); b.textContent = TABS[id][0]; b.addEventListener("click", function () { if (now !== opened[id]) { LINE = Object.create(null); show(id); } }); bar.appendChild(b); });
  show(from);
