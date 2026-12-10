/* =====================================================================
   ミミと過ごす 優雅な毎日 ― はじめての10ステップ — レッスンの中身
   ・4つのステップ（写真をえらぶ／フォルダ／アロハ／クリアとシール）
   ・きろくは、この端末（localStorage）だけに保存します。
   ・外へ送る通信は、ありません。
   ===================================================================== */
(function () {
  "use strict";

  var KEY = "mimi-jp-study.v2";
  var BOOK_TOTAL = 10;

  var DEFAULT = {
    v: 2,
    step: 1,
    quiz: null,          // "a" になったら STEP 1 完了
    quizTries: 0,
    folder: "",
    folderOk: false,
    aloha: "",
    alohaDone: false,
    completedAt: null,   // ISO 文字列
    stickers: []         // [1] など
  };

  var state = load();
  var currentStep = 1;
  var lastFocus = null;
  var typeTimer = null;
  var savedTimer = null;

  /* ---------------------------------------------------------------
     保存と読みこみ
     --------------------------------------------------------------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return clone(DEFAULT);
      return normalize(JSON.parse(raw));
    } catch (e) {
      return clone(DEFAULT);
    }
  }

  function normalize(p) {
    var s = clone(DEFAULT);
    if (!p || typeof p !== "object") return s;
    if (p.quiz === "a" || p.quiz === "b" || p.quiz === "c" || p.quiz === "d") s.quiz = p.quiz === "a" ? "a" : null;
    if (typeof p.quizTries === "number" && p.quizTries >= 0) s.quizTries = Math.min(99, Math.floor(p.quizTries));
    if (typeof p.folder === "string") s.folder = p.folder.slice(0, 120);
    s.folderOk = p.folderOk === true;
    if (typeof p.aloha === "string") s.aloha = p.aloha.slice(0, 300);
    s.alohaDone = p.alohaDone === true;
    if (typeof p.completedAt === "string" && p.completedAt) s.completedAt = p.completedAt;
    if (Array.isArray(p.stickers)) {
      s.stickers = p.stickers.filter(function (n) {
        return typeof n === "number" && n >= 1 && n <= BOOK_TOTAL;
      }).filter(function (n, i, arr) { return arr.indexOf(n) === i; });
    }
    if (s.completedAt && s.stickers.indexOf(1) === -1) s.stickers.push(1);
    if (typeof p.step === "number" && p.step >= 1 && p.step <= 4) s.step = Math.floor(p.step);

    // 完了しているのに、前の段階が抜けていたら、そろえる
    // 段階の飛びは、canOpen() と showStep() で防ぐ
    return s;
  }

  function save(immediate) {
    clearTimeout(savedTimer);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      toast("この端末に保存できませんでした。ブラウザの設定をご確認ください。");
      return;
    }
    flashSaved();
    if (immediate) { /* noop */ }
  }

  function flashSaved() {
    var els = [document.getElementById("lessonSave"), document.getElementById("saveState")];
    els.forEach(function (el) {
      if (!el) return;
      el.textContent = "保存しました";
      el.style.color = "";
    });
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () {
      els.forEach(function (el) { if (el) el.textContent = ""; });
    }, 1800);
  }

  function today8() {
    var d = new Date();
    return String(d.getFullYear()) +
      String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0");
  }

  /* ---------------------------------------------------------------
     段階の状態
     --------------------------------------------------------------- */
  function stepDone(n) {
    if (n === 1) return state.quiz === "a";
    if (n === 2) return state.folderOk;
    if (n === 3) return state.alohaDone;
    if (n === 4) return !!state.completedAt;
    return false;
  }

  function doneCount() {
    var n = 0;
    for (var i = 1; i <= 4; i++) if (stepDone(i)) n++;
    return n;
  }

  function allowedStep() {
    if (!state.quiz) return 2;
    if (!state.folderOk) return 3;
    if (!state.alohaDone) return 4;
    return 4;
  }

  function canOpen(n) {
    if (n <= 1) return true;
    if (n === 2) return state.quiz === "a";
    if (n === 3) return state.quiz === "a" && state.folderOk;
    if (n === 4) return state.quiz === "a" && state.folderOk && state.alohaDone;
    return false;
  }

  /* ---------------------------------------------------------------
     画面の共通部分
     --------------------------------------------------------------- */
  function updateHeader() {
    var age = state.completedAt ? 1 : 0;
    var v = document.getElementById("ageVal");
    if (v) v.textContent = age + "歳";
    var n = state.stickers.length;
    var count = document.getElementById("bookCount");
    if (count) count.textContent = n + "/" + BOOK_TOTAL;
    var bookBtn = document.getElementById("bookOpen");
    if (bookBtn) bookBtn.setAttribute("aria-label", "シール帳をひらく。シール " + n + "枚、" + BOOK_TOTAL + "枚のうち");
    var fill = document.getElementById("barFill");
    if (fill) fill.style.width = (doneCount() / 4 * 100) + "%";
    var chip = document.getElementById("ageChip");
    if (chip) chip.setAttribute("aria-label", n ? "いま " + age + "歳、シール " + n + "枚" : "いま " + age + "歳");
  }

  function updateStartLabel() {
    var el = document.getElementById("startLabel");
    if (!el) return;
    if (state.completedAt) el.textContent = "第1話を、もう一度見る";
    else if (state.quiz === "a" && state.folderOk && state.alohaDone) el.textContent = "STEP 4 で、クリアを祝う";
    else if (state.quiz === "a" || state.folderOk) el.textContent = "つづきから、はじめる（STEP " + nextStep() + "）";
    else el.textContent = "第1話のレッスンを、はじめる";
    var s = document.getElementById("startBtn");
    if (s) s.setAttribute("href", "#lesson/" + nextStep());
  }

  function nextStep() {
    if (!state.quiz) return 1;
    if (!state.folderOk) return 2;
    if (!state.alohaDone) return 3;
    return 4;
  }

  /* ---------------------------------------------------------------
     10話の一覧
     --------------------------------------------------------------- */
  function renderEpisodes() {
    var host = document.getElementById("epList");
    if (!host || !window.MIMI_EPISODES) return;
    var noscript = host.querySelector("noscript");
    host.innerHTML = "";
    if (noscript) host.appendChild(noscript);

    var lockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    var checkSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

    window.MIMI_EPISODES.forEach(function (ep) {
      var li = document.createElement("li");
      var isOne = ep.no === 1;
      var done = isOne && !!state.completedAt;
      li.className = "ep " + (isOne ? (done ? "done" : "open") : "locked");

      var status;
      var inner;

      if (isOne) {
        var a = document.createElement("a");
        a.className = "ep-link";
        a.href = "#lesson/" + nextStep();
        status = document.createElement("span");
        status.className = "status";
        status.innerHTML = (done ? checkSvg : "") + (done ? "クリア" : "公開中");
        inner = a;
      } else {
        var div = document.createElement("div");
        div.className = "ep-link";
        status = document.createElement("span");
        status.className = "status";
        status.innerHTML = lockSvg + "これから";
        inner = div;
      }

      var no = document.createElement("span");
      no.className = "no";
      no.innerHTML = "第<b>" + ep.no + "</b>話";

      var t = document.createElement("span");
      t.className = "t";
      t.textContent = ep.title;
      var small = document.createElement("small");
      small.textContent = "ミミ " + ep.age + "歳 · 目安 " + ep.time;
      t.appendChild(small);

      inner.appendChild(no);
      inner.appendChild(t);
      inner.appendChild(status);
      li.appendChild(inner);
      if (isOne) {
        li.addEventListener("click", function (e) {
          if (e.target.closest("a")) return;
          location.hash = "lesson/" + nextStep();
        });
      } else {
        li.addEventListener("click", function () {
          toast("第" + ep.no + "話は、公開まで、もう少し。毎週1話ずつ、お届けします。");
        });
      }
      host.appendChild(li);
    });
  }

  /* ---------------------------------------------------------------
     レール（4ステップ）
     --------------------------------------------------------------- */
  function renderRail() {
    var items = document.querySelectorAll(".rail-item");
    Array.prototype.forEach.call(items, function (item) {
      var n = Number(item.getAttribute("data-step"));
      item.classList.toggle("done", stepDone(n));
      item.classList.toggle("now", n === currentStep);
      item.classList.toggle("locked", !canOpen(n));
      var rn = item.querySelector(".rn");
      if (rn) rn.innerHTML = stepDone(n) ? "<span>" + n + "</span>" : String(n);
      item.setAttribute("aria-current", n === currentStep ? "step" : "false");
      item.setAttribute("tabindex", canOpen(n) ? "0" : "-1");
      item.setAttribute("role", "button");
      item.setAttribute("aria-label", "STEP " + n + (stepDone(n) ? "、できました" : canOpen(n) ? "" : "、まだ開いていません"));
    });
    var now = document.getElementById("railNow");
    if (now) now.textContent = "STEP " + currentStep + " / 4" + (stepDone(currentStep) ? " · できました" : "");
  }

  /* ---------------------------------------------------------------
     ステップの表示
     --------------------------------------------------------------- */
  function showStep(n, opts) {
    opts = opts || {};
    if (!canOpen(n)) {
      n = nextStep();
      if (!canOpen(n)) n = 1;
    }
    currentStep = n;
    state.step = n;
    save();

    var panels = document.querySelectorAll(".panel[data-panel]");
    Array.prototype.forEach.call(panels, function (p) {
      p.hidden = Number(p.getAttribute("data-panel")) !== n;
    });

    renderRail();
    updateStep4();

    if (n === 4) {
      var done = stepDone(1) && stepDone(2) && stepDone(3);
      if (done && !state.completedAt) finishEpisode();
      else if (done) renderCompletedStatic();
    }

    if (!opts.silent) {
      var target = document.querySelector('.panel[data-panel="' + n + '"]');
      if (target) {
        var rail = document.querySelector(".rail");
        var offset = (rail ? rail.offsetHeight : 60) + 74;
        var y = target.getBoundingClientRect().top + window.pageYOffset - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      }
    }
  }

  /* ---------------------------------------------------------------
     STEP 1：クイズ
     --------------------------------------------------------------- */
  var QUIZ_TEXT = {
    a: {
      ok: true,
      html: "<b>せいかい！</b>①の写真です。正面から撮られていて、目が開いていて、口は閉じている。ピントも、はっきりしています。四つの条件が、そろいました。" +
        '<span class="checks"><span>正面</span><span>目が開いている</span><span>口が閉じている</span><span>はっきり</span></span>'
    },
    b: {
      ok: false,
      html: "<b>おしい。</b>②は、ピントが<u>ぼやけています</u>。スタンプにすると、輪郭がにじんで、目も口も読めません。"
    },
    c: {
      ok: false,
      html: "<b>おしい。</b>③は、<u>目が閉じています</u>。眠っている顔は、やさしいけれど、スタンプの言葉が決まりません。"
    },
    d: {
      ok: false,
      html: "<b>おしい。</b>④は、<u>正面ではありません</u>。顔が半分隠れていて、目も見えません。"
    }
  };

  function renderQuiz() {
    var cards = document.querySelectorAll(".qcard");
    var fb = document.getElementById("quizFeedback");
    var next = document.querySelector('.panel[data-panel="1"] .next');
    var wrongs = [];

    Array.prototype.forEach.call(cards, function (card) {
      var pick = card.getAttribute("data-pick");
      card.classList.remove("correct", "wrong", "dim");
      card.setAttribute("aria-pressed", "false");
      if (state.quiz === pick) {
        card.classList.add("correct");
        card.setAttribute("aria-pressed", "true");
      } else if (state.quiz === "a" && pick !== "a") {
        card.classList.add("dim");
      }
    });

    if (state.quiz === "a") {
      if (fb) { fb.className = "feedback ok"; fb.innerHTML = QUIZ_TEXT.a.html; }
      if (next) next.disabled = false;
    } else {
      if (fb) { fb.className = "feedback"; fb.innerHTML = ""; }
      if (next) next.disabled = true;
    }
  }

  function pickQuiz(pick, card) {
    if (state.quiz === "a") return;
    if (pick === "a") {
      state.quiz = "a";
      state.quizTries += 1;
      save(true);
      var fb = document.getElementById("quizFeedback");
      if (fb) { fb.className = "feedback ok"; fb.innerHTML = QUIZ_TEXT.a.html; }
      card.classList.add("correct");
      card.setAttribute("aria-pressed", "true");
      Array.prototype.forEach.call(document.querySelectorAll(".qcard"), function (c) {
        if (c !== card) c.classList.add("dim");
      });
      var next = document.querySelector('.panel[data-panel="1"] .next');
      if (next) next.disabled = false;
      toast("いい一枚を、えらびました。");
      updateHeader();
      updateStartLabel();
    } else {
      state.quizTries += 1;
      save();
      card.classList.add("wrong");
      var box = document.getElementById("quizFeedback");
      if (box) {
        box.className = "feedback no";
        box.innerHTML = QUIZ_TEXT[pick].html + "<br><span class=\"hintline\">もう一度、四つの条件を見ながら、えらんでみてください。</span>";
      }
      setTimeout(function () { card.classList.remove("wrong"); }, 900);
    }
  }

  /* ---------------------------------------------------------------
     STEP 2：フォルダ名
     --------------------------------------------------------------- */
  function validateFolder(v) {
    var s = (v || "").trim();
    if (!s) return { ok: false, msg: "まず、日付から。「きょうの日付」を押すと、入ります。" };
    if (!/^\d{8}/.test(s)) return { ok: false, msg: "さいしょは、8けたの日付です。例：20261210_MiMi_Stickers" };
    if (!/_?MiMi/.test(s)) return { ok: false, msg: "日付のあとに、「_MiMi」をつづけます。だれの写真か、名前で分かるように。" };
    if (!/Stickers/.test(s)) return { ok: false, msg: "さいごは「_Stickers」。何のための写真か、名前で分かるように。" };
    return { ok: true, msg: "いいですね。日付から始まると、あとで並べたときに、新しい順になります。フォルダ名、できました。" };
  }

  function renderFolder() {
    var input = document.getElementById("folderInput");
    if (input) input.value = state.folder || "";
    var fb = document.getElementById("folderFeedback");
    var next = document.querySelector('.panel[data-panel="2"] .next');
    if (state.folderOk) {
      if (fb) { fb.className = "feedback ok"; fb.innerHTML = "<b>できました。</b>日付から始まるフォルダ名です。この名前を、端末のフォルダに使ってください。"; }
      if (next) next.disabled = false;
    } else {
      if (fb) { fb.className = "feedback"; fb.innerHTML = ""; }
      if (next) next.disabled = true;
    }
    var demo = document.getElementById("demoDate");
    if (demo) demo.textContent = today8();
  }

  function checkFolder() {
    var input = document.getElementById("folderInput");
    var v = input ? input.value : "";
    var r = validateFolder(v);
    var fb = document.getElementById("folderFeedback");
    var next = document.querySelector('.panel[data-panel="2"] .next');
    state.folder = v.trim().slice(0, 120);
    if (r.ok) {
      state.folderOk = true;
      if (fb) { fb.className = "feedback ok"; fb.innerHTML = "<b>できました。</b>日付から始まるフォルダ名です。この名前を、端末のフォルダに使ってください。"; }
      if (next) next.disabled = false;
      toast("フォルダ名、できました。");
    } else {
      // いったん「できた」になっていても、名前を書きかえて合わなくなったら戻す
      state.folderOk = false;
      if (fb) { fb.className = "feedback no"; fb.innerHTML = r.msg; }
      if (next) next.disabled = true;
    }
    save(true);
    updateHeader();
    updateStartLabel();
    renderRail();
  }

  /* ---------------------------------------------------------------
     STEP 3：アロハ
     --------------------------------------------------------------- */
  function alohaReply(text) {
    var head = text.length > 46 ? text.slice(0, 46) + "…" : text;
    return "「" + head + "」——ちゃんと、届きました。<br>" +
      "はじめまして、アロハです。うまく言おうとしなくて、だいじょうぶ。言葉は、あとから直せます。直せないのは、言わなかったことだけ。<br>" +
      "写真が一枚あれば、きょうはもう、十分です。つぎの第2話では、16枚の表情を、ひとつずつ。いっしょに進みましょうね。";
  }

  function renderAloha() {
    var input = document.getElementById("alohaInput");
    var count = document.getElementById("charCount");
    var send = document.getElementById("sendAloha");
    var chat = document.getElementById("alohaChat");
    var bubble = document.getElementById("alohaBubble");
    var next = document.querySelector('.panel[data-panel="3"] .next');

    if (input) input.value = state.aloha || "";
    if (count) count.textContent = String((state.aloha || "").length);
    if (send) send.disabled = !(state.aloha || "").trim();

    if (state.alohaDone) {
      if (chat) chat.hidden = false;
      if (bubble) { bubble.classList.remove("typing"); bubble.innerHTML = alohaReply(state.aloha || ""); }
      if (next) next.disabled = false;
    } else {
      if (chat) chat.hidden = true;
      if (next) next.disabled = true;
    }
  }

  function sendAloha() {
    var input = document.getElementById("alohaInput");
    if (!input) return;
    var text = input.value.trim();
    if (!text) {
      input.focus();
      toast("ひとことを、書いてから送ってください。");
      return;
    }
    state.aloha = text.slice(0, 300);
    state.alohaDone = true;
    save(true);

    var chat = document.getElementById("alohaChat");
    var bubble = document.getElementById("alohaBubble");
    var send = document.getElementById("sendAloha");
    if (chat) chat.hidden = false;
    if (bubble) {
      bubble.innerHTML = "";
      bubble.classList.add("typing");
    }
    if (send) send.disabled = true;

    clearTimeout(typeTimer);
    typeTimer = setTimeout(function () {
      if (!bubble) return;
      bubble.classList.remove("typing");
      bubble.innerHTML = alohaReply(state.aloha);
      var next = document.querySelector('.panel[data-panel="3"] .next');
      if (next) next.disabled = false;
      updateHeader();
      updateStartLabel();
      renderRail();
      toast("アロハが、うなずきました。");
    }, 1100);
  }

  /* ---------------------------------------------------------------
     STEP 4：クリア・成長・シール
     --------------------------------------------------------------- */
  function updateStep4() {
    var locked = document.getElementById("step4Locked");
    var done = document.getElementById("step4Done");
    var all = stepDone(1) && stepDone(2) && stepDone(3);
    var list = document.getElementById("lockList");

    if (list) {
      list.innerHTML = "";
      [1, 2, 3].forEach(function (n) {
        var li = document.createElement("li");
        var label = n === 1 ? "写真を、えらぶ" : n === 2 ? "フォルダ名を、つくる" : "アロハに、ひとことを送る";
        var ok = stepDone(n);
        li.className = ok ? "done" : "";
        li.innerHTML = '<span class="' + (ok ? "done" : "") + '">' + (ok ? "✓" : "○") + "</span>" +
          "<span>" + label + "</span>" +
          '<span class="st">' + (ok ? "できました" : "まだ") + "</span>";
        list.appendChild(li);
      });
    }

    if (locked) locked.hidden = all;
    if (done) done.hidden = !all;
  }

  function finishEpisode() {
    state.completedAt = new Date().toISOString();
    if (state.stickers.indexOf(1) === -1) state.stickers.push(1);
    save(true);
    updateHeader();
    renderRail();
    updateStep4();
    updateStickerBook(true);
    updateStartLabel();
    renderEpisodes();

    // ミミの成長：0歳 → 1歳
    var chip = document.getElementById("ageChip");
    if (chip) {
      chip.classList.add("grow");
      var v = document.getElementById("ageVal");
      if (v) {
        v.textContent = "0歳";
        setTimeout(function () { v.textContent = "1歳"; }, 700);
      }
      setTimeout(function () { chip.classList.remove("grow"); }, 2200);
    }

    // シールが、はられる
    var img = document.querySelector(".reward-img");
    if (img) {
      img.classList.remove("pop");
      void img.offsetWidth;
      img.classList.add("pop");
    }
    var btn = document.getElementById("bookOpen");
    if (btn) {
      btn.classList.remove("has-new");
      void btn.offsetWidth;
      btn.classList.add("has-new");
    }
    confetti(document.querySelector('.panel[data-panel="4"]'));
    toast("第1話、クリア！ ミミが1歳になりました。");
  }

  function renderCompletedStatic() {
    updateStep4();
    var v = document.getElementById("ageVal");
    if (v) v.textContent = "1歳";
  }

  function confetti(host) {
    if (!host) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var box = document.createElement("div");
    box.className = "confetti";
    box.setAttribute("aria-hidden", "true");
    var colors = ["#EFA3B8", "#F6C9D5", "#E9C07A", "#BFDCCB", "#F2D6C4"];
    for (var i = 0; i < 18; i++) {
      var s = document.createElement("i");
      s.style.left = (Math.random() * 100) + "%";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.7) + "s";
      s.style.animationDuration = (2 + Math.random() * 1.4) + "s";
      s.style.width = s.style.height = (5 + Math.random() * 7) + "px";
      box.appendChild(s);
    }
    host.appendChild(box);
    setTimeout(function () { box.remove(); }, 4200);
  }

  /* ---------------------------------------------------------------
     シール帳
     --------------------------------------------------------------- */
  function updateStickerBook(isNew) {
    var grid = document.getElementById("bookGrid");
    if (!grid) return;
    grid.innerHTML = "";
    for (var n = 1; n <= BOOK_TOTAL; n++) {
      var earned = state.stickers.indexOf(n) !== -1;
      var slot = document.createElement("div");
      slot.className = "slot " + (earned ? "earned" : "locked");
      if (isNew && n === 1 && earned) slot.classList.add("new");
      var img = document.createElement("img");
      img.src = earned ? "img/reward-" + String(n).padStart(2, "0") + ".png" : "img/s" + String(n).padStart(2, "0") + ".png";
      img.alt = earned ? "第" + n + "話のシール" : "第" + n + "話のシール。まだ、もらっていません。";
      img.width = 370; img.height = 320;
      img.addEventListener("error", function () { /* 画像がなくても、枠は残す */ });
      slot.appendChild(img);
      var no = document.createElement("span");
      no.className = "no";
      no.textContent = "No." + String(n).padStart(2, "0");
      slot.appendChild(no);
      grid.appendChild(slot);
    }
    var note = document.getElementById("bookNote");
    if (note) {
      note.textContent = state.stickers.length
        ? "シール " + state.stickers.length + " / " + BOOK_TOTAL + " 枚。シールは、この端末に保存されます。"
        : "レッスンを終えると、シールが一枚増えます。シールは、この端末に保存されます。";
    }
    updateHeader();
  }

  function openBook() {
    var modal = document.getElementById("bookModal");
    if (!modal) return;
    lastFocus = document.activeElement;
    updateStickerBook(false);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    var close = document.getElementById("bookClose");
    if (close) close.focus();
    var btn = document.getElementById("bookOpen");
    if (btn) btn.classList.remove("has-new");
  }

  function closeBook() {
    var modal = document.getElementById("bookModal");
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------------------------------------------------------------
     ルーティング（ホーム／レッスン）
     -------------------------------------------------_______________ */
  function parseHash() {
    var h = location.hash.replace(/^#/, "");
    var m = h.match(/^lesson(?:\/([1-4]))?$/);
    if (m) return { view: "lesson", step: m[1] ? Number(m[1]) : null };
    return { view: "home" };
  }

  var lastView = null;

  function applyRoute() {
    var r = parseHash();
    var home = document.getElementById("homeView");
    var lesson = document.getElementById("lessonView");
    if (r.view === "lesson") {
      if (home) home.hidden = true;
      if (lesson) lesson.hidden = false;
      var target = r.step && canOpen(r.step) ? r.step : nextStep();
      if (r.step && !canOpen(r.step)) {
        target = nextStep();
        try { history.replaceState(null, "", "#lesson/" + target); } catch (e) {}
      }
      showStep(target);
    } else {
      if (lesson) lesson.hidden = true;
      if (home) home.hidden = false;
      if (lastView === "lesson") window.scrollTo({ top: 0, behavior: "auto" });
      updateStartLabel();
      renderEpisodes();
    }
    lastView = r.view;
  }

  function goLesson(n) {
    var h = "#lesson/" + n;
    if (location.hash === h) showStep(n);
    else location.hash = h.replace(/^#/, "");
  }

  /* ---------------------------------------------------------------
     書き出し／読みこむ
     --------------------------------------------------------------- */
  function isoDay() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function doExport() {
    var payload = {
      app: "mimi-jp-study",
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "mimi-jp-study_" + isoDay() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast("書き出しました。ファイルは、あなたの手もとに残ります。");
  }

  function doImport(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var raw = parsed && parsed.data ? parsed.data : parsed;
        if (!raw || typeof raw !== "object") throw new Error("shape");

        // 2026-12-09 までの「学習ノート」（チェックとメモ）から、メモだけを引きつぐ
        var migrated = false;
        if (raw.memos && typeof raw.memos === "object" && !raw.quiz && !raw.folderOk) {
          var old = raw;
          raw = clone(DEFAULT);
          if (typeof old.memos.folder === "string") raw.folder = old.memos.folder.slice(0, 120);
          if (typeof old.memos.aloha === "string") raw.aloha = old.memos.aloha.slice(0, 300);
          migrated = true;
        }

        state = normalize(raw);
        save(true);
        renderEpisodes();
        updateHeader();
        updateStartLabel();
        renderQuiz();
        renderFolder();
        renderAloha();
        updateStep4();
        updateStickerBook(false);
        if (location.hash.indexOf("#lesson") === 0) showStep(canOpen(state.step) ? state.step : nextStep(), { silent: true });
        toast(migrated
          ? "前のノートのメモを、STEP 2 と 3 に移しました。レッスンは STEP 1 から。"
          : "読みこみました。続きから、どうぞ。");
      } catch (e) {
        toast("このファイルは読みこめませんでした。このレッスンの「書き出した」ファイルをえらんでください。");
      } finally {
        ev.target.value = "";
      }
    };
    reader.onerror = function () { toast("ファイルを読めませんでした。"); ev.target.value = ""; };
    reader.readAsText(file, "utf-8");
  }

  /* ---------------------------------------------------------------
     リセット（二度押し）
     --------------------------------------------------------------- */
  var resetArmed = false, resetTimer = null;

  function resetAll() {
    var btn = document.getElementById("resetBtn");
    if (!resetArmed) {
      resetArmed = true;
      if (btn) btn.textContent = "もう一度押すと、ぜんぶ消えます";
      resetTimer = setTimeout(function () {
        resetArmed = false;
        if (btn) btn.textContent = "きろくを、はじめから";
      }, 4200);
      return;
    }
    clearTimeout(resetTimer);
    resetArmed = false;
    if (btn) btn.textContent = "きろくを、はじめから";
    state = clone(DEFAULT);
    try { localStorage.removeItem(KEY); } catch (e) {}
    currentStep = 1;
    closeBook();
    renderEpisodes();
    updateHeader();
    updateStartLabel();
    renderQuiz();
    renderFolder();
    renderAloha();
    updateStep4();
    updateStickerBook(false);
    var bubble = document.getElementById("alohaBubble");
    if (bubble) bubble.innerHTML = "";
    var chat = document.getElementById("alohaChat");
    if (chat) chat.hidden = true;
    if (location.hash.indexOf("#lesson") === 0) {
      location.hash = "lesson/1";
      showStep(1, { silent: true });
    }
    toast("きろくを、はじめから、まっさらにしました。");
  }

  /* ---------------------------------------------------------------
     知らせ
     --------------------------------------------------------------- */
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 3200);
  }

  /* ---------------------------------------------------------------
     結線
     --------------------------------------------------------------- */
  function wire() {
    // クイズ
    Array.prototype.forEach.call(document.querySelectorAll(".qcard"), function (card) {
      card.addEventListener("click", function () { pickQuiz(card.getAttribute("data-pick"), card); });
    });

    // フォルダ
    var folderInput = document.getElementById("folderInput");
    if (folderInput) {
      folderInput.addEventListener("input", function () {
        state.folder = folderInput.value.slice(0, 120);
        if (state.folderOk) {
          var r = validateFolder(folderInput.value);
          if (!r.ok) {
            state.folderOk = false;
            var fb = document.getElementById("folderFeedback");
            if (fb) { fb.className = "feedback"; fb.innerHTML = ""; }
            var next = document.querySelector('.panel[data-panel="2"] .next');
            if (next) next.disabled = true;
            renderRail();
          }
        }
        save();
      });
      folderInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); checkFolder(); }
      });
    }
    var checkBtn = document.getElementById("checkFolder");
    if (checkBtn) checkBtn.addEventListener("click", checkFolder);

    Array.prototype.forEach.call(document.querySelectorAll("#folderChips .chip"), function (chip) {
      chip.addEventListener("click", function () {
        var input = document.getElementById("folderInput");
        if (!input) return;
        var part = chip.getAttribute("data-part");
        var m = input.value.trim().match(/^(\d{8})/);
        var date = m ? m[1] : today8();
        if (part === "date") input.value = date;
        else if (part === "MiMi") input.value = date + "_MiMi";
        else input.value = date + "_MiMi_Stickers";
        input.focus();
        try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
        input.dispatchEvent(new Event("input"));
      });
    });

    // アロハ
    var alohaInput = document.getElementById("alohaInput");
    if (alohaInput) {
      alohaInput.addEventListener("input", function () {
        state.aloha = alohaInput.value.slice(0, 300);
        var c = document.getElementById("charCount");
        if (c) c.textContent = String(alohaInput.value.length);
        var send = document.getElementById("sendAloha");
        if (send) send.disabled = !alohaInput.value.trim();
        save();
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll("#examples .ex"), function (ex) {
      ex.addEventListener("click", function () {
        var input = document.getElementById("alohaInput");
        if (!input) return;
        input.value = ex.getAttribute("data-text");
        input.dispatchEvent(new Event("input"));
        input.focus();
      });
    });
    var sendBtn = document.getElementById("sendAloha");
    if (sendBtn) sendBtn.addEventListener("click", sendAloha);

    // ステップ移動
    Array.prototype.forEach.call(document.querySelectorAll("[data-next]"), function (b) {
      b.addEventListener("click", function () {
        var n = Number(b.getAttribute("data-next"));
        if (n === 4) {
          var all = stepDone(1) && stepDone(2) && stepDone(3);
          if (!all) return;
        }
        goLesson(n);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-prev]"), function (b) {
      b.addEventListener("click", function () {
        goLesson(Number(b.getAttribute("data-prev")));
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".rail-item"), function (item) {
      var n = Number(item.getAttribute("data-step"));
      function go() {
        if (!canOpen(n)) {
          toast("STEP " + nextStep() + " を、さきに。");
          return;
        }
        goLesson(n);
      }
      item.addEventListener("click", go);
      item.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); }
      });
    });

    var review = document.getElementById("reviewSteps");
    if (review) review.addEventListener("click", function () { goLesson(1); });

    // シール帳
    ["bookOpen", "bookOpen2", "openBook3"].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.addEventListener("click", openBook);
    });
    var close = document.getElementById("bookClose");
    if (close) close.addEventListener("click", closeBook);
    var modal = document.getElementById("bookModal");
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target && e.target.getAttribute("data-close")) closeBook();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal && !modal.hidden) closeBook();
    });

    // 書き出し・読みこみ・リセット
    var ex = document.getElementById("exportBtn");
    if (ex) ex.addEventListener("click", doExport);
    var im = document.getElementById("importBtn");
    var file = document.getElementById("importFile");
    if (im && file) {
      im.addEventListener("click", function () { file.click(); });
      file.addEventListener("change", doImport);
    }
    var reset = document.getElementById("resetBtn");
    if (reset) reset.addEventListener("click", resetAll);

    window.addEventListener("hashchange", applyRoute);

    // ほかのタブで保存が変わったとき
    window.addEventListener("storage", function (e) {
      if (e.key !== KEY) return;
      state = load();
      renderEpisodes(); updateHeader(); updateStartLabel();
      renderQuiz(); renderFolder(); renderAloha(); updateStep4(); updateStickerBook(false);
    });
  }

  /* ---------------------------------------------------------------
     オフライン用
     --------------------------------------------------------------- */
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  /* ---------------------------------------------------------------
     起動
     --------------------------------------------------------------- */
  function init() {
    wire();
    renderEpisodes();
    updateHeader();
    updateStartLabel();
    renderQuiz();
    renderFolder();
    renderAloha();
    updateStep4();
    updateStickerBook(false);
    applyRoute();
    registerSW();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
