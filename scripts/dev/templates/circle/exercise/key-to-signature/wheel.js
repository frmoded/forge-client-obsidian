  var countBtns = {};
  K1_COUNTS.forEach(function (n) {
    var b = document.createElement("button"); b.type = "button"; b.id = "count-" + (n < 0 ? "f" + -n : n > 0 ? "s" + n : "0"); b.textContent = k1CountText(n); b.setAttribute("aria-label", k1CountWords(n));
    b.addEventListener("click", function () { tapCount(n); }); $("counts").appendChild(b); countBtns[n] = b;
  });
