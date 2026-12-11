(function () {
  "use strict";

  var companies = window.COMPANIES || [];
  var STORE_KEY = "gth-company-picks-v2";
  // 默认已选（童卓已选场次，2026-12-11 小程序截图）
  var PRESET_NAMES = ["杭叉集团", "双环传动", "敏实集团", "新产业", "金域医学",
    "诺诚健华", "科伦博泰生物", "药明合联", "艾力斯", "药明康德", "康龙化成"];
  var ALIASES = { "金域医院": "金域医学", "药明联合": "药明合联", "科伦博泰": "科伦博泰生物" };
  var nameMap = {};
  companies.forEach(function (c) { nameMap[c.name] = c; });
  var selected = loadSelected();

  var grid = document.getElementById("grid");
  var chipList = document.getElementById("chipList");
  var selCountEl = document.getElementById("selCount");
  var shownCountEl = document.getElementById("shownCount");
  var totalCountEl = document.getElementById("totalCount");
  var summaryHint = document.getElementById("summaryHint");
  var searchInput = document.getElementById("searchInput");
  var copyBtn = document.getElementById("copyBtn");
  var clearBtn = document.getElementById("clearBtn");
  var importBtn = document.getElementById("importBtn");
  var importPanel = document.getElementById("importPanel");
  var importText = document.getElementById("importText");
  var importDoBtn = document.getElementById("importDoBtn");
  var importCancelBtn = document.getElementById("importCancelBtn");
  var importResult = document.getElementById("importResult");
  var toastEl = document.getElementById("toast");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));

  var filter = "all";
  var query = "";
  var cards = [];
  var toastTimer = null;

  function loadSelected() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
          if (parsed._cleared) return {};
          return parsed;
        }
      }
    } catch (e) { /* 忽略损坏的本地数据 */ }
    var preset = {};
    PRESET_NAMES.forEach(function (nm) {
      var c = nameMap[nm];
      if (c) preset[c.n] = true;
    });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(preset)); } catch (e) { /* 保存失败不影响使用 */ }
    return preset;
  }

  function saveSelected() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(selected));
    } catch (e) { /* 无痕模式等场景下保存失败不影响使用 */ }
  }

  function toggle(n) {
    if (selected[n]) {
      delete selected[n];
    } else {
      selected[n] = true;
    }
    saveSelected();
    refresh();
  }

  function clearAll() {
    selected = { _cleared: 1 };
    saveSelected();
    refresh();
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2000);
  }

  function selectedSorted() {
    return Object.keys(selected)
      .map(Number)
      .filter(function (n) { return n >= 1 && n <= companies.length; })
      .sort(function (a, b) { return a - b; });
  }

  function buildGrid() {
    grid.textContent = "";
    cards = companies.map(function (c) {
      var card = document.createElement("button");
      card.type = "button";
      card.className = "card";
      card.dataset.n = String(c.n);
      card.setAttribute("aria-pressed", "false");

      var no = document.createElement("span");
      no.className = "card-no";
      no.textContent = String(c.n);

      var name = document.createElement("span");
      name.className = "card-name";
      name.textContent = c.name;

      var code = document.createElement("span");
      if (c.code) {
        code.className = "card-code";
        code.textContent = c.code;
      } else {
        code.className = "card-note";
        code.textContent = c.note || "无代码";
      }

      card.appendChild(no);
      card.appendChild(name);
      card.appendChild(code);

      if (c.code && c.note) {
        var note = document.createElement("span");
        note.className = "card-note";
        note.textContent = c.note;
        card.appendChild(note);
      }

      card.addEventListener("click", function () {
        toggle(c.n);
      });

      grid.appendChild(card);
      return card;
    });

    var empty = document.createElement("p");
    empty.className = "empty-state";
    empty.id = "emptyState";
    empty.textContent = "没有符合条件的公司";
    grid.appendChild(empty);
  }

  function matches(c) {
    if (query) {
      var q = query.toLowerCase();
      var hay = (c.name + " " + (c.code || "") + " " + (c.note || "")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    if (filter === "selected" && !selected[c.n]) return false;
    return true;
  }

  function refresh() {
    var list = selectedSorted();
    var count = list.length;
    selCountEl.textContent = String(count);
    summaryHint.style.display = count > 0 ? "none" : "";
    copyBtn.disabled = count === 0;

    // 顶部汇总 chips（按序号排序）
    chipList.textContent = "";
    list.forEach(function (n) {
      var c = companies[n - 1];
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip";
      chip.title = "点击移除";

      var nameSpan = document.createElement("span");
      nameSpan.textContent = c.name;
      var codeSpan = document.createElement("span");
      codeSpan.className = "code-in-chip";
      codeSpan.textContent = c.code || (c.note || "无代码");

      var x = document.createElement("span");
      x.className = "x";
      x.textContent = "×";

      chip.appendChild(nameSpan);
      chip.appendChild(codeSpan);
      chip.appendChild(x);
      chip.addEventListener("click", function () {
        toggle(n);
      });
      chipList.appendChild(chip);
    });

    // 卡片状态与过滤
    var shown = 0;
    cards.forEach(function (card) {
      var c = companies[Number(card.dataset.n) - 1];
      var isSel = !!selected[c.n];
      card.classList.toggle("selected", isSel);
      card.setAttribute("aria-pressed", isSel ? "true" : "false");
      var vis = matches(c);
      card.style.display = vis ? "" : "none";
      if (vis) shown++;
    });

    var emptyState = document.getElementById("emptyState");
    emptyState.style.display = shown === 0 ? "" : "none";
    shownCountEl.textContent = "显示 " + shown + " 家";
  }

  function copyText() {
    var lines = selectedSorted().map(function (n) {
      var c = companies[n - 1];
      return c.name + "（" + (c.code || c.note || "无代码") + "）";
    });
    return lines.join("\n");
  }

  function mergeImport(text) {
    var added = [];
    var missed = [];
    var seen = false;
    text.split(/[\r\n]+/).forEach(function (line) {
      line.split(/[,，、;；]/).forEach(function (part) {
        var t = part.trim()
          .replace(/^\d+[.、)）]\s*/, "")
          .replace(/[（(][^（()）]*[)）]\s*$/, "")
          .replace(/[,，、;；\s]+$/, "");
        if (!t) return;
        seen = true;
        var c = nameMap[t] || (ALIASES[t] ? nameMap[ALIASES[t]] : null);
        if (!c) {
          var inName = companies.filter(function (x) { return x.name.indexOf(t) !== -1; });
          if (inName.length === 1) c = inName[0];
        }
        if (c) {
          if (!selected[c.n]) {
            selected[c.n] = true;
            added.push(c.n);
          }
        } else {
          missed.push(part.trim());
        }
      });
    });
    return { added: added, missed: missed, seen: seen };
  }

  function copyToClipboard(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        done(true);
      }).catch(function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) { ok = false; }
    document.body.removeChild(ta);
    done(ok);
  }

  // ===== 事件绑定 =====

  copyBtn.addEventListener("click", function () {
    var count = selectedSorted().length;
    if (count === 0) return;
    copyToClipboard(copyText(), function (ok) {
      toast(ok ? "已复制 " + count + " 家公司名单" : "复制失败，请长按手动复制");
    });
  });

  clearBtn.addEventListener("click", function () {
    if (selectedSorted().length === 0) return;
    clearAll();
    toast("已清空勾选");
  });

  importBtn.addEventListener("click", function () {
    var open = importPanel.hidden;
    importPanel.hidden = !open;
    importResult.textContent = "";
    if (open) importText.focus();
  });

  importCancelBtn.addEventListener("click", function () {
    importPanel.hidden = true;
    importResult.textContent = "";
  });

  importDoBtn.addEventListener("click", function () {
    var res = mergeImport(importText.value);
    if (!res.seen) return;
    if (res.added.length > 0) {
      saveSelected();
      importText.value = "";
    }
    refresh();
    var parts = [];
    if (res.added.length > 0) parts.push("已合并 " + res.added.length + " 家");
    if (res.missed.length > 0) {
      var shown = res.missed.slice(0, 8).join("、");
      parts.push(res.missed.length + " 条未识别：" + shown + (res.missed.length > 8 ? "…" : ""));
    }
    if (res.added.length === 0 && res.missed.length === 0) parts.push("都在已选里了，可继续粘贴其他人的名单");
    importResult.textContent = parts.join("；");
  });

  searchInput.addEventListener("input", function () {
    query = searchInput.value.trim();
    refresh();
  });

  tabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      filter = tab.dataset.filter;
      tabs.forEach(function (t) {
        var active = t === tab;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      refresh();
    });
  });

  // ===== 初始化 =====

  if (companies.length > 0) {
    totalCountEl.textContent = String(companies.length);
    buildGrid();
    refresh();
  } else {
    grid.textContent = "";
    var err = document.createElement("p");
    err.className = "empty-state";
    err.textContent = "名单数据加载失败，请刷新页面重试";
    grid.appendChild(err);
  }
})();
