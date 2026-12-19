(function () {
    var KEY = "mochi_cursor_color";
    function lum(hex) { var n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
    function uri(inner) { return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 28 28">' + inner + '</svg>') + '")'; }
    function apply(c) {
      var st = lum(c) > 0.7 ? "#222222" : "#ffffff";
      var arrow = '<path d="M4 2l18 9-8 2-3 8z" fill="' + c + '" stroke="' + st + '" stroke-width="1.6" stroke-linejoin="round"/>';
      var shapes = '<rect x="9.5" y="2" width="4.4" height="15" rx="2.2"/><rect x="14" y="10" width="3.6" height="9" rx="1.8"/><rect x="17.5" y="11" width="3.6" height="9" rx="1.8"/><rect x="21" y="12.5" width="3.4" height="8" rx="1.7"/><rect x="6" y="14" width="18" height="11" rx="5.5"/>';
      var hand = '<g fill="' + st + '" stroke="' + st + '" stroke-width="3" stroke-linejoin="round">' + shapes + '</g><g fill="' + c + '">' + shapes + '</g>';
      var r = document.documentElement.style;
      r.setProperty("--cur-a", uri(arrow)); r.setProperty("--cur-h", uri(hand));
      Array.prototype.forEach.call(document.querySelectorAll(".cur-dot"), function (d) { d.classList.toggle("active", d.getAttribute("data-c") === c); });
      document.getElementById("amb-cur").value = c;
      try { localStorage.setItem(KEY, c); } catch (e) {}
    }
    var c0 = "#e8668a"; try { c0 = localStorage.getItem(KEY) || c0; } catch (e) {}
    apply(c0);
    document.getElementById("amb-curs").addEventListener("click", function (e) { var d = e.target.closest("[data-c]"); if (d) apply(d.getAttribute("data-c")); });
    document.getElementById("amb-cur").addEventListener("input", function (e) { apply(e.target.value); });
  })();
