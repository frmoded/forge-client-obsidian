  // The scale on the staff, drawn by the scale view: no key signature, each sharp or flat before its note. The scale view rings the first and the LAST note it is given as the key note; here the last is the seventh, so its ring is taken off.
  function c3DrawScale(c, alt) {
    var p = c3StaffNotes(c, alt); drawStaff(p.notes, p.midis);
    staff.querySelector('.head[data-index="6"]').setAttribute("class", "head");
    staff.setAttribute("aria-label", c3StaffLabel(c, alt));
  }
  var countBtns = {};
  C3_COUNTS.forEach(function (n) {
    var b = document.createElement("button"); b.type = "button"; b.id = "count-" + (n < 0 ? "f" + -n : n > 0 ? "s" + n : "0"); b.textContent = n === 0 ? "0" : Math.abs(n) + (n > 0 ? "♯" : "♭"); b.setAttribute("aria-label", n === 0 ? "No sharps or flats" : Math.abs(n) + (n > 0 ? " sharp" : " flat") + (Math.abs(n) === 1 ? "" : "s"));
    b.addEventListener("click", function () { apply(c3Tap(state, n)); }); $("counts").appendChild(b); countBtns[n] = b;
  });
