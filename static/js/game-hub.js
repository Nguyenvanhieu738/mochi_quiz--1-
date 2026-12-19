(function () {
    function $(id) { return document.getElementById(id); }
    function h(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
    var LET = ["A", "B", "C", "D"], H = { open: false, ids: [], raf: 0, onKey: null, inMenu: true };
    function deck() { return (typeof state !== "undefined" && state.questions) ? state.questions : []; }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    var Qs = { l: [], i: 0 };
    function nextQ() { if (Qs.i >= Qs.l.length) { Qs.l = shuffle(deck().slice()); Qs.i = 0; } return Qs.l[Qs.i++]; }
    function T(f, ms) { var id = setTimeout(f, ms); H.ids.push(id); return id; }
    function I(f, ms) { var id = setInterval(f, ms); H.ids.push(id); return id; }
    function stop() { H.ids.forEach(function (i) { clearTimeout(i); clearInterval(i); }); H.ids = []; cancelAnimationFrame(H.raf); H.onKey = null; H.inMenu = false; }
    function body() { var b = $("gh-body"); b.innerHTML = ""; return b; }
    function hearts(n) { return "❤️".repeat(Math.max(0, n)); }
    function opts(q, cb) {
      var w = h("div", "gh-opts"); w.bs = [];
      q.options.forEach(function (t, i) {
        if (!String(t).trim()) return;
        var b = h("button", "gh-opt", LET[i] + ". " + t); b.onclick = function () { cb(i); }; w.appendChild(b); w.bs.push({ i: i, b: b });
      });
      return w;
    }
    function reveal(w, q, chosen) { w.bs.forEach(function (x) { if (x.i === q.answer_index) x.b.classList.add("ok"); else if (x.i === chosen) x.b.classList.add("no"); }); }
    function valid(q, i) { return String(q.options[i] || "").trim() !== ""; }
    function over(title, msg, again) {
      stop(); var b = body(), c = h("div", "gm-card"); c.appendChild(h("h2", "", title));
      (msg || []).forEach(function (m) { c.appendChild(h("p", "", m)); });
      if (H.miss && H.miss.length) {
        c.appendChild(h("p", "", "📌 Câu cần ôn lại:"));
        H.miss.slice(0, 5).forEach(function (mq) { var p = h("p", "", "• " + (mq.prompt.length > 70 ? mq.prompt.slice(0, 68) + "…" : mq.prompt) + " → " + LET[mq.answer_index] + ". " + mq.options[mq.answer_index]); p.style.fontSize = "13px"; p.style.textAlign = "left"; c.appendChild(p); });
      }
      var r = h("div", "row"), a = h("button", "gm-btn", "Chơi lại"), m2 = h("button", "gm-btn alt", "Menu");
      a.onclick = again; m2.onclick = menu; r.appendChild(a); r.appendChild(m2); c.appendChild(r); b.appendChild(c);
    }
    function begin(t) { stop(); H.miss = []; $("gh-title").textContent = t; }
    function miss(q) { if (q && H.miss.indexOf(q) < 0) H.miss.push(q); }
    function ans(q) { return "Đáp án đúng: " + LET[q.answer_index] + ". " + q.options[q.answer_index]; }

    /* ---- 🔨 Chuột chũi ---- */
    function gWhack() {
      begin("🔨 Chuột chũi");
      var lives = 3, score = 0, q, holes = [], tq, lock = false, b = body(), inf = h("div", "gh-info"), qd = h("div", "gh-q"), row = h("div", "gh-opts");
      b.appendChild(h("p", "gh-info", "Chuột chũi chui lên đúng hố đáp án đúng thì bấm nhanh! Bấm nhầm hố là mất tim.")); b.appendChild(inf); b.appendChild(qd); b.appendChild(row);
      function upd() { inf.textContent = hearts(lives) + "  •  Điểm: " + score; }
      function lose() { miss(q); lives--; upd(); if (lives <= 0) { over("💥 Hết mạng!", ["Điểm: " + score, ans(q)], gWhack); return true; } return false; }
      function newQ() {
        clearTimeout(tq); lock = false; q = nextQ(); qd.textContent = q.prompt; row.innerHTML = ""; holes = [];
        q.options.forEach(function (t, i) {
          if (!String(t).trim()) return;
          var hb = h("button", "hole"); hb.appendChild(h("span", "mole", "🐹")); hb.appendChild(h("span", "", LET[i] + ". " + t));
          hb.onclick = function () { whack(i); }; row.appendChild(hb); holes.push({ i: i, el: hb });
        });
        tq = T(function () { if (!lose()) newQ(); }, 15000);
      }
      function whack(i) {
        if (lock) return; var hl = holes.filter(function (x) { return x.i === i; })[0];
        if (!hl || !hl.el.classList.contains("up")) return;
        if (i === q.answer_index) { lock = true; score++; upd(); hl.el.classList.add("ok"); T(newQ, 600); }
        else { hl.el.classList.remove("up"); hl.el.classList.add("no"); lose(); }
      }
      I(function () {
        holes.forEach(function (x) { x.el.classList.remove("up"); x.el.classList.remove("no"); });
        if (!holes.length || lock) return;
        var k = holes[Math.floor(Math.random() * holes.length)]; k.el.classList.add("up");
        T(function () { k.el.classList.remove("up"); }, 750);
      }, 1000);
      H.onKey = whack; upd(); newQ();
    }

    /* ---- 🏃 Chạy vượt chướng ngại ---- */
    function gRun() {
      begin("🏃 Chạy vượt chướng ngại");
      var lives = 3, score = 0, dur = 14, el = 0, last = 0, q, busy = false, b = body(), inf = h("div", "gh-info"), scene = h("div", "rn-scene"), run = h("div", "rn-run"), man = h("span", "rn-man", "🏃"), ob = h("div", "rn-ob", "🌵"), qd = h("div", "gh-q"), ow = h("div"), w;
      run.appendChild(man); scene.appendChild(run); scene.appendChild(ob); b.appendChild(inf); b.appendChild(scene); b.appendChild(qd); b.appendChild(ow);
      function geo() { var W = scene.clientWidth; return { start: 20, ox: W - 90, end: W - 150 }; }
      function setRun(x) { run.style.transform = "translateX(" + x + "px)"; }
      function upd() { inf.textContent = hearts(lives) + "  •  Đã vượt: " + score + " chướng ngại"; }
      function newQ() {
        q = nextQ(); qd.textContent = q.prompt; ow.innerHTML = ""; w = opts(q, pick); ow.appendChild(w);
        run.style.transition = "none"; man.classList.remove("jump"); ob.textContent = "🌵"; ob.style.transform = "translateX(" + geo().ox + "px)"; setRun(geo().start);
        el = 0; busy = false; last = performance.now(); H.raf = requestAnimationFrame(loop);
      }
      function loop(now) {
        if (busy) return; H.raf = requestAnimationFrame(loop);
        el += Math.min(0.1, (now - last) / 1000); last = now;
        var t = el / dur, g = geo(); setRun(g.start + (g.end - g.start) * t);
        if (t >= 1) hit(-1);
      }
      function pick(i) {
        if (busy || !valid(q, i)) return;
        if (i !== q.answer_index) { hit(i); return; }
        busy = true; cancelAnimationFrame(H.raf); reveal(w, q, i); man.classList.add("jump");
        run.style.transition = "transform 0.9s ease-in-out"; setRun(geo().ox + 70);
        score++; dur = Math.max(7, dur - 0.4); upd(); T(newQ, 1100);
      }
      function hit(i) {
        busy = true; cancelAnimationFrame(H.raf); miss(q); reveal(w, q, i);
        run.style.transition = "transform 0.5s ease-in"; setRun(geo().end); lives--; upd();
        T(function () { ob.textContent = "💥"; }, 450);
        if (lives <= 0) T(function () { over("💥 Hết mạng!", ["Đã vượt: " + score + " chướng ngại", ans(q)], gRun); }, 1400); else T(newQ, 1500);
      }
      H.onKey = pick; upd(); newQ();
    }

    
/* ---- 🏎️ Đua xe ---- */
    function gRace() {
      begin("🏎️ Đua xe");
      var p = 0, r = 0, last = performance.now(), q, busy = false, b = body(), l1 = h("div", "race-lane"), l2 = h("div", "race-lane"), pc = h("span", "race-car", "🚗"), rc = h("span", "race-car", "🏎️"), qd = h("div", "gh-q"), ow = h("div"), w;
      l1.appendChild(pc); l1.appendChild(h("i", "", "Bạn")); l2.appendChild(rc); l2.appendChild(h("i", "", "Đối thủ"));
      b.appendChild(h("p", "gh-info", "Trả lời đúng để xe tiến lên, sai thì lùi và đối thủ vọt lên. Về đích trước là thắng!"));
      b.appendChild(l1); b.appendChild(l2); b.appendChild(qd); b.appendChild(ow);
      function render() { pc.style.left = Math.min(92, p * 0.92) + "%"; rc.style.left = Math.min(92, r * 0.92) + "%"; }
      function newQ() { q = nextQ(); qd.textContent = q.prompt; ow.innerHTML = ""; w = opts(q, pick); ow.appendChild(w); busy = false; }
      function pick(i) {
        if (busy || !valid(q, i)) return; busy = true; reveal(w, q, i);
        if (i === q.answer_index) p += 14; else { p = Math.max(0, p - 6); r += 4; miss(q); }
        render();
        if (p >= 100) { T(function () { over("🏆 Bạn về nhất!", ["Xe của bạn cán đích trước đối thủ."], gRace); }, 600); return; }
        T(newQ, 700);
      }
      function loop(now) {
        H.raf = requestAnimationFrame(loop); r += 1.3 * Math.min(0.1, (now - last) / 1000); last = now; render();
        if (r >= 100) over("😵 Đối thủ về đích trước", ["Câu cuối: " + (q ? ans(q) : "")], gRace);
      }
      H.onKey = pick; render(); newQ(); H.raf = requestAnimationFrame(loop);
    }

    /* ---- 🧩 Ghép cặp ---- */
    function gMatch() {
      begin("🧩 Ghép cặp");
      var qs = shuffle(deck().slice()).slice(0, 6), n = qs.length, matched = 0, pen = 0, t0 = performance.now(), sel = { l: null, r: null }, b = body(), inf = h("div", "gh-info"), cols = h("div", "mc-cols"), cl = h("div"), cr = h("div");
      var pairs = qs.map(function (q, i) { return { id: i, l: q.prompt.length > 80 ? q.prompt.slice(0, 78) + "…" : q.prompt, r: q.options[q.answer_index] }; });
      b.appendChild(h("p", "gh-info", "Bấm một câu hỏi bên trái rồi bấm đáp án đúng bên phải. Ghép sai bị cộng 5 giây.")); b.appendChild(inf); cols.appendChild(cl); cols.appendChild(cr); b.appendChild(cols);
      function secs() { return ((performance.now() - t0) / 1000 + pen); }
      I(function () { inf.textContent = "⏱ " + secs().toFixed(1) + "s  •  Đã ghép: " + matched + "/" + n; }, 100);
      function mk(side, list, col) {
        list.forEach(function (p) { var bt = h("button", "mc", p[side]); bt.onclick = function () { click(side, p, bt); }; col.appendChild(bt); });
      }
      function click(side, p, bt) {
        var cur = sel[side]; if (cur) cur.bt.classList.remove("sel");
        if (cur && cur.bt === bt) { sel[side] = null; return; }
        bt.classList.add("sel"); sel[side] = { p: p, bt: bt };
        if (sel.l && sel.r) {
          var a = sel.l, c = sel.r; sel = { l: null, r: null };
          if (a.p.id === c.p.id) {
            a.bt.classList.remove("sel"); c.bt.classList.remove("sel"); a.bt.classList.add("done"); c.bt.classList.add("done"); matched++;
            if (matched === n) over("🏆 Hoàn thành!", ["Thời gian: " + secs().toFixed(1) + " giây (đã gồm phạt " + pen + "s)"], gMatch);
          } else {
            pen += 5; miss(qs[a.p.id]); a.bt.classList.add("bad"); c.bt.classList.add("bad");
            T(function () { [a, c].forEach(function (x) { x.bt.classList.remove("bad"); x.bt.classList.remove("sel"); }); }, 450);
          }
        }
      }
      mk("l", shuffle(pairs.slice()), cl); mk("r", shuffle(pairs.slice()), cr);
    }

    /* ---- Menu và điều khiển chung ---- */
    function menu() {
      stop(); H.inMenu = true; $("gh-title").textContent = "🎮 Chọn trò chơi"; var b = body();
      if (deck().length < 2) { b.appendChild(h("p", "gh-q", "Cần nạp đề (ít nhất 2 câu) ở tab Nhập đề trước nhé 🌸")); return; }
      var g = h("div", "gh-grid");
      [["🚀", "Bảo vệ Trái Đất", "Bắn hạ phi thuyền mang đáp án đúng", function () { closeHub(); $("gm-fab").click(); }],
       ["🔨", "Chuột chũi", "Đập đúng chuột chui ở hố đáp án đúng", gWhack],
       ["🏃", "Chạy vượt chướng", "Trả lời đúng để nhảy qua chướng ngại", gRun],
       ["🏎️", "Đua xe", "Về đích trước đối thủ bằng câu đúng", gRace],
       ["🧩", "Ghép cặp", "Ghép câu hỏi với đáp án, chạy đua thời gian", gMatch]].forEach(function (x) {
        var c = h("button", "gh-game"); c.appendChild(h("span", "e", x[0])); c.appendChild(h("b", "", x[1])); c.appendChild(h("span", "", x[2])); c.onclick = x[3]; g.appendChild(c);
      });
      b.appendChild(g);
    }
    function openHub() { H.open = true; $("gh").classList.add("open"); menu(); }
    function closeHub() { H.open = false; stop(); $("gh").classList.remove("open"); }
    $("gh-fab").addEventListener("click", openHub);
    $("gh-exit").addEventListener("click", closeHub);
    $("gh-menu").addEventListener("click", menu);
    document.addEventListener("keydown", function (e) {
      if (!H.open) return;
      e.stopPropagation();
      if (e.key === "Escape") { if (H.inMenu) closeHub(); else menu(); return; }
      var map = { A: 0, B: 1, C: 2, D: 3, "1": 0, "2": 1, "3": 2, "4": 3 }, k = e.key.toUpperCase();
      if (k in map && H.onKey) H.onKey(map[k]);
    }, true);
  })();
