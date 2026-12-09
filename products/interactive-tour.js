/**
 * Shared Interactive Multi-Page UI Hotspot Explorer & Bilingual Controller
 * Used by all modern ONEDOLLER product detail pages.
 */
(function () {
  window.initModernProductPage = function (config) {
    const { pageI18n, screens, manualUrls } = config;
    let lang = localStorage.getItem("lang") || "zh";
    let currentScreenKey = screens[0].key;
    let activeId = null;
    let pinnedId = null;
    let tourTimer = null;
    let showOutlines = false;

    const screenTabsEl = document.getElementById("screen-tabs");
    const screenTitleEl = document.getElementById("screen-title");
    const screenDescEl = document.getElementById("screen-desc");
    const viewport = document.getElementById("stage-viewport");
    const stageImg = document.getElementById("stage-img");
    const spotlight = document.getElementById("spotlight");
    const hotspotLayer = document.getElementById("hotspot-layer");
    const callout = document.getElementById("callout");
    const pillBar = document.getElementById("pill-bar");

    const els = {
      langBtn: document.getElementById("lang-toggle"),
      manualLink: document.getElementById("manual-link"),
      btnTour: document.getElementById("btn-tour"),
      btnOutlines: document.getElementById("btn-outlines"),
      tag: document.getElementById("callout-tag"),
      cTitle: document.getElementById("callout-title"),
      cDesc: document.getElementById("callout-desc"),
      cTip: document.getElementById("callout-tip"),
      cStep: document.getElementById("callout-step"),
      cClose: document.getElementById("callout-close"),
      btnPrev: document.getElementById("btn-prev"),
      btnNext: document.getElementById("btn-next")
    };

    let zoneNodes = new Map();
    let pillNodes = new Map();

    function getCurrentScreen() {
      return screens.find((s) => s.key === currentScreenKey) || screens[0];
    }

    function updateControlLabels() {
      const isZh = lang !== "en";
      els.btnTour.textContent = tourTimer
        ? (isZh ? "⏸ 停止自動導覽" : "⏸ Stop Tour")
        : (isZh ? "▶ 自動導覽" : "▶ Auto Tour");
      els.btnOutlines.textContent = showOutlines
        ? (isZh ? "🔳 隱藏熱區框" : "🔳 Hide Zones")
        : (isZh ? "🔲 顯示全部熱區框" : "🔲 Show All Zones");
    }

    function renderScreenTabs() {
      screenTabsEl.innerHTML = "";
      screens.forEach((s) => {
        const btn = document.createElement("button");
        btn.className = "screen-tab" + (s.key === currentScreenKey ? " active" : "");
        btn.textContent = s.tab[lang] || s.tab.zh;
        btn.addEventListener("click", () => selectScreen(s.key));
        screenTabsEl.appendChild(btn);
      });
    }

    function renderScreenMetaAndPills() {
      const s = getCurrentScreen();
      screenTitleEl.textContent = s.title[lang] || s.title.zh;
      screenDescEl.textContent = s.desc[lang] || s.desc.zh;

      pillBar.innerHTML = "";
      pillNodes = new Map();
      s.hotspots.forEach((h) => {
        const p = document.createElement("button");
        p.className = "pill" + (activeId === h.id ? " active" : "");
        const title = (h[lang] || h.zh).title;
        p.innerHTML = `<span class="pill-num">${h.id}</span><span>${title}</span>`;
        p.addEventListener("mouseenter", () => {
          if (pinnedId === null && !tourTimer) showHotspot(h.id);
        });
        p.addEventListener("click", () => {
          stopTour();
          pinnedId = h.id;
          showHotspot(h.id);
        });
        pillBar.appendChild(p);
        pillNodes.set(h.id, p);
      });
    }

    function applyPageLanguage() {
      const dict = pageI18n[lang] || pageI18n.zh;
      document.documentElement.lang = lang === "en" ? "en" : "zh-TW";
      document.querySelectorAll("[data-t]").forEach((el) => {
        const key = el.getAttribute("data-t");
        if (dict[key]) el.textContent = dict[key];
      });
      if (els.langBtn) {
        els.langBtn.textContent = lang === "en" ? "🌐 繁體中文" : "🌐 English";
      }
      if (els.manualLink && manualUrls) {
        els.manualLink.href = lang === "en" ? (manualUrls.en || manualUrls.zh) : manualUrls.zh;
      }
      els.cClose.textContent = lang === "en" ? "✕ Close" : "✕ 關閉";
      els.btnPrev.textContent = lang === "en" ? "← Prev" : "← 上一個";
      els.btnNext.textContent = lang === "en" ? "Next →" : "下一個 →";
      updateControlLabels();
      renderScreenTabs();
      renderScreenMetaAndPills();
      if (activeId !== null) showHotspot(activeId);
    }

    function selectScreen(key) {
      stopTour();
      clearFocus();
      currentScreenKey = key;
      const s = getCurrentScreen();
      stageImg.src = s.image;
      stageImg.alt = s.title[lang] || s.title.zh;

      hotspotLayer.innerHTML = "";
      zoneNodes = new Map();
      s.hotspots.forEach((h) => {
        const z = document.createElement("div");
        z.className = "hotspot-zone";
        z.style.left = h.x + "%";
        z.style.top = h.y + "%";
        z.style.width = h.w + "%";
        z.style.height = h.h + "%";
        z.innerHTML = `<span class="beacon">${h.id}</span>`;

        z.addEventListener("mouseenter", () => {
          if (pinnedId === null && !tourTimer) showHotspot(h.id);
        });
        z.addEventListener("click", (e) => {
          e.stopPropagation();
          stopTour();
          if (pinnedId === h.id) {
            clearFocus();
          } else {
            pinnedId = h.id;
            showHotspot(h.id);
          }
        });
        hotspotLayer.appendChild(z);
        zoneNodes.set(h.id, z);
      });

      renderScreenTabs();
      renderScreenMetaAndPills();
    }

    function positionCallout(h) {
      if (window.innerWidth <= 780) {
        callout.style.left = "";
        callout.style.top = "";
        return;
      }
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      const zx = (h.x / 100) * vw;
      const zy = (h.y / 100) * vh;
      const zw = (h.w / 100) * vw;
      const zh = (h.h / 100) * vh;

      const cw = callout.offsetWidth || 310;
      const ch = callout.offsetHeight || 200;
      const gap = 14;

      let left, top;
      if (h.preferSide === "right" && zx + zw + gap + cw <= vw - 8) {
        left = zx + zw + gap;
        top = zy + Math.min(18, Math.max(0, (zh - ch) / 2));
      } else if (h.preferSide === "left" && zx - gap - cw >= 8) {
        left = zx - gap - cw;
        top = zy + Math.min(18, Math.max(0, (zh - ch) / 2));
      } else if (h.preferSide === "bottom" && zy + zh + gap + ch <= vh - 8) {
        left = zx + (zw - cw) / 2;
        top = zy + zh + gap;
      } else if (h.preferSide === "top" && zy - gap - ch >= 8) {
        left = zx + (zw - cw) / 2;
        top = zy - gap - ch;
      } else {
        left = zx + zw / 2 - cw / 2;
        top = zy + zh + gap <= vh - ch ? zy + zh + gap : Math.max(10, zy - ch - gap);
      }

      left = Math.max(10, Math.min(vw - cw - 10, left));
      top = Math.max(10, Math.min(vh - ch - 10, top));
      callout.style.left = `${left}px`;
      callout.style.top = `${top}px`;
    }

    function showHotspot(id) {
      const s = getCurrentScreen();
      const h = s.hotspots.find((x) => x.id === id);
      if (!h) return;
      activeId = id;

      spotlight.style.left = h.x + "%";
      spotlight.style.top = h.y + "%";
      spotlight.style.width = h.w + "%";
      spotlight.style.height = h.h + "%";
      spotlight.style.borderColor = h.color;
      spotlight.classList.add("visible");

      const data = h[lang] || h.zh;
      els.tag.textContent = data.tag;
      els.tag.style.color = h.color;
      els.tag.style.borderColor = h.color + "66";
      els.cTitle.textContent = data.title;
      els.cDesc.textContent = data.desc;
      els.cTip.textContent = data.tip;
      els.cTip.style.borderLeftColor = h.color;
      const pinText = pinnedId === id ? (lang === "en" ? " · Pinned" : " · 已鎖定") : "";
      els.cStep.textContent = `${id} / ${s.hotspots.length}${pinText}`;

      callout.style.borderColor = h.color + "88";
      callout.classList.add("visible");
      requestAnimationFrame(() => positionCallout(h));

      zoneNodes.forEach((node, zid) => node.classList.toggle("is-active", zid === id));
      pillNodes.forEach((node, pid) => node.classList.toggle("active", pid === id));
    }

    function clearFocus() {
      activeId = null;
      pinnedId = null;
      spotlight.classList.remove("visible");
      callout.classList.remove("visible");
      zoneNodes.forEach((n) => n.classList.remove("is-active"));
      pillNodes.forEach((n) => n.classList.remove("active"));
    }

    function stepHotspot(delta) {
      stopTour();
      const list = getCurrentScreen().hotspots;
      const idx = activeId ? list.findIndex((x) => x.id === activeId) : -1;
      const nextIdx = (idx + delta + list.length) % list.length;
      pinnedId = list[nextIdx].id;
      showHotspot(pinnedId);
    }

    function startTour() {
      stopTour();
      const list = getCurrentScreen().hotspots;
      let idx = activeId ? list.findIndex((x) => x.id === activeId) : 0;
      pinnedId = list[idx].id;
      showHotspot(pinnedId);
      els.btnTour.classList.add("active");
      tourTimer = setInterval(() => {
        idx = (idx + 1) % list.length;
        pinnedId = list[idx].id;
        showHotspot(pinnedId);
      }, 3600);
      updateControlLabels();
    }

    function stopTour() {
      if (tourTimer) {
        clearInterval(tourTimer);
        tourTimer = null;
        els.btnTour.classList.remove("active");
        updateControlLabels();
      }
    }

    window.togglePageLang = function () {
      lang = lang === "en" ? "zh" : "en";
      localStorage.setItem("lang", lang);
      applyPageLanguage();
    };

    viewport.addEventListener("mouseleave", () => {
      if (pinnedId === null && !tourTimer) clearFocus();
    });

    els.cClose.addEventListener("click", (e) => {
      e.stopPropagation();
      stopTour();
      clearFocus();
    });

    els.btnPrev.addEventListener("click", (e) => {
      e.stopPropagation();
      stepHotspot(-1);
    });

    els.btnNext.addEventListener("click", (e) => {
      e.stopPropagation();
      stepHotspot(1);
    });

    els.btnTour.addEventListener("click", () => {
      if (tourTimer) stopTour();
      else startTour();
    });

    els.btnOutlines.addEventListener("click", () => {
      showOutlines = !showOutlines;
      viewport.classList.toggle("show-outlines", showOutlines);
      els.btnOutlines.classList.toggle("active", showOutlines);
      updateControlLabels();
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") stepHotspot(1);
      else if (e.key === "ArrowLeft") stepHotspot(-1);
      else if (e.key === "Escape") {
        stopTour();
        clearFocus();
      }
    });

    window.addEventListener("resize", () => {
      if (activeId !== null) {
        const h = getCurrentScreen().hotspots.find((x) => x.id === activeId);
        if (h) positionCallout(h);
      }
    });

    selectScreen(currentScreenKey);
    applyPageLanguage();
  };
})();
