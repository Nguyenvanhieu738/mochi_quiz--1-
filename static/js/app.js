const LETTERS = ["A", "B", "C", "D"];
    const state = {
      tab: "upload",
      title: "Sổ Tay Bé Mochi",
      questions: [],
      mode: "single",
      sub: false,
      idx: 0,
      filter: "all",
      ans: {},
      qnotes: {},
      flags: {},
      mochiExp: {},
      autoExplain: localStorage.getItem("mochi_auto_explain") !== "0",
      soundOn: localStorage.getItem("mochi_sound") !== "0",
      streak: 0,
      seconds: 0,
      timerHandle: null,
      hist: [],
    };

    const esc = (s) =>
      String(s || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");

    /* ===== THEME (SÁNG SỔ TAY / TỐI DỊU MẮT) ===== */
    function applyTheme(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem("mochi_theme", theme);
      const btn = document.getElementById("theme-btn");
      if (btn) btn.textContent = theme === "dark" ? "☀️ Sáng" : "🌙 Tối";
    }
    function toggleTheme() {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "dark" ? "light" : "dark");
    }

    /* ===== FONT SIZE & SOUND ===== */
    let examFontSize = Number(localStorage.getItem("mochi_font_size") || 18);
    document.documentElement.style.setProperty("--exam-size", examFontSize + "px");
    function changeFontSize(delta) {
      examFontSize = Math.max(14, Math.min(28, examFontSize + delta));
      document.documentElement.style.setProperty("--exam-size", examFontSize + "px");
      localStorage.setItem("mochi_font_size", String(examFontSize));
      toast(`Cỡ chữ: ${examFontSize}px`);
    }

    function syncSoundBtn() {
      const b = document.getElementById("sound-btn");
      if (b) b.textContent = state.soundOn ? "🔊" : "🔇";
    }
    function toggleSound() {
      state.soundOn = !state.soundOn;
      localStorage.setItem("mochi_sound", state.soundOn ? "1" : "0");
      syncSoundBtn();
      toast(state.soundOn ? "Đã bật âm thanh" : "Đã tắt âm thanh");
    }

    function playTone(isCorrect) {
      if (!state.soundOn) return;
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        if (isCorrect) {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.setValueAtTime(659.25, now + 0.08);
          osc.frequency.setValueAtTime(783.99, now + 0.16);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
          osc.start(now);
          osc.stop(now + 0.34);
        } else {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(185, now);
          osc.frequency.exponentialRampToValueAtTime(88, now + 0.22);
          gain.gain.setValueAtTime(0.09, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.start(now);
          osc.stop(now + 0.27);
        }
      } catch {}
    }

    function syncAutoExplainBtn() {
      const b = document.getElementById("auto-exp-btn");
      if (!b) return;
      b.textContent = state.autoExplain ? "🍡 Mochi giải thích: BẬT" : "🍡 Mochi giải thích: TẮT";
      b.classList.toggle("active-ok", state.autoExplain);
    }
    function toggleAutoExplain() {
      state.autoExplain = !state.autoExplain;
      localStorage.setItem("mochi_auto_explain", state.autoExplain ? "1" : "0");
      syncAutoExplainBtn();
      toast(state.autoExplain ? "Bé Mochi sẽ tự giải thích sau mỗi câu!" : "Đã tắt tự giải thích (bấm nút trên từng câu khi cần).");
    }

    function toast(m) {
      const t = document.getElementById("toast");
      t.textContent = m;
      t.classList.add("show");
      clearTimeout(t._t);
      t._t = setTimeout(() => t.classList.remove("show"), 2600);
    }

    /* ===== EXPORT DROPDOWN ===== */
    function toggleExportMenu(ev) {
      ev.stopPropagation();
      document.getElementById("export-menu").classList.toggle("open");
    }
    function closeExportMenu() {
      document.getElementById("export-menu")?.classList.remove("open");
    }
    document.addEventListener("click", closeExportMenu);

    /* ===== LOCAL STORAGE (NOTES, FLAGS & RECENT DECKS) ===== */
    function deckStoreKey(title) {
      return "mochi_study_notes_v4_" + encodeURIComponent(title || "default");
    }
    function saveDeckMeta() {
      try {
        localStorage.setItem(deckStoreKey(state.title), JSON.stringify({ qnotes: state.qnotes, flags: state.flags }));
      } catch {}
    }
    function loadDeckMeta(title) {
      try {
        const raw = JSON.parse(localStorage.getItem(deckStoreKey(title)) || "{}");
        state.qnotes = raw.qnotes || {};
        state.flags = raw.flags || {};
      } catch {
        state.qnotes = {};
        state.flags = {};
      }
    }
    function loadRecentDecks() {
      try { return JSON.parse(localStorage.getItem("mochi_recent_v4") || "[]"); }
      catch { return []; }
    }
    function saveRecentDeck(title, questions) {
      try {
        let list = loadRecentDecks().filter((d) => d.title !== title);
        list.unshift({
          title,
          count: questions.length,
          savedAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
          questions: questions.slice(0, 400),
        });
        localStorage.setItem("mochi_recent_v4", JSON.stringify(list.slice(0, 6)));
      } catch {}
    }
    function renderRecentDecks() {
      const box = document.getElementById("recent-decks");
      if (!box) return;
      const list = loadRecentDecks();
      if (!list.length) {
        box.innerHTML = `<span style="color:var(--muted);font-size:13.5px">Chưa có bộ đề nào được lưu gần đây.</span>`;
        return;
      }
      box.innerHTML = list
        .map((d, i) => `<button class="btn small soft" onclick="openRecent(${i})">📒 ${esc(d.title)} (${d.count} câu • ${d.savedAt})</button>`)
        .join("");
    }
    function openRecent(i) {
      const list = loadRecentDecks();
      if (list[i]) loadDeck(list[i], false);
    }

    /* ===== TIMER ===== */
    function formatTime(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, "0");
      const s = String(sec % 60).padStart(2, "0");
      return `${m}:${s}`;
    }
    function startTimer() {
      clearInterval(state.timerHandle);
      state.seconds = 0;
      const el = document.getElementById("st-time");
      if (el) el.textContent = "00:00";
      state.timerHandle = setInterval(() => {
        if (state.tab === "quiz" && state.questions.length && !state.sub) {
          state.seconds += 1;
          const t = document.getElementById("st-time");
          if (t) t.textContent = formatTime(state.seconds);
        }
      }, 1000);
    }

    /* ===== BÉ MOCHI SVG & TƯƠNG TÁC THỜI GIAN THỰC ===== */
    const MOCHI_BODY = `
      <path d="M16 26 C14 14 23 11 27 16 C30 13 34 13 37 16 C41 11 50 14 48 26
               C54 31 54 47 45 52 C42 54 41 56 38 56 C35 56 35 53 32 53
               C29 53 29 56 26 56 C23 56 22 54 19 52 C10 47 10 31 16 26 Z"
            fill="#FFFFFF" stroke="#2b222c" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="19.5" cy="37.5" rx="3.8" ry="2.1" fill="#ffb6c8"/>
      <ellipse cx="44.5" cy="37.5" rx="3.8" ry="2.1" fill="#ffb6c8"/>`;
    const MOCHI_FACES = {
      idle: MOCHI_BODY + `<circle cx="25" cy="32" r="2.7" fill="#2b222c"/><circle cx="39" cy="32" r="2.7" fill="#2b222c"/><path d="M28 38 Q32 42 36 38" fill="none" stroke="#2b222c" stroke-width="2.2" stroke-linecap="round"/>`,
      happy: MOCHI_BODY + `<path d="M21 32 Q25 26 29 32 M35 32 Q39 26 43 32" fill="none" stroke="#2b222c" stroke-width="2.4" stroke-linecap="round"/><path d="M26 38 Q32 46 38 38" fill="none" stroke="#2b222c" stroke-width="2.4" stroke-linecap="round"/><text x="42" y="21" font-size="16">👍</text>`,
      wrong: MOCHI_BODY + `<path d="M20 28 L29 33 M44 28 L35 33" stroke="#2b222c" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="32" cy="41" rx="4.2" ry="3.2" fill="#2b222c"/><text x="42" y="21" font-size="16">🥊</text>`,
      think: MOCHI_BODY + `<path d="M21 33 H29 M35 33 H43" stroke="#2b222c" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="40" r="2.2" fill="#2b222c"/><text x="43" y="20" font-size="13">💡</text>`,
    };

    let idleTimer = null;
    let bubbleTimer = null;

    function mochiSay(mood, text, ms = 6500) {
      const face = MOCHI_FACES[mood] || MOCHI_FACES.idle;
      const svg1 = document.getElementById("mochi-svg");
      const svg2 = document.getElementById("desk-mochi-svg");
      const brandSvg = document.getElementById("brand-mochi-svg");
      if (svg1) svg1.innerHTML = face;
      if (svg2) svg2.innerHTML = face;
      if (brandSvg && mood === "idle") brandSvg.innerHTML = face;

      if (text) {
        const deskSpeech = document.getElementById("desk-mochi-speech");
        if (deskSpeech) deskSpeech.textContent = text;
      }

      if (mood === "happy" || mood === "wrong") {
        ["mochi-btn", "desk-mochi-avatar"].forEach((id) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.classList.remove("bounce");
          void el.offsetWidth;
          el.classList.add("bounce");
        });
      }

      // Bong bóng góc phải chỉ bật khi đang ở tab Nhập đề hoặc màn hình nhỏ (tránh lặp 2 bong bóng trên desktop)
      const b = document.getElementById("mochi-bubble");
      const chatOpen = document.getElementById("mochi-chat")?.classList.contains("open");
      const showFloatingBubble = state.tab !== "quiz" || window.innerWidth <= 980;
      clearTimeout(bubbleTimer);
      if (b && text && !chatOpen && showFloatingBubble) {
        updateFlip();
        b.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><span>${esc(text)}</span><button class="btn small" style="padding:1px 6px" onclick="document.getElementById('mochi-bubble').style.display='none'">×</button></div>`;
        b.style.display = "block";
        if (ms > 0) bubbleTimer = setTimeout(() => { b.style.display = "none"; }, ms);
      }
    }

    function armIdleHint() {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        const q = state.questions[state.idx];
        if (!q || state.ans[q.id] !== undefined || state.tab !== "quiz") return;
        mochiSay("think", "Suy nghĩ lâu quá hả? Thử loại trừ 2 đáp án rõ ràng sai trước hoặc bấm vào Mochi để xin gợi ý nhé 💡", 9000);
      }, 15000);
    }

    function updateFlip() {
      const w = document.getElementById("mochi-wrap");
      if (!w) return;
      const r = w.getBoundingClientRect();
      w.classList.toggle("flip-left", r.left < 340);
      w.classList.toggle("flip-down", r.top < 320);
    }

    function enableDrag() {
      const w = document.getElementById("mochi-wrap");
      const b = document.getElementById("mochi-btn");
      let drag = false, moved = false, sx = 0, sy = 0;
      b.addEventListener("pointerdown", (e) => { drag = true; moved = false; sx = e.clientX; sy = e.clientY; b.setPointerCapture(e.pointerId); });
      b.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.hypot(dx, dy) > 6) moved = true;
        if (!moved) return;
        const r = w.getBoundingClientRect();
        w.style.left = Math.max(10, Math.min(window.innerWidth - 78, r.left + dx)) + "px";
        w.style.top = Math.max(10, Math.min(window.innerHeight - 78, r.top + dy)) + "px";
        w.style.right = "auto"; w.style.bottom = "auto";
        sx = e.clientX; sy = e.clientY;
        updateFlip();
      });
      b.addEventListener("pointerup", () => { drag = false; if (!moved) toggleChat(); });
    }

    /* ===== MOCHI AUTO-EXPLAIN ===== */
    function buildMochiExpInner(qId) {
      const rec = state.mochiExp[qId];
      if (!rec) {
        return `
          <div class="mochi-exp-head">
            <span>🍡 Bé Mochi giải thích</span>
            <button class="btn small no-print" onclick="requestMochiExplain('${qId}', true)">✨ Nhờ Mochi giải thích</button>
          </div>
          <div class="mochi-exp-body" style="opacity:0.75">Bấm nút bên trên để Bé Mochi (Ollama) giải thích ngắn gọn câu này.</div>`;
      }
      if (rec.status === "loading") {
        return `
          <div class="mochi-exp-head"><span>🍡 Bé Mochi đang suy nghĩ...</span></div>
          <div class="mochi-exp-body mochi-loading">Đang tóm tắt ý chính và mẹo nhớ nhanh cho bạn...</div>`;
      }
      if (rec.status === "error") {
        return `
          <div class="mochi-exp-head">
            <span>🍡 Bé Mochi chưa giải thích được</span>
            <button class="btn small no-print" onclick="requestMochiExplain('${qId}', true)">🔄 Thử lại</button>
          </div>
          <div class="mochi-exp-body mochi-err">${esc(rec.text)}</div>`;
      }
      return `
        <div class="mochi-exp-head">
          <span>🍡 Bé Mochi giải thích</span>
          <button class="btn small no-print" onclick="requestMochiExplain('${qId}', true)">🔄 Giải thích lại</button>
        </div>
        <div class="mochi-exp-body">${esc(rec.text)}</div>`;
    }

    function updateMochiExpDom(qId) {
      const box = document.getElementById(`mochi-exp-${qId}`);
      if (box) box.innerHTML = buildMochiExpInner(qId);
    }

    async function requestMochiExplain(qId, force = false) {
      const q = state.questions.find((x) => x.id === qId);
      if (!q) return;
      const ex = state.mochiExp[qId];
      if (!force && ex && (ex.status === "loading" || ex.status === "done")) return;

      state.mochiExp[qId] = { status: "loading", text: "" };
      updateMochiExpDom(qId);

      try {
        const res = await fetch("/api/mochi-explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: q.prompt,
            options: q.options,
            answer_index: q.answer_index,
            chosen_index: state.ans[qId] ?? null,
            explanation: q.explanation || "",
          }),
        });
        const data = await res.json();
        state.mochiExp[qId] = !res.ok || !data.ok
          ? { status: "error", text: data.error || "Không kết nối được Ollama." }
          : { status: "done", text: data.explanation };
      } catch (err) {
        state.mochiExp[qId] = { status: "error", text: "Lỗi kết nối server cục bộ: " + err.message };
      }
      updateMochiExpDom(qId);
    }

    /* ===== FX & RIPPLE ===== */
    function fx(emoji, label, good, x, y) {
      const d = document.createElement("div");
      d.className = `fx ${good ? "good" : "bad"}`;
      d.innerHTML = `<div class="fx-e">${emoji}</div><div class="fx-t">${label}</div>`;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 900);
      if (!good) {
        document.body.classList.remove("shake-screen");
        void document.body.offsetWidth;
        document.body.classList.add("shake-screen");
      }
      (good ? ["👍", "🌸", "✨", "⭐"] : ["🥊", "💥", "💢", "📒"]).forEach((em, i) => {
        const p = document.createElement("span");
        p.className = "pt";
        p.textContent = em;
        p.style.left = x + "px";
        p.style.top = y + "px";
        p.style.setProperty("--dx", (i - 1.5) * 32 + "px");
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 880);
      });
    }

    function spawnRipple(el, clientX, clientY) {
      if (!el || !clientX) return;
      const r = document.createElement("span");
      r.className = "ripple";
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      r.style.width = r.style.height = size + "px";
      r.style.left = clientX - rect.left - size / 2 + "px";
      r.style.top = clientY - rect.top - size / 2 + "px";
      el.appendChild(r);
      setTimeout(() => r.remove(), 560);
    }

    /* ===== TAB, MODE & QUIZ LOGIC ===== */
    function setTab(tab) {
      state.tab = tab;
      document.getElementById("panel-up").classList.toggle("hidden", tab !== "upload");
      document.getElementById("panel-qz").classList.toggle("hidden", tab !== "quiz");
      document.getElementById("tab-up").classList.toggle("active", tab === "upload");
      document.getElementById("tab-qz").classList.toggle("active", tab === "quiz");
      if (tab === "quiz") render();
      else renderRecentDecks();
    }

    function setMode(m) {
      state.mode = m;
      if (m === "batch") state.sub = false;
      document.getElementById("mode-single-btn").classList.toggle("active", m === "single");
      document.getElementById("mode-batch-btn").classList.toggle("active", m === "batch");
      render();
    }

    function setFilter(f) {
      state.filter = f;
      ["all", "todo", "wrong", "flag"].forEach((k) => {
        document.getElementById(`flt-${k}`)?.classList.toggle("active", k === f);
      });
      renderSidebarMap();
    }

    function jumpToQuestion() {
      const inp = document.getElementById("jump-in");
      const val = parseInt(inp.value, 10);
      if (!val || val < 1 || val > state.questions.length) {
        return toast(`Nhập số từ 1 đến ${state.questions.length}`);
      }
      state.idx = val - 1;
      state.mode = "single";
      document.getElementById("mode-single-btn").classList.add("active");
      document.getElementById("mode-batch-btn").classList.remove("active");
      inp.value = "";
      render();
    }

    function toggleFlag(qId) {
      state.flags[qId] = !state.flags[qId];
      saveDeckMeta();
      render();
    }

    function saveQNote(qId, v) {
      state.qnotes[qId] = v;
      saveDeckMeta();
      renderSidebarMap();
    }

    function choose(qId, i, ev) {
      const q = state.questions.find((x) => x.id === qId);
      if (!q) return;
      const cx = ev ? ev.clientX : window.innerWidth / 2;
      const cy = ev ? ev.clientY : window.innerHeight / 2;
      state.ans[qId] = i;

      if (state.mode === "single" || state.sub) {
        clearTimeout(idleTimer);
        if (i === q.answer_index) {
          state.streak++;
          playTone(true);
          fx("👍", state.streak >= 3 ? `BẠN LÀM TỐT LẮM! STREAK ${state.streak} 🔥` : "BẠN LÀM TỐT LẮM!", true, cx, cy);
          mochiSay("happy", `Bạn làm tốt lắm! 👍 Chuỗi đúng ${state.streak} câu liên tiếp rồi nè 🔥`, 6500);
        } else {
          state.streak = 0;
          playTone(false);
          fx("🥊💥", `XEM KỸ LẠI! ĐÚNG: ${LETTERS[q.answer_index]}`, false, cx, cy);
          mochiSay("wrong", `Nhớ xem kỹ lại nhé! 🥊 Đáp án đúng là ${LETTERS[q.answer_index]}. Đọc Mochi giải thích bên dưới nha!`, 8500);
        }
      }

      render();
      spawnRipple(document.getElementById(`opt-${qId}-${i}`), cx, cy);

      if (state.mode === "single" && state.autoExplain) {
        requestMochiExplain(qId, false);
      }
    }

    function submitBatch() {
      state.sub = true;
      let ok = 0;
      state.questions.forEach((q) => { if (state.ans[q.id] === q.answer_index) ok++; });
      const total = state.questions.length;
      const score = total ? ((ok / total) * 10).toFixed(2) : "0.00";
      if (ok >= total * 0.7) {
        playTone(true);
        fx("👍", `${score} ĐIỂM (${ok}/${total})`, true, window.innerWidth / 2, window.innerHeight / 3);
        mochiSay("happy", `Bạn làm tốt lắm! Đạt ${ok}/${total} câu (${score} điểm) 🌸👍`, 8000);
      } else {
        playTone(false);
        fx("🥊💥", `${score} ĐIỂM (${ok}/${total})`, false, window.innerWidth / 2, window.innerHeight / 3);
        mochiSay("wrong", `Được ${ok}/${total} câu (${score} điểm). Nhớ xem kỹ lại các câu sai nhé 🥊`, 9000);
      }
      render();
    }

    function qCard(q) {
      const chosen = state.ans[q.id];
      const reveal = (state.mode === "single" && chosen !== undefined) || state.sub;
      const flagged = !!state.flags[q.id];

      const opts = q.options
        .map((o, i) => {
          let cls = "opt";
          if (reveal) {
            if (i === q.answer_index) cls += " correct";
            else if (i === chosen) cls += " wrong";
          } else if (i === chosen) {
            cls += " selected";
          }
          return `<div id="opt-${q.id}-${i}" class="${cls}" onclick="choose('${q.id}',${i},event)">
            <span class="badge">${LETTERS[i]}</span>
            <span class="exam" style="flex:1">${esc(o)}</span>
          </div>`;
        })
        .join("");

      const exp = reveal
        ? `<div class="exp-box">
             <strong>✓ Đáp án đúng: ${LETTERS[q.answer_index]}</strong>
             ${q.explanation ? `<div class="exam" style="margin-top:4px;font-size:calc(var(--exam-size) - 1px)">${esc(q.explanation)}</div>` : ""}
           </div>`
        : "";

      const mochiExp = reveal
        ? `<div id="mochi-exp-${q.id}" class="mochi-exp-box">${buildMochiExpInner(q.id)}</div>`
        : "";

      const qnote = reveal
        ? `<div class="sticky-note-wrap">
             <div class="sticky-note-label">
               <span>📝 Take Note sổ tay — Câu ${q.number}</span>
               <span style="opacity:0.75;font-weight:600">Tự động lưu</span>
             </div>
             <textarea class="bottom-note" rows="2" placeholder="Ghi lại từ khóa, bẫy đề hoặc mẹo nhớ riêng của bạn..." oninput="saveQNote('${q.id}',this.value)">${esc(state.qnotes[q.id] || "")}</textarea>
           </div>`
        : "";

      return `
        <div class="card notebook-card">
          <div class="q-meta-row">
            <span class="q-pill-tag">Câu ${q.number} / ${state.questions.length}</span>
            <button class="btn small ${flagged ? "active-pill" : "soft"} no-print" onclick="toggleFlag('${q.id}')">
              ${flagged ? "🚩 Đã gắn cờ" : "🏳️ Gắn cờ"}
            </button>
          </div>
          <div class="exam q-prompt">${esc(q.prompt)}</div>
          ${opts}
          ${exp}
          ${mochiExp}
          ${qnote}
        </div>`;
    }

    function updateStats() {
      const total = state.questions.length;
      const answered = Object.keys(state.ans).length;
      let ok = 0, bad = 0;
      state.questions.forEach((q) => {
        const a = state.ans[q.id];
        if (a !== undefined && (state.mode === "single" || state.sub)) {
          if (a === q.answer_index) ok++;
          else bad++;
        }
      });
      const pct = total ? Math.round((answered / total) * 100) : 0;
      document.getElementById("prog-text").textContent = `Tiến độ: ${answered} / ${total} câu`;
      document.getElementById("prog-pct").textContent = `${pct}%`;
      document.getElementById("prog-fill").style.width = `${pct}%`;
      document.getElementById("st-ok").textContent = ok;
      document.getElementById("st-bad").textContent = bad;
      document.getElementById("st-streak").textContent = `🔥 ${state.streak}`;
    }

    function renderSidebarMap() {
      const box = document.getElementById("q-map");
      if (!box) return;
      const items = state.questions
        .map((q, idx) => ({ q, idx }))
        .filter(({ q }) => {
          const a = state.ans[q.id];
          if (state.filter === "todo") return a === undefined;
          if (state.filter === "wrong") return a !== undefined && (state.mode === "single" || state.sub) && a !== q.answer_index;
          if (state.filter === "flag") return !!state.flags[q.id];
          return true;
        });

      if (!items.length) {
        box.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);font-size:13px;padding:12px 0">Không có câu nào trong mục này 🌸</div>`;
        return;
      }

      box.innerHTML = items
        .map(({ q, idx }) => {
          const a = state.ans[q.id];
          let st = "";
          if (a !== undefined) {
            if (state.mode === "single" || state.sub) st = a === q.answer_index ? "right" : "wrong";
            else st = "done";
          }
          const cls = [
            "q-cell",
            state.mode === "single" && idx === state.idx ? "current" : "",
            st,
            state.flags[q.id] ? "flagged" : "",
            (state.qnotes[q.id] || "").trim() ? "noted" : "",
          ].join(" ");
          return `<button class="${cls}" onclick="goToIdx(${idx})">${q.number}</button>`;
        })
        .join("");
    }

    function goToIdx(idx) {
      state.idx = idx;
      if (state.mode !== "single") setMode("single");
      else render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function render() {
      const area = document.getElementById("quiz-area");
      if (!state.questions.length) {
        area.innerHTML = `<div class="card notebook-card">Chưa có bộ câu hỏi nào. Hãy sang tab <strong>📂 Nhập đề</strong> để tải file hoặc dùng đề mẫu nhé 🌸</div>`;
        updateStats();
        renderSidebarMap();
        return;
      }

      updateStats();
      renderSidebarMap();

      if (state.mode === "single") {
        const q = state.questions[state.idx];
        area.innerHTML =
          qCard(q) +
          `<div class="nav-footer no-print">
             <button class="btn" onclick="goToIdx(Math.max(0, state.idx - 1))" ${state.idx === 0 ? "disabled" : ""}>← Câu trước</button>
             <span style="font-weight:800;color:var(--muted)">Câu ${state.idx + 1} / ${state.questions.length}</span>
             <button class="btn primary" onclick="goToIdx(Math.min(state.questions.length - 1, state.idx + 1))" ${state.idx >= state.questions.length - 1 ? "disabled" : ""}>Câu tiếp →</button>
           </div>
           <div class="shortcut-hint no-print">⌨️ Phím A–D (hoặc 1–4) để chọn đáp án • ← → chuyển câu • F gắn cờ</div>`;
        if (state.ans[q.id] === undefined) armIdleHint();
      } else {
        area.innerHTML =
          state.questions.map(qCard).join("") +
          `<div class="no-print" style="text-align:center;margin-top:16px">
             <button class="btn primary" style="padding:10px 24px;font-size:15px" onclick="submitBatch()">✨ Nộp bài &amp; Chấm điểm</button>
           </div>`;
      }
    }

    function shuffleQ() {
      for (let i = state.questions.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.questions[i], state.questions[j]] = [state.questions[j], state.questions[i]];
      }
      state.questions.forEach((q, i) => (q.number = i + 1));
      state.idx = 0;
      render();
      toast("Đã trộn ngẫu nhiên thứ tự câu hỏi 🔀");
    }

    function shuffleOpts() {
      state.questions.forEach((q) => {
        const pairs = q.options.map((text, idx) => ({ text, isAns: idx === q.answer_index }));
        for (let i = pairs.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
        }
        q.options = pairs.map((p) => p.text);
        q.answer_index = pairs.findIndex((p) => p.isAns);
      });
      state.ans = {};
      state.sub = false;
      render();
      toast("Đã đảo thứ tự đáp án A–D 🎲");
    }

    function retryWrong() {
      const w = state.questions.filter((q) => state.ans[q.id] !== undefined && state.ans[q.id] !== q.answer_index);
      if (!w.length) return toast("Chưa có câu nào sai để ôn lại 🌸");
      state.questions = w.map((q, i) => ({ ...q, number: i + 1 }));
      state.ans = {};
      state.sub = false;
      state.idx = 0;
      state.streak = 0;
      render();
      mochiSay("idle", `Đã lọc ra ${w.length} câu sai. Lần này quyết tâm làm đúng hết nha 💪`, 6000);
    }

    function resetQuiz() {
      state.ans = {};
      state.sub = false;
      state.idx = 0;
      state.streak = 0;
      startTimer();
      render();
      toast("Đã làm mới lượt làm bài ↺");
    }

    function loadDeck(d, shouldSave = true) {
      state.title = d.title || "Sổ Tay Trắc Nghiệm";
      state.questions = (d.questions || []).map((q, idx) => ({
        ...q,
        id: q.id || `q-${idx + 1}`,
        number: idx + 1,
      }));
      state.ans = {};
      state.mochiExp = {};
      state.sub = false;
      state.idx = 0;
      state.streak = 0;
      loadDeckMeta(state.title);
      // Nếu file .json nạp vào có sẵn note/flag thì giữ lại
      state.questions.forEach((q) => {
        if (q.question_note && !state.qnotes[q.id]) state.qnotes[q.id] = q.question_note;
        if (q.flagged) state.flags[q.id] = true;
      });
      document.getElementById("title-lbl").textContent = `${state.title} (${state.questions.length} câu)`;
      if (state.questions.length) {
        if (shouldSave) saveRecentDeck(state.title, state.questions);
        startTimer();
        setTab("quiz");
        toast(`Đã nạp ${state.questions.length} câu hỏi 🌸`);
        mochiSay("happy", `Nạp xong ${state.questions.length} câu rồi! Cùng nhau cày đề thôi nào 👍`, 5500);
      } else {
        toast(d.warning || "Chưa tách được câu hỏi.");
      }
    }

    async function loadSample() {
      loadDeck(await (await fetch("/api/sample")).json());
    }
    async function parsePaste() {
      const text = document.getElementById("paste-in").value.trim();
      if (!text) return toast("Hãy dán nội dung đề trước nhé!");
      const res = await fetch("/api/parse-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      loadDeck(await res.json());
    }

    /* ===== EXPORT (PDF / DOCX / TXT / JSON) ===== */
    function exportPDF() {
      if (!state.questions.length) return toast("Chưa có đề để xuất PDF!");
      const prevMode = state.mode;
      const prevSub = state.sub;
      state.mode = "batch";
      state.sub = true;
      setTab("quiz");
      setTimeout(() => {
        window.print();
        state.mode = prevMode;
        state.sub = prevSub;
        render();
      }, 220);
    }

    function buildExportQuestions() {
      return state.questions.map((q) => {
        const mExp = state.mochiExp[q.id]?.status === "done" ? state.mochiExp[q.id].text : "";
        const combinedExp = [q.explanation, mExp].filter(Boolean).join(" | ");
        return {
          ...q,
          flagged: !!state.flags[q.id],
          explanation: combinedExp,
          question_note: state.qnotes[q.id] || "",
          option_notes: {},
        };
      });
    }

    async function exportFile(fmt) {
      if (!state.questions.length) return toast("Chưa có đề để xuất!");
      const payload = { deck: { title: state.title, questions: buildExportQuestions() }, scope: "all" };
      const r = await fetch(`/api/export/${fmt}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const b = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = `so_tay_mochi.${fmt}`;
      a.click();
      toast(`Đã tải file .${fmt} thành công!`);
    }

    function exportLocalJson() {
      if (!state.questions.length) return toast("Chưa có đề để lưu!");
      const payload = { title: state.title, questions: buildExportQuestions() };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "so_tay_mochi.json";
      a.click();
      toast("Đã lưu gói .json kèm Take Note!");
    }

    /* ===== CHAT WITH MOCHI ===== */
    function clearChat() {
      state.hist = [];
      document.getElementById("log").innerHTML = `<div class="msg b">Chào bạn! Mình là Bé Mochi 🍡 Cần giải thích câu nào hay xin mẹo nhớ nhanh cứ nhắn mình nha!</div>`;
    }

    function toggleChat(force) {
      document.getElementById("mochi-bubble").style.display = "none";
      updateFlip();
      const el = document.getElementById("mochi-chat");
      if (typeof force === "boolean") el.classList.toggle("open", force);
      else el.classList.toggle("open");
      if (el.classList.contains("open")) setTimeout(() => document.getElementById("chat-in")?.focus(), 40);
    }

    async function sendChat(customMsg) {
      const inp = document.getElementById("chat-in");
      const msg = (customMsg || inp.value).trim();
      if (!msg) return;
      if (!customMsg) inp.value = "";
      const log = document.getElementById("log");
      log.innerHTML += `<div class="msg u">${esc(msg)}</div>`;
      const pending = document.createElement("div");
      pending.className = "msg b";
      pending.textContent = "Bé Mochi đang nghĩ...";
      log.appendChild(pending);
      log.scrollTop = log.scrollHeight;

      const q = state.questions[state.idx];
      const ctx = q
        ? `Câu ${q.number}: ${q.prompt}\nA. ${q.options[0]}\nB. ${q.options[1]}\nC. ${q.options[2]}\nD. ${q.options[3]}\nĐáp án: ${LETTERS[q.answer_index]}`
        : "";

      try {
        const r = await fetch("/api/mochi-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: msg, history: state.hist, question_context: ctx }),
        });
        const d = await r.json();
        const reply = d.ok ? d.reply : `Lỗi: ${d.error}`;
        pending.textContent = reply;
        state.hist.push({ role: "user", text: msg }, { role: "model", text: reply });
      } catch (err) {
        pending.textContent = "Lỗi kết nối server cục bộ: " + err.message;
      }
      log.scrollTop = log.scrollHeight;
    }

    /* ===== FILE DRAG & DROP + SHORTCUTS ===== */
    const fi = document.getElementById("file-in");
    const dp = document.getElementById("drop");
    dp.onclick = () => fi.click();
    dp.addEventListener("dragover", (e) => { e.preventDefault(); dp.classList.add("dragover"); });
    dp.addEventListener("dragleave", () => dp.classList.remove("dragover"));
    dp.addEventListener("drop", async (e) => {
      e.preventDefault();
      dp.classList.remove("dragover");
      const f = e.dataTransfer.files[0];
      if (f) uploadQuizFile(f);
    });
    fi.onchange = (e) => {
      const f = e.target.files[0];
      if (f) uploadQuizFile(f);
      e.target.value = "";
    };

    async function uploadQuizFile(f) {
      const fd = new FormData();
      fd.append("file", f);
      const res = await fetch("/api/parse-file", { method: "POST", body: fd });
      loadDeck(await res.json());
    }

    document.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (state.tab !== "quiz" || !state.questions.length || state.mode !== "single") return;
      const k = e.key.toUpperCase();
      const map = { A: 0, B: 1, C: 2, D: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
      if (k in map) choose(state.questions[state.idx].id, map[k], null);
      if (e.key === "ArrowRight") goToIdx(Math.min(state.questions.length - 1, state.idx + 1));
      if (e.key === "ArrowLeft") goToIdx(Math.max(0, state.idx - 1));
      if (k === "F") toggleFlag(state.questions[state.idx].id);
    });

    /* ===== INIT ===== */
    applyTheme(localStorage.getItem("mochi_theme") || "light");
    syncSoundBtn();
    syncAutoExplainBtn();
    clearChat();
    renderRecentDecks();
    mochiSay("idle", "Chào bạn! Mình là Bé Mochi 🌸 Nạp đề vào sổ tay rồi cùng ôn thi thật vui nhé!", 6000);
    enableDrag();
