  // 2026-12-25-1298: "Hear it on the wheel": a plain link to the locked wheel page with the key and the chords of the lane. Only where this page has a web address: in the plugin it has none, and the note shows the wheel itself.
  function wheelLink(row, key, numerals) {
    var a = $("onwheel"); if (a) a.parentNode.removeChild(a); if (!key || !numerals.length || !/^https?:$/.test(location.protocol)) return;
    a = document.createElement("a"); a.id = "onwheel"; a.textContent = "Hear it on the wheel"; row.appendChild(a);
    a.href = "wheel_show.html#locked&play&key=" + key.replace("♯", "%23").replace("♭", "b") + "&chords=" + numerals.join(",").replace("°", "o");
  }
<!-- back BEGIN -->
  // 1354: the wheel opens in this page's frame, so the link says which page it goes back to (`settings`: the line it opens with).
  function wayBack(settings) { var a = $("onwheel"); if (a) a.setAttribute("href", a.getAttribute("href") + "&back=" + encodeURIComponent(location.pathname.replace(/^.*\//, "") + settings)); }
<!-- back END -->
