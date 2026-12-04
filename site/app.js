/* Narriva 公仓静态官网交互脚本（零第三方依赖，遵守 reduced-motion 与零布局抖动） */
(function () {
  "use strict";

  var STORAGE_KEY = "narriva-theme";
  var header = document.getElementById("siteHeader");
  var island = header ? header.querySelector(".nav-island") : null;
  var brandGroup = header ? header.querySelector(".brand-group") : null;
  var headerActions = header ? header.querySelector(".header-actions") : null;
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-link"));

  /* ---------------------------------------------------------
     1. 滚落毛玻璃浮岛：预计算合成层 translateX（零宽度重排）
     --------------------------------------------------------- */
  function computeIslandOffsets() {
    if (!header || !island || !brandGroup || !headerActions) return;
    if (window.innerWidth <= 860) {
      header.style.setProperty("--dl", "0px");
      header.style.setProperty("--dr", "0px");
      return;
    }
    var inner = header.querySelector(".header-inner");
    if (!inner) return;
    var innerRect = inner.getBoundingClientRect();
    var islandW = Math.min(680, window.innerWidth - 48);
    var pad = 22;
    var targetLeft = innerRect.left + (innerRect.width - islandW) / 2 + pad;
    var targetRight = innerRect.left + (innerRect.width + islandW) / 2 - pad;

    var dl = Math.max(0, Math.round(targetLeft - innerRect.left));
    var dr = Math.min(0, Math.round(targetRight - innerRect.right));
    header.style.setProperty("--dl", dl + "px");
    header.style.setProperty("--dr", dr + "px");
  }

  function onScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  }

  computeIslandOffsets();
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", computeIslandOffsets, { passive: true });

  /* 导航当前节高亮（仅字色变化，不变粗、无灰底） */
  var sections = navLinks
    .map(function (link) {
      var id = link.getAttribute("data-section");
      return id ? document.getElementById(id) : null;
    })
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    var secObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var activeId = entry.target.id;
          navLinks.forEach(function (link) {
            link.classList.toggle("is-active", link.getAttribute("data-section") === activeId);
          });
        });
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 }
    );
    sections.forEach(function (sec) {
      secObserver.observe(sec);
    });
  }

  /* ---------------------------------------------------------
     2. 浅/深主题切换（支持 View Transitions 300ms 交叉淡化）
     --------------------------------------------------------- */
  var themeToggle = document.getElementById("themeToggle");
  function applyTheme(next) {
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (e) {}
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var isDark = document.documentElement.getAttribute("data-theme") === "dark";
      var next = isDark ? "light" : "dark";
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (document.startViewTransition && !reduced) {
        document.startViewTransition(function () {
          applyTheme(next);
        });
      } else {
        applyTheme(next);
      }
    });
  }

  /* ---------------------------------------------------------
     3. 移动端导航抽屉（含锁滚动补偿防 0px 横移 + Esc 关闭）
     --------------------------------------------------------- */
  var menuOpenBtn = document.getElementById("menuOpenBtn");
  var menuCloseBtn = document.getElementById("menuCloseBtn");
  var mobileDrawer = document.getElementById("mobileDrawer");
  var drawerBackdrop = document.getElementById("drawerBackdrop");
  var drawerLinks = Array.prototype.slice.call(document.querySelectorAll(".drawer-link"));

  function setDrawerOpen(open) {
    if (!mobileDrawer || !drawerBackdrop || !menuOpenBtn) return;
    if (open) {
      var sbw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      document.documentElement.style.setProperty("--sbw", sbw + "px");
      document.documentElement.classList.add("scroll-lock");
    } else {
      document.documentElement.classList.remove("scroll-lock");
    }
    mobileDrawer.classList.toggle("is-open", open);
    drawerBackdrop.classList.toggle("is-open", open);
    mobileDrawer.setAttribute("aria-hidden", open ? "false" : "true");
    menuOpenBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open && menuCloseBtn) {
      menuCloseBtn.focus();
    } else if (!open) {
      menuOpenBtn.focus();
    }
  }

  if (menuOpenBtn) menuOpenBtn.addEventListener("click", function () { setDrawerOpen(true); });
  if (menuCloseBtn) menuCloseBtn.addEventListener("click", function () { setDrawerOpen(false); });
  if (drawerBackdrop) drawerBackdrop.addEventListener("click", function () { setDrawerOpen(false); });
  drawerLinks.forEach(function (link) {
    link.addEventListener("click", function () { setDrawerOpen(false); });
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && mobileDrawer && mobileDrawer.classList.contains("is-open")) {
      setDrawerOpen(false);
    }
  });

  /* ---------------------------------------------------------
     4. 交互机制演示（明确标注为原理演示，零布局位移）
     --------------------------------------------------------- */
  var previewBody = document.getElementById("previewBody");
  var previewStateText = document.getElementById("previewStateText");
  var previewControls = document.getElementById("previewControls");
  var undoTimer = null;

  function renderPreviewPending() {
    if (!previewBody || !previewStateText || !previewControls) return;
    if (undoTimer) {
      clearInterval(undoTimer);
      undoTimer = null;
    }
    previewStateText.textContent = "待确认预览";
    previewBody.innerHTML =
      '<span class="diff-del">本周把接口联调做完了，进度整体还行。</span>' +
      '<span class="diff-ins">本周已完成核心接口联调，主流程进入集成验证阶段。</span>';
    previewControls.innerHTML =
      '<button class="btn btn-primary btn-sm" type="button" id="acceptDiffBtn">采纳改写</button>' +
      '<button class="btn btn-secondary btn-sm" type="button" id="resetDiffBtn">保留原文</button>';
    bindPreviewButtons();
  }

  function renderPreviewKeptOriginal() {
    if (!previewBody || !previewStateText || !previewControls) return;
    if (undoTimer) {
      clearInterval(undoTimer);
      undoTimer = null;
    }
    previewStateText.textContent = "已保留原文";
    previewBody.textContent = "本周把接口联调做完了，进度整体还行。";
    previewControls.innerHTML =
      '<button class="btn btn-secondary btn-sm" type="button" id="reopenDiffBtn">重新查看改写预览</button>';
    var reopenBtn = document.getElementById("reopenDiffBtn");
    if (reopenBtn) reopenBtn.addEventListener("click", renderPreviewPending);
  }

  function renderPreviewAccepted() {
    if (!previewBody || !previewStateText || !previewControls) return;
    var left = 5;
    previewStateText.textContent = "已写入正文";
    previewBody.textContent = "本周已完成核心接口联调，主流程进入集成验证阶段。";
    previewControls.innerHTML =
      '<span class="undo-pill"><span>已采纳改写</span><button class="undo-btn" type="button" id="undoDiffBtn">撤销（<span class="num" id="undoSec">5</span>s）</button></span>';

    var undoBtn = document.getElementById("undoDiffBtn");
    var secEl = document.getElementById("undoSec");
    if (undoBtn) undoBtn.addEventListener("click", renderPreviewPending);

    undoTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(undoTimer);
        undoTimer = null;
        previewControls.innerHTML =
          '<button class="btn btn-secondary btn-sm" type="button" id="reopenDiffBtn">再次演练预览</button>';
        var reopenBtn = document.getElementById("reopenDiffBtn");
        if (reopenBtn) reopenBtn.addEventListener("click", renderPreviewPending);
        return;
      }
      if (secEl) secEl.textContent = String(left);
    }, 1000);
  }

  function bindPreviewButtons() {
    var acceptBtn = document.getElementById("acceptDiffBtn");
    var resetBtn = document.getElementById("resetDiffBtn");
    if (acceptBtn) acceptBtn.addEventListener("click", renderPreviewAccepted);
    if (resetBtn) resetBtn.addEventListener("click", renderPreviewKeptOriginal);
  }
  bindPreviewButtons();

  /* 演示 2：私人范围切换 */
  var scopeSwitch = document.getElementById("personalScopeSwitch");
  var scopeBadge = document.getElementById("scopeBadge");
  var scopeResult = document.getElementById("scopeResult");
  if (scopeSwitch && scopeBadge && scopeResult) {
    scopeSwitch.addEventListener("click", function () {
      var next = scopeSwitch.getAttribute("aria-checked") !== "true";
      scopeSwitch.setAttribute("aria-checked", next ? "true" : "false");
      if (next) {
        scopeBadge.textContent = "已显式授权本次包含";
        scopeResult.textContent = "仅本次提问包含已勾选的私人记录，发出前仍需在数据出口确认目标服务与内容摘要。";
      } else {
        scopeBadge.textContent = "私人范围已隔离";
        scopeResult.textContent = "默认仅检索项目资料。私人笔记完全留在本机，未显式开启绝不进入外发上下文。";
      }
    });
  }

  /* 演示 3：结论溯源高亮 */
  var citations = [
    {
      quote: "「11 月 29 日前优先完成数据一致性与核心性能验收，暂不附带未经复核的公开截图。」",
      origin: "原文位置：项目推进 / 周例会纪要",
      time: "第 2 段"
    },
    {
      quote: "「所有导出至 Word 的项目文档须保持可编辑段落与表格结构，存在损耗元素提前列明。」",
      origin: "原文位置：交付标准 / 验收清单",
      time: "第 4 条"
    }
  ];
  var citeBtns = Array.prototype.slice.call(document.querySelectorAll(".cite-btn"));
  var citeQuote = document.getElementById("citeQuote");
  var citeOrigin = document.getElementById("citeOrigin");
  var citeTime = document.getElementById("citeTime");

  citeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var idx = Number(btn.getAttribute("data-cite") || 0);
      var item = citations[idx];
      if (!item) return;
      citeBtns.forEach(function (b) {
        b.classList.toggle("is-active", b === btn);
      });
      if (citeQuote) {
        citeQuote.classList.remove("is-highlighted");
        citeQuote.textContent = item.quote;
        void citeQuote.offsetWidth;
        citeQuote.classList.add("is-highlighted");
      }
      if (citeOrigin) citeOrigin.textContent = item.origin;
      if (citeTime) citeTime.textContent = item.time;
    });
  });

  /* ---------------------------------------------------------
     5. 加载 site/data/roadmap.json 渲染实拍展位与公开进度
     --------------------------------------------------------- */
  var fallbackData = {
    updatedAt: "2026-12-04",
    stageSummary: {
      currentPhase: "v0.1.0 公开预览版已发布",
      releaseStatus: "已发布 v0.1.0 公开预览安装包（Ad-hoc 签名）",
      platform: "macOS 14.0+"
    },
    mediaDisclaimer: "原生界面实拍；图中项目、人物、日期和指标为演示数据，不代表发布日期或性能承诺。",
    mediaSlots: [
      {
        id: "hero-workspace",
        title: "主工作台实机演示",
        caption: "安静的纸面写作、勾选待办删除线、原生公式排版与右侧可追溯伴随面板。",
        status: "verified",
        statusLabel: "2× 原生界面实拍",
        srcLight: "media/workspace-preview-light.png",
        srcDark: "media/workspace-preview-dark.png",
        width: 2240,
        height: 1440,
        alt: "Narriva macOS 主工作台原生界面实拍（示例数据）"
      },
      {
        id: "traceable-workflow",
        title: "可追溯记忆与项目目录",
        caption: "稳定清晰的侧栏导航、项目页面树与待确认和已确认项目记忆时间线。",
        status: "verified",
        statusLabel: "2× 原生界面实拍",
        srcLight: "media/memory-workflow-light.png",
        srcDark: "media/memory-workflow-dark.png",
        width: 2240,
        height: 1440,
        alt: "Narriva macOS 记忆库与项目目录原生界面实拍（示例数据）"
      }
    ],
    milestones: [
      {
        id: "phase-1",
        phase: "Phase 1",
        title: "写作、记忆与交付基础能力",
        status: "foundational",
        statusLabel: "已具基础 · 持续打磨",
        summary: "原生块级文档、项目空间、结构化表格与公式图表、可追溯记忆及 Word 导出已建立基础实现。",
        items: [
          "macOS 原生桌面渲染、本地 SQLite 存储与中文全文检索",
          "页面树与项目属性管理，融合富文本、表格数据库、公式与原生图表",
          "基于选定范围的问答溯源、选区改写预览与版本历史回看",
          "导出可继续编辑的 .docx Word 交付文档并提示转换差异"
        ]
      },
      {
        id: "phase-2",
        phase: "Phase 2",
        title: "界面减法、性能稳态与首个公开预览版",
        status: "foundational",
        statusLabel: "已发布 v0.1.0 预览版",
        summary: "界面减法、原生微动效、数据一致性收口与双仓库 macOS 打包发布流水线已完成，v0.1.0 已开放双架构 DMG 下载。",
        items: [
          "已精简常驻工具栏与重复表单，完整保留写作、数据库、公式与朗读能力",
          "已统一远端请求确认门禁，收口复杂整理与本地数据事务一致性",
          "已消除侧栏与伴随面板开关期间的正文重排抖动，优化大表滚动流畅度",
          "已发布 v0.1.0 Apple Silicon 与 Intel 双架构公开预览安装包（Ad-hoc 签名）"
        ]
      },
      {
        id: "phase-3",
        phase: "Phase 3",
        title: "多模态深化与正式签名公证",
        status: "active",
        statusLabel: "持续推进中",
        summary: "基于 v0.1.0 公开预览反馈持续打磨会议音视频沉淀与随行浮窗体验，并推进 Apple Developer ID 正式签名与公证。",
        items: [
          "深化会议录音转写时间轴、视频要点提炼与本地素材沉淀工作流",
          "持续精简系统级随手记浮窗、划词翻译浮窗与语音朗读体验",
          "接入 Apple Developer ID 正式签名与公证流程，并规划应用内自动更新体验"
        ]
      }
    ]
  };

  var appData = fallbackData;
  var currentFilter = "all";
  var currentSlotIndex = 0;

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  function statusDotClass(status) {
    if (status === "active") return "dot dot-accent";
    if (status === "foundational") return "dot dot-success";
    return "dot dot-muted";
  }

  function normalizeMediaSrc(src) {
    return "./" + String(src || "").replace(/^\.?\//, "");
  }

  function renderMediaSlot(index) {
    var slots = appData.mediaSlots || [];
    var slot = slots[index] || slots[0];
    if (!slot) return;
    currentSlotIndex = index;

    var tabBtns = Array.prototype.slice.call(document.querySelectorAll("#mediaSlotTabs .seg-btn"));
    tabBtns.forEach(function (btn, i) {
      btn.setAttribute("aria-selected", i === index ? "true" : "false");
      if (slots[i] && slots[i].title) {
        btn.textContent = slots[i].title;
      }
    });

    var stage = document.getElementById("mediaStage");
    var captionEl = document.getElementById("mediaCaption");
    var disclaimerEl = document.getElementById("mediaDisclaimer");
    var statusEl = document.getElementById("mediaSlotStatus");
    var hasDual = Boolean(slot.srcLight && slot.srcDark);
    var hasSingle = Boolean(slot.src);

    if (captionEl) captionEl.textContent = slot.caption || "";
    if (disclaimerEl && appData.mediaDisclaimer) {
      disclaimerEl.textContent = appData.mediaDisclaimer;
    }
    if (statusEl) {
      statusEl.innerHTML = "";
      var dot = createEl("span", hasDual || hasSingle ? "dot dot-success" : "dot dot-muted");
      dot.setAttribute("aria-hidden", "true");
      statusEl.appendChild(dot);
      statusEl.appendChild(createEl("span", "", slot.statusLabel || "2× 原生界面实拍"));
    }

    if (!stage) return;
    if (hasDual) {
      var lightSrc = normalizeMediaSrc(slot.srcLight);
      var darkSrc = normalizeMediaSrc(slot.srcDark);
      var existingLight = stage.querySelector(".media-asset-light");
      var existingDark = stage.querySelector(".media-asset-dark");
      if (existingLight && existingDark) {
        if (existingLight.getAttribute("src") !== lightSrc) {
          existingLight.setAttribute("src", lightSrc);
        }
        if (existingDark.getAttribute("src") !== darkSrc) {
          existingDark.setAttribute("src", darkSrc);
        }
        existingLight.alt = (slot.alt || slot.title || "Narriva 实拍") + "（浅色）";
        existingDark.alt = (slot.alt || slot.title || "Narriva 实拍") + "（深色）";
        return;
      }
      stage.innerHTML = "";
      var pair = createEl("div", "media-pair");
      var imgL = createEl("img", "media-asset media-asset-light");
      imgL.src = lightSrc;
      imgL.width = slot.width || 2240;
      imgL.height = slot.height || 1440;
      imgL.alt = (slot.alt || slot.title || "Narriva 实拍") + "（浅色）";
      imgL.decoding = "async";

      var imgD = createEl("img", "media-asset media-asset-dark");
      imgD.src = darkSrc;
      imgD.width = slot.width || 2240;
      imgD.height = slot.height || 1440;
      imgD.alt = (slot.alt || slot.title || "Narriva 实拍") + "（深色）";
      imgD.decoding = "async";

      pair.appendChild(imgL);
      pair.appendChild(imgD);
      stage.appendChild(pair);
      return;
    }

    if (hasSingle) {
      stage.innerHTML = "";
      var img = createEl("img", "media-asset media-asset-light");
      img.src = normalizeMediaSrc(slot.src);
      img.alt = slot.alt || slot.title || "Narriva 实拍";
      stage.appendChild(img);
    }
  }

  function preloadOtherSlots(slots) {
    if (!Array.isArray(slots)) return;
    slots.forEach(function (s, idx) {
      if (idx === currentSlotIndex) return;
      [s.srcLight, s.srcDark].forEach(function (src) {
        if (!src) return;
        var pre = new Image();
        pre.decoding = "async";
        pre.src = normalizeMediaSrc(src);
      });
    });
  }

  function renderRoadmap(filter) {
    var listEl = document.getElementById("roadmapList");
    if (!listEl) return;
    var milestones = (appData.milestones || []).filter(function (m) {
      return filter === "all" || m.status === filter;
    });

    listEl.innerHTML = "";
    if (!milestones.length) {
      listEl.appendChild(createEl("p", "roadmap-empty", "当前筛选条件下暂无阶段记录。"));
      return;
    }

    milestones.forEach(function (m) {
      var row = createEl("article", "roadmap-row");

      var phaseCol = createEl("div", "roadmap-phase-col");
      phaseCol.appendChild(createEl("span", "roadmap-phase num", m.phase));
      var st = createEl("span", "roadmap-status");
      var dot = createEl("span", statusDotClass(m.status));
      dot.setAttribute("aria-hidden", "true");
      st.appendChild(dot);
      st.appendChild(createEl("span", "", m.statusLabel));
      phaseCol.appendChild(st);

      var contentCol = createEl("div", "roadmap-content");
      contentCol.appendChild(createEl("h3", "", m.title));
      contentCol.appendChild(createEl("p", "roadmap-summary", m.summary));

      if (Array.isArray(m.items) && m.items.length) {
        var ul = createEl("ul", "roadmap-items");
        m.items.forEach(function (text) {
          ul.appendChild(createEl("li", "", text));
        });
        contentCol.appendChild(ul);
      }

      row.appendChild(phaseCol);
      row.appendChild(contentCol);
      listEl.appendChild(row);
    });
  }

  function bindDataTabs() {
    var slotTabs = Array.prototype.slice.call(document.querySelectorAll("#mediaSlotTabs .seg-btn"));
    slotTabs.forEach(function (btn) {
      btn.addEventListener("click", function () {
        renderMediaSlot(Number(btn.getAttribute("data-slot-index") || 0));
      });
    });

    var filterBtns = Array.prototype.slice.call(document.querySelectorAll("#roadmapFilter .seg-btn"));
    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        currentFilter = btn.getAttribute("data-filter") || "all";
        filterBtns.forEach(function (b) {
          b.setAttribute("aria-selected", b === btn ? "true" : "false");
        });
        renderRoadmap(currentFilter);
      });
    });
  }

  function applyLoadedData(data) {
    appData = data || fallbackData;
    var updatedEl = document.getElementById("roadmapUpdated");
    if (updatedEl && appData.updatedAt) {
      updatedEl.textContent = "数据更新于 " + appData.updatedAt;
    }
    var metaPhase = document.getElementById("metaPhase");
    if (metaPhase && appData.stageSummary && appData.stageSummary.currentPhase) {
      metaPhase.textContent = appData.stageSummary.currentPhase;
    }
    renderMediaSlot(currentSlotIndex);
    preloadOtherSlots(appData.mediaSlots);
    renderRoadmap(currentFilter);
  }

  bindDataTabs();
  applyLoadedData(fallbackData);

  if (window.fetch) {
    fetch("./data/roadmap.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        applyLoadedData(json);
      })
      .catch(function () {
        /* 保持内置同源公开摘要兜底，静默无报错 */
      });
  }
})();
