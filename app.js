/* =====================================================================
   ミミといっしょに、ひとりでできる！ — script
   端末内の保存（localStorage）・書き出し／読みこむ・10話の一覧の描画。
   外へ送る通信は、ありません。オフライン用のファイルを取ってくるだけです。
   ===================================================================== */
(function () {
  "use strict";

  var KEY = "mimi-jp-study.v1";

  var DEFAULT = {
    v: 1,
    checks: { photo: false, folder: false, aloha: false },
    memos: { photo: "", folder: "", aloha: "" },
    completedAt: null
  };

  var state = load();

  /* ---------------- 保存 ---------------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return clone(DEFAULT);
      var p = JSON.parse(raw);
      return normalize(p);
    } catch (e) {
      return clone(DEFAULT);
    }
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function normalize(p) {
    var s = clone(DEFAULT);
    if (!p || typeof p !== "object") return s;
    if (p.checks && typeof p.checks === "object") {
      ["photo", "folder", "aloha"].forEach(function (k) {
        s.checks[k] = p.checks[k] === true;
      });
    }
    if (p.memos && typeof p.memos === "object") {
      ["photo", "folder", "aloha"].forEach(function (k) {
        if (typeof p.memos[k] === "string") s.memos[k] = p.memos[k].slice(0, 2000);
      });
    }
    if (typeof p.completedAt === "string") s.completedAt = p.completedAt;
    return s;
  }

  var saveTimer = null;
  function save(immediate) {
    clearTimeout(saveTimer);
    var write = function () {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
        flashSaved();
      } catch (e) {
        setSaveState("この端末に保存できませんでした（ブラウザの設定をご確認ください）", true);
      }
    };
    if (immediate) write();
    else saveTimer = setTimeout(write, 260);
  }

  var savedTimer = null;
  function flashSaved() {
    setSaveState("保存しました", false);
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () { setSaveState("", false); }, 2200);
  }
  function setSaveState(text, isError) {
    var el = document.getElementById("saveState");
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? "#9A3A33" : "";
  }

  function todayJa() {
    try {
      return new Date().toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric" });
    } catch (e) {
      return "";
    }
  }
  function isoDay() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  /* ---------------- 画面の更新 ---------------- */
  var TASKS = [
    { key: "photo", check: "check-photo", memo: "memo-photo", label: "写真を一枚えらびました" },
    { key: "folder", check: "check-folder", memo: "memo-folder", label: "写真を新しいフォルダに移しました" },
    { key: "aloha", check: "check-aloha", memo: "memo-aloha", label: "アロハに言う最初の一文を書きました" }
  ];

  function doneCount() {
    return TASKS.filter(function (t) { return state.checks[t.key]; }).length;
  }

  function updateUI() {
    var n = doneCount();

    TASKS.forEach(function (t) {
      var wrap = document.querySelector('.task[data-task="' + t.key + '"]');
      var box = document.getElementById(t.check);
      if (box) box.checked = state.checks[t.key];
      if (wrap) wrap.classList.toggle("is-done", state.checks[t.key]);
    });

    var bar = document.getElementById("wbBar");
    if (bar) {
      bar.setAttribute("aria-valuenow", String(n));
      var fill = bar.querySelector("span");
      if (fill) fill.style.width = (n / 3 * 100) + "%";
    }
    var cnt = document.getElementById("doneCount");
    if (cnt) cnt.textContent = String(n);

    var chip = document.getElementById("progressChip");
    var chipText = document.getElementById("chipText");
    if (chipText) chipText.textContent = "今日 " + n + " / 3";
    if (chip) chip.classList.toggle("is-done", n === 3);

    var status = document.getElementById("wbStatus");
    if (status) {
      status.textContent = n === 0 ? "まだ、これから" : n === 3 ? "ぜんぶ、できました" : n + " / 3、できました";
      status.style.color = n === 3 ? "#3F7D5B" : "";
      status.style.borderColor = n === 3 ? "#CDE6D8" : "";
    }

    var doneCard = document.getElementById("doneCard");
    var when = document.getElementById("doneWhen");
    if (doneCard) {
      doneCard.classList.toggle("show", n === 3);
      if (n === 3) {
        if (!state.completedAt) {
          state.completedAt = todayJa();
          save(true);
        }
        if (when) {
          when.textContent = state.completedAt
            ? state.completedAt + "、三つとも終わりました。窓辺のミミに、見せてあげてください。"
            : "三つとも終わりました。窓辺のミミに、見せてあげてください。";
        }
      }
    }

    var gaugeNote = document.getElementById("gaugeNote");
    if (gaugeNote) {
      gaugeNote.textContent = n === 3
        ? "第1話、できました。ミミは一歳です。おつぎは第2話。"
        : "いまは、第1話。ミミは一歳です。";
    }
    var dot1 = document.querySelector('.step-dot[data-no="1"]');
    if (dot1) dot1.classList.toggle("is-done", n === 3);
  }

  /* ---------------- 入力の結線 ---------------- */
  function wireWorkbook() {
    TASKS.forEach(function (t) {
      var box = document.getElementById(t.check);
      if (box) {
        box.addEventListener("change", function () {
          state.checks[t.key] = box.checked;
          if (!box.checked && state.completedAt && doneCount() < 3) state.completedAt = null;
          if (box.checked && doneCount() === 3) {
            toast("ミミが、一歳になりました。");
          }
          save();
          updateUI();
        });
      }
      var memo = document.getElementById(t.memo);
      if (memo) {
        memo.value = state.memos[t.key] || "";
        memo.addEventListener("input", function () {
          state.memos[t.key] = memo.value.slice(0, 2000);
          save();
        });
      }
    });

    var fill = document.getElementById("fillExample");
    if (fill) {
      fill.addEventListener("click", function () {
        var ta = document.getElementById("memo-aloha");
        if (!ta) return;
        ta.value = "ミミのこの写真を参考に、文字なしの透過PNGで、幅370、高さ320のスタンプを一枚だけ試しに作ってください。まず手順を教えてください。";
        state.memos.aloha = ta.value;
        save();
        ta.focus();
        setSaveState("例を入れました。自分の言葉に直せます。", false);
        clearTimeout(savedTimer);
        savedTimer = setTimeout(function () { setSaveState("", false); }, 3200);
      });
    }

    var exportBtn = document.getElementById("exportBtn");
    if (exportBtn) exportBtn.addEventListener("click", doExport);

    var importBtn = document.getElementById("importBtn");
    var importFile = document.getElementById("importFile");
    if (importBtn && importFile) {
      importBtn.addEventListener("click", function () { importFile.click(); });
      importFile.addEventListener("change", doImport);
    }

    var resetBtn = document.getElementById("resetBtn");
    if (resetBtn) {
      var armed = false, armTimer = null;
      resetBtn.addEventListener("click", function () {
        if (!armed) {
          armed = true;
          resetBtn.textContent = "もう一度押すと、消えます";
          armTimer = setTimeout(function () {
            armed = false;
            resetBtn.textContent = "メモを消す";
          }, 4000);
          return;
        }
        clearTimeout(armTimer);
        armed = false;
        resetBtn.textContent = "メモを消す";
        state = clone(DEFAULT);
        try { localStorage.removeItem(KEY); } catch (e) {}
        TASKS.forEach(function (t) {
          var memo = document.getElementById(t.memo);
          if (memo) memo.value = "";
        });
        updateUI();
        toast("メモを消しました。");
      });
    }
  }

  /* ---------------- 書き出し／読みこむ ---------------- */
  function doExport() {
    var payload = {
      app: "mimi-jp-study",
      version: 1,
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
        if (!raw || typeof raw !== "object" || (!raw.checks && !raw.memos)) {
          throw new Error("shape");
        }
        state = normalize(raw);
        TASKS.forEach(function (t) {
          var memo = document.getElementById(t.memo);
          if (memo) memo.value = state.memos[t.key] || "";
        });
        save(true);
        updateUI();
        toast("読みこみました。続きから、どうぞ。");
      } catch (e) {
        toast("このファイルは読みこめませんでした。このノートの「書き出した」ファイルをえらんでください。");
      } finally {
        ev.target.value = "";
      }
    };
    reader.onerror = function () { toast("ファイルを読めませんでした。"); ev.target.value = ""; };
    reader.readAsText(file, "utf-8");
  }

  /* ---------------- 10話の一覧と歩み ---------------- */
  function renderGauge() {
    var host = document.getElementById("gaugeSteps");
    if (!host || !window.MIMI_EPISODES) return;
    host.innerHTML = "";
    window.MIMI_EPISODES.forEach(function (ep) {
      var a = document.createElement("a");
      a.className = "step-dot";
      a.href = "#ep-" + ep.no;
      a.setAttribute("role", "listitem");
      a.dataset.no = String(ep.no);
      if (ep.no === 1) a.setAttribute("aria-current", "true");
      a.setAttribute("aria-label", "第" + ep.no + "話 " + ep.title + "（ミミ" + ep.age + "歳）");
      var b = document.createElement("span");
      b.className = "b";
      b.textContent = String(ep.no);
      var lbl = document.createElement("span");
      lbl.className = "lbl";
      lbl.textContent = ep.age + "歳";
      a.appendChild(b);
      a.appendChild(lbl);
      if (ep.no === 1) {
        a.addEventListener("click", function () { /* 既定のスクロールに任せる */ });
      }
      host.appendChild(a);
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function renderRoadmap() {
    var host = document.getElementById("roadmapList");
    if (!host || !window.MIMI_EPISODES) return;
    var noscript = host.querySelector("noscript");
    host.innerHTML = "";
    if (noscript) host.appendChild(noscript);

    window.MIMI_EPISODES.forEach(function (ep) {
      var d = document.createElement("details");
      d.className = "ep" + (ep.open ? " today" : "");
      d.id = "ep-" + ep.no;
      if (ep.no === 1) d.open = true;

      /* summary */
      var s = document.createElement("summary");
      var no = el("span", "ep-no");
      no.appendChild(el("i", null, "第"));
      var b = el("b", null, String(ep.no));
      no.appendChild(b);
      no.appendChild(el("i", null, "話"));
      s.appendChild(no);

      var head = el("span", "ep-head-t");
      head.appendChild(el("span", "t", ep.title));
      var sub = el("span", "s");
      var age = el("span", "ep-age", "ミミ " + ep.age + "歳");
      sub.appendChild(age);
      sub.appendChild(el("span", null, "目安 " + ep.time));
      if (ep.no === 1) sub.appendChild(el("span", null, "いま、ここ"));
      head.appendChild(sub);
      s.appendChild(head);

      var pv = el("span", "ep-today");
      pv.appendChild(el("b", null, "今日："));
      pv.appendChild(document.createTextNode(ep.today));
      s.appendChild(pv);

      var chev = el("span", "chev", "");
      chev.setAttribute("aria-hidden", "true");
      chev.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
      s.appendChild(chev);
      d.appendChild(s);

      /* body */
      var body = el("div", "ep-body");
      body.appendChild(el("p", "ep-scene", ep.scene));

      var tb = el("div", "today-box");
      tb.appendChild(el("div", "lbl", "今日のひとつ"));
      tb.appendChild(el("div", "v", ep.today));
      body.appendChild(tb);

      var ul = el("ul", "missions");
      ep.missions.forEach(function (m) {
        var li = document.createElement("li");
        var tick = el("span", "tick", "");
        tick.setAttribute("aria-hidden", "true");
        li.appendChild(tick);
        li.appendChild(el("span", null, m));
        ul.appendChild(li);
      });
      body.appendChild(ul);

      var say = el("div", "mimi-say");
      var img = document.createElement("img");
      img.src = "img/s" + String(ep.age).padStart(2, "0") + ".png";
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      img.loading = "lazy";
      img.width = 56; img.height = 56;
      say.appendChild(img);
      var sy = el("div");
      sy.appendChild(el("div", "who", "ミミ・" + ep.age + "歳"));
      sy.appendChild(el("p", null, ep.mimi));
      say.appendChild(sy);
      body.appendChild(say);

      var foot = el("div", "ep-foot");
      foot.appendChild(el("span", "ep-time", "目安 " + ep.time + " · お金は0円"));
      if (ep.no === 1) {
        var a = el("a", "btn btn-primary btn-small", "今日の一歩をひらく");
        a.href = "#today";
        foot.appendChild(a);
      } else if (ep.link) {
        var l = el("a", "btn btn-ghost btn-small", "第" + ep.no + "話をひらく");
        l.href = ep.link;
        foot.appendChild(l);
      } else {
        foot.appendChild(el("span", "status-soon", "第" + ep.no + "話は、公開までもう少し"));
      }
      body.appendChild(foot);

      if (ep.stumble) {
        var st = el("p", "stumble");
        st.appendChild(el("b", null, "つまずいたら："));
        st.appendChild(document.createTextNode(ep.stumble));
        body.appendChild(st);
      }

      d.appendChild(body);
      if (noscript) host.insertBefore(d, noscript);
      else host.appendChild(d);
    });

    /* 少しだけ、一度に一つ開くようにする */
    var all = host.querySelectorAll("details.ep");
    Array.prototype.forEach.call(all, function (det) {
      det.addEventListener("toggle", function () {
        if (!det.open) return;
        Array.prototype.forEach.call(all, function (other) {
          if (other !== det && other.open && other.id !== "ep-1") other.open = false;
        });
      });
    });
  }

  /* ---------------- 小さな知らせ ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 3200);
  }

  /* ---------------- あらわれる演出 ---------------- */
  function reveal() {
    var items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window) ||
        (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      Array.prototype.forEach.call(items, function (i) { i.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("in");
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(items, function (i) { io.observe(i); });
  }

  /* ---------------- オフライン用 ---------------- */
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  /* ---------------- 起動 ---------------- */
  function init() {
    wireWorkbook();
    updateUI();
    renderGauge();
    renderRoadmap();
    updateUI();
    reveal();
    registerSW();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
