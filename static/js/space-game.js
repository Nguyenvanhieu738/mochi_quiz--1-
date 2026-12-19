(function () {
    function $(id) { return document.getElementById(id); }
    function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    var LET = ["A", "B", "C", "D"];
    var G = { open: false, mode: "menu", order: [], qi: 0, score: 0, dur: 30, el: 0, raf: 0, last: 0, q: null, ships: [] };
    var BEST = "mochi_game_best";
    function deck() { return (typeof state !== "undefined" && state.questions) ? state.questions : []; }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function best() { try { return Number(localStorage.getItem(BEST) || 0); } catch (e) { return 0; } }
    function geom() {
      var top0 = $("gm-hud").offsetHeight + 8, avail = window.innerHeight - top0 - 56, n = Math.max(1, G.ships.length), lane = Math.min(avail / n, 84);
      var earth = $("gm-earth"), endX = earth.offsetLeft + earth.offsetWidth * 0.55;
      return { top: top0 + (avail - lane * n) / 2, lane: lane, endX: endX };
    }
    function place(s, k, g, t) {
      var startX = window.innerWidth - s.el.offsetWidth - 12;
      var x = startX + (g.endX - startX) * t;
      s.el.style.top = (g.top + g.lane * (k + 0.5)) + "px";
      s.el.style.transform = "translate(" + x + "px, -50%)";
    }
    function overlay(card) { var o = $("gm-over"); o.innerHTML = ""; o.appendChild(card); o.classList.add("show"); }
    function closeOver() { $("gm-over").classList.remove("show"); }
    function menu() {
      G.mode = "menu"; cancelAnimationFrame(G.raf); $("gm-field").innerHTML = ""; $("gm-q").textContent = "Bảo vệ Trái Đất";
      $("gm-earth").textContent = "🌍"; $("gm-barfill").style.width = "100%"; $("gm-stat").textContent = "Kỷ lục: " + best();
      var c = h("div", "gm-card"); c.appendChild(h("h2", "", "🚀 Bảo vệ Trái Đất"));
      if (!deck().length) {
        c.appendChild(h("p", "", "Chưa có câu hỏi nào. Hãy nạp đề ở tab Nhập đề trước nhé 🌸"));
        var r0 = h("div", "row"); var b0 = h("button", "gm-btn", "Đóng"); b0.onclick = exitGame; r0.appendChild(b0); c.appendChild(r0); overlay(c); return;
      }
      c.appendChild(h("p", "", "4 phi thuyền địch mang 4 đáp án đang lao về Trái Đất. Chọn đúng đáp án để bắn hạ, chọn sai là cả đàn lao xuống!"));
      c.appendChild(h("p", "", "Bấm vào phi thuyền hoặc nhấn A–D (1–4). Số câu trong đề: " + deck().length));
      var p = h("p", "", "Thời gian bay mỗi câu: "); var sel = h("select");
      [15, 20, 30, 45, 60].forEach(function (v) { var o = h("option", "", v + " giây"); o.value = v; if (v === G.dur) o.selected = true; sel.appendChild(o); });
      sel.onchange = function () { G.dur = Number(sel.value); }; p.appendChild(sel); c.appendChild(p);
      var r = h("div", "row"); var go = h("button", "gm-btn", "Bắt đầu"); go.onclick = startGame;
      var ex = h("button", "gm-btn alt", "Thoát"); ex.onclick = exitGame; r.appendChild(go); r.appendChild(ex); c.appendChild(r); overlay(c);
    }
    function startGame() {
      var n = deck().length; G.order = []; for (var i = 0; i < n; i++) G.order.push(i);
      shuffle(G.order); G.qi = 0; G.score = 0; closeOver(); nextQ();
    }
    function nextQ() {
      if (G.qi >= G.order.length) { finish(true, ""); return; }
      G.q = deck()[G.order[G.qi]]; G.mode = "play"; G.el = 0;
      $("gm-earth").textContent = "🌍"; $("gm-q").textContent = "Câu " + (G.qi + 1) + "/" + G.order.length + ": " + G.q.prompt;
      var f = $("gm-field"); f.innerHTML = ""; G.ships = [];
      G.q.options.forEach(function (txt, i) {
        if (!String(txt).trim()) return;
        var el = h("div", "gm-ship"); el.appendChild(h("span", "ic", "🛸"));
        var tx = h("span", "tx"); tx.appendChild(h("b", "", LET[i] + ".")); tx.appendChild(document.createTextNode(txt)); el.appendChild(tx);
        el.onclick = function () { pick(i); }; f.appendChild(el); G.ships.push({ i: i, el: el });
      });
      $("gm-stat").textContent = "Điểm: " + G.score + "  •  Kỷ lục: " + best();
      G.last = performance.now(); cancelAnimationFrame(G.raf); G.raf = requestAnimationFrame(loop);
    }
    function loop(now) {
      if (G.mode !== "play") return;
      G.raf = requestAnimationFrame(loop);
      G.el += Math.min(0.1, (now - G.last) / 1000); G.last = now;
      var t = G.el / G.dur, g = geom();
      if (t >= 1) { rush(-1, "Hết giờ! Phi thuyền địch đã tới nơi."); return; }
      $("gm-barfill").style.width = ((1 - t) * 100) + "%";
      G.ships.forEach(function (s, k) { place(s, k, g, t); });
    }
    function pick(i) {
      if (G.mode !== "play") return;
      var s = G.ships.filter(function (x) { return x.i === i; })[0]; if (!s) return;
      if (i === G.q.answer_index) {
        G.mode = "resolve"; s.el.classList.add("hit"); s.el.firstChild.textContent = "💥"; G.score++;
        if (G.score > best()) { try { localStorage.setItem(BEST, String(G.score)); } catch (e) {} }
        G.ships.forEach(function (o) { if (o !== s) o.el.style.opacity = "0"; });
        G.qi++; setTimeout(nextQ, 900);
      } else { s.el.classList.add("bad"); rush(i, "Bạn chọn nhầm đáp án " + LET[i] + "."); }
    }
    function rush(wrongI, why) {
      G.mode = "lose"; var g = geom();
      G.ships.forEach(function (s) { s.el.style.transition = "transform 0.7s ease-in"; s.el.style.transform = "translate(" + (g.endX - 30) + "px, -50%)"; });
      setTimeout(function () { $("gm-earth").textContent = "💥"; $("gm-earth").classList.add("shake"); }, 650);
      setTimeout(function () { $("gm-earth").classList.remove("shake"); finish(false, why); }, 1300);
    }
    function finish(win, why) {
      G.mode = "end"; var c = h("div", "gm-card");
      c.appendChild(h("h2", "", win ? "🏆 Chiến thắng! Trái Đất an toàn" : "💥 Trái Đất thất thủ!"));
      if (why) c.appendChild(h("p", "", why));
      if (!win && G.q) {
        c.appendChild(h("p", "", "Đáp án đúng: " + LET[G.q.answer_index] + ". " + G.q.options[G.q.answer_index]));
        if (G.q.explanation) c.appendChild(h("p", "", "💡 " + G.q.explanation));
      }
      c.appendChild(h("p", "", "Điểm: " + G.score + "  •  Kỷ lục: " + best()));
      var r = h("div", "row"); var a = h("button", "gm-btn", "Chơi lại"); a.onclick = startGame;
      var m = h("button", "gm-btn alt", "Menu"); m.onclick = menu; var x = h("button", "gm-btn alt", "Thoát"); x.onclick = exitGame;
      r.appendChild(a); r.appendChild(m); r.appendChild(x); c.appendChild(r); overlay(c);
    }
    function openGame() { G.open = true; $("gm").classList.add("open"); menu(); }
    function exitGame() { G.open = false; G.mode = "menu"; cancelAnimationFrame(G.raf); $("gm").classList.remove("open"); closeOver(); }
    $("gm-fab").addEventListener("click", openGame);
    $("gm-exit").addEventListener("click", exitGame);
    document.addEventListener("keydown", function (e) {
      if (!G.open) return;
      e.stopPropagation();
      if (e.key === "Escape") { exitGame(); return; }
      var map = { A: 0, B: 1, C: 2, D: 3, "1": 0, "2": 1, "3": 2, "4": 3 }, k = e.key.toUpperCase();
      if (k in map) pick(map[k]);
    }, true);
  })();
