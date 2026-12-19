(function () {
    var KEY = "mochi_ambience_v1";
    var S = { scene: "off", density: 55, sound: "off", vol: 40, spotify: "" };
    try { var saved = JSON.parse(localStorage.getItem(KEY) || "{}"); for (var k in saved) S[k] = saved[k]; } catch (e) {}
    function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    function $(id) { return document.getElementById(id); }
    function isDark() { return document.documentElement.getAttribute("data-theme") === "dark"; }

    /* ---------- HIỆU ỨNG NỀN (canvas) ---------- */
    var cv = $("fx-canvas"), ctx = cv.getContext("2d"), frost = $("fx-frost");
    var W = 0, H = 0, parts = [], splashes = [], raf = null, lastT = 0;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function countFor(scene) {
      if (scene === "rain") return Math.round(S.density * 4);
      if (scene === "snow") return Math.round(S.density * 3);
      return Math.round(S.density * 0.6);
    }
    function spawn(scene, initial) {
      var x = Math.random() * (W + 200) - 100;
      var y = initial ? Math.random() * H : -20 - Math.random() * 60;
      if (scene === "rain") return { x: x, y: y, l: 10 + Math.random() * 16, v: 700 + Math.random() * 500 };
      if (scene === "snow") return { x: x, y: y, r: 1.4 + Math.random() * 3, v: 28 + Math.random() * 50, ph: Math.random() * 6.28, sw: 12 + Math.random() * 26, a: 0.55 + Math.random() * 0.4 };
      return { x: x, y: y, s: 5 + Math.random() * 5, v: 34 + Math.random() * 40, ph: Math.random() * 6.28, sw: 30 + Math.random() * 40, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 3, a: 0.7 + Math.random() * 0.3 };
    }
    function build() {
      parts = []; splashes = [];
      var n = countFor(S.scene);
      for (var i = 0; i < n; i++) parts.push(spawn(S.scene, true));
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
      ctx.clearRect(0, 0, W, H);
      var dark = isDark(), i, p;
      if (S.scene === "rain") {
        ctx.strokeStyle = dark ? "rgba(190,215,255,0.5)" : "rgba(80,120,185,0.45)";
        ctx.lineWidth = 1.1; ctx.beginPath();
        for (i = 0; i < parts.length; i++) {
          p = parts[i];
          p.y += p.v * dt; p.x += p.v * 0.18 * dt;
          ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.l * 0.18, p.y - p.l);
          if (p.y > H) {
            if (splashes.length < 90 && Math.random() < 0.3) splashes.push({ x: p.x, y: H - 3 - Math.random() * 8, r: 1, a: 0.5 });
            parts[i] = spawn("rain", false);
          }
        }
        ctx.stroke();
        for (i = splashes.length - 1; i >= 0; i--) {
          var s = splashes[i]; s.r += 32 * dt; s.a -= 1.6 * dt;
          if (s.a <= 0) { splashes.splice(i, 1); continue; }
          ctx.strokeStyle = (dark ? "rgba(190,215,255," : "rgba(80,120,185,") + s.a.toFixed(2) + ")";
          ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.35, 0, 0, 6.283); ctx.stroke();
        }
      } else if (S.scene === "snow") {
        for (i = 0; i < parts.length; i++) {
          p = parts[i]; p.y += p.v * dt; p.ph += dt;
          var sx = p.x + Math.sin(p.ph) * p.sw;
          ctx.fillStyle = (dark ? "rgba(255,255,255," : "rgba(140,185,235,") + p.a.toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(sx, p.y, p.r, 0, 6.283); ctx.fill();
          if (p.y > H + 10) parts[i] = spawn("snow", false);
        }
      } else if (S.scene === "sakura") {
        for (i = 0; i < parts.length; i++) {
          p = parts[i]; p.y += p.v * dt; p.ph += dt; p.rot += p.vr * dt;
          var px = p.x + Math.sin(p.ph) * p.sw;
          ctx.save(); ctx.translate(px, p.y); ctx.rotate(p.rot);
          ctx.fillStyle = "rgba(" + (dark ? "255,170,200," : "236,110,150,") + p.a.toFixed(2) + ")";
          ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, 6.283); ctx.fill();
          ctx.restore();
          if (p.y > H + 20) parts[i] = spawn("sakura", false);
        }
      }
    }
    function startLoop() { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }
    function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    function setScene(sc) {
      S.scene = sc; save();
      stopLoop(); ctx.clearRect(0, 0, W, H);
      if (sc === "off") { cv.style.display = "none"; frost.classList.remove("on"); }
      else { cv.style.display = "block"; resize(); build(); startLoop(); frost.classList.toggle("on", sc === "snow"); }
      syncUI();
    }
    window.addEventListener("resize", function () { if (S.scene !== "off") { resize(); build(); } });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stopLoop(); else if (S.scene !== "off") startLoop();
    });

    /* ---------- ÂM THANH NỀN (Web Audio, không cần file) ---------- */
    var AC = null, master, rainG, windG;
    function makeNoise(kind) {
      var len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0), last = 0, i, w;
      for (i = 0; i < len; i++) {
        w = Math.random() * 2 - 1;
        if (kind === "white") d[i] = w;
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      }
      var src = AC.createBufferSource(); src.buffer = buf; src.loop = true; src.start();
      return src;
    }
    function ensureAudio() {
      if (!AC) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return false;
        AC = new C();
        master = AC.createGain(); master.gain.value = 0; master.connect(AC.destination);
        // mưa: nhiễu trắng lọc dải cao
        var hp = AC.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
        var lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7500;
        rainG = AC.createGain(); rainG.gain.value = 0;
        makeNoise("white").connect(hp); hp.connect(lp); lp.connect(rainG); rainG.connect(master);
        // gió: nhiễu nâu lọc thấp, cường độ và tần số dao động chậm
        var wlp = AC.createBiquadFilter(); wlp.type = "lowpass"; wlp.frequency.value = 480;
        windG = AC.createGain(); windG.gain.value = 0;
        var mod = AC.createGain(); mod.gain.value = 0.25;
        var lfo = AC.createOscillator(); lfo.frequency.value = 0.11; lfo.connect(mod); mod.connect(windG.gain); lfo.start();
        var fmod = AC.createGain(); fmod.gain.value = 180;
        var lfo2 = AC.createOscillator(); lfo2.frequency.value = 0.07; lfo2.connect(fmod); fmod.connect(wlp.frequency); lfo2.start();
        makeNoise("brown").connect(wlp); wlp.connect(windG); windG.connect(master);
      }
      if (AC.state === "suspended") AC.resume();
      return true;
    }
    function applySound() {
      if (S.sound === "off") { if (AC) { master.gain.setTargetAtTime(0, AC.currentTime, 0.2); } return; }
      if (!ensureAudio()) return;
      var t = AC.currentTime;
      master.gain.setTargetAtTime(S.vol / 100, t, 0.2);
      var r = S.sound === "rain" ? 0.55 : S.sound === "both" ? 0.45 : 0;
      var w = S.sound === "wind" ? 0.55 : S.sound === "both" ? 0.4 : 0;
      rainG.gain.setTargetAtTime(r, t, 0.4);
      windG.gain.setTargetAtTime(w, t, 0.4);
    }

    /* ---------- SPOTIFY EMBED ---------- */
    function spotifyEmbed(url) {
      url = (url || "").trim();
      var i = url.indexOf("open.spotify.com/");
      if (i < 0) return "";
      var path = url.slice(i + 17).split("?")[0].split("#")[0].split("/").filter(function (x) { return x && x.indexOf("intl-") !== 0; });
      if (path.length < 2) return "";
      if (["playlist", "album", "track", "episode", "show", "artist"].indexOf(path[0]) < 0) return "";
      if (!/^[A-Za-z0-9]+$/.test(path[1])) return "";
      return "https://open.spotify.com/embed/" + path[0] + "/" + path[1] + "?utm_source=generator&theme=0";
    }
    function renderSpotify() {
      var box = $("amb-spotify-box"), src = spotifyEmbed(S.spotify);
      if (!src) { box.innerHTML = ""; return; }
      box.innerHTML = '<iframe src="' + src + '" width="100%" height="152" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" style="border-radius:12px;border:0"></iframe>';
    }
    function loadSpotify(url) {
      var msg = $("amb-msg");
      if (!spotifyEmbed(url)) { msg.textContent = "Link chưa đúng. Hãy copy link dạng open.spotify.com/playlist/..."; return; }
      S.spotify = url.trim(); save(); renderSpotify();
      msg.textContent = "Đã nạp. Bấm Play trong khung phát bên dưới (trình duyệt không cho tự phát).";
    }

    /* ---------- GIAO DIỆN BẢNG ĐIỀU KHIỂN ---------- */
    function syncUI() {
      Array.prototype.forEach.call(document.querySelectorAll("#amb-scenes .amb-chip"), function (b) { b.classList.toggle("active", b.getAttribute("data-scene") === S.scene); });
      Array.prototype.forEach.call(document.querySelectorAll("#amb-sounds .amb-chip"), function (b) { b.classList.toggle("active", b.getAttribute("data-sound") === S.sound); });
      $("amb-density").value = S.density; $("amb-vol").value = S.vol;
      if (S.spotify) $("amb-url").value = S.spotify;
    }
    $("amb-fab").addEventListener("click", function () { $("amb-panel").classList.toggle("open"); });
    $("amb-close").addEventListener("click", function () { $("amb-panel").classList.remove("open"); });
    $("amb-scenes").addEventListener("click", function (e) { var b = e.target.closest("[data-scene]"); if (b) setScene(b.getAttribute("data-scene")); });
    $("amb-sounds").addEventListener("click", function (e) { var b = e.target.closest("[data-sound]"); if (b) { S.sound = b.getAttribute("data-sound"); save(); applySound(); syncUI(); } });
    $("amb-density").addEventListener("input", function (e) { S.density = Number(e.target.value); save(); if (S.scene !== "off") build(); });
    $("amb-vol").addEventListener("input", function (e) { S.vol = Number(e.target.value); save(); applySound(); });
    $("amb-load").addEventListener("click", function () { loadSpotify($("amb-url").value); });
    $("amb-url").addEventListener("keydown", function (e) { if (e.key === "Enter") loadSpotify($("amb-url").value); });
    $("amb-clear").addEventListener("click", function () { S.spotify = ""; save(); $("amb-url").value = ""; renderSpotify(); $("amb-msg").textContent = "Đã gỡ nhạc."; });
    $("amb-presets").addEventListener("click", function (e) { var b = e.target.closest("[data-url]"); if (b) { $("amb-url").value = b.getAttribute("data-url"); loadSpotify(b.getAttribute("data-url")); } });

    // Trình duyệt chỉ cho phát âm thanh sau khi người dùng bấm: khôi phục âm thanh ở lần bấm đầu tiên
    document.addEventListener("pointerdown", function () { if (S.sound !== "off") applySound(); }, { once: true });

    syncUI(); renderSpotify();
    if (S.scene !== "off") setScene(S.scene);
  })();
