/* global MUSEUM_CONFIG */
(function () {
  "use strict";
  var cfg = window.MUSEUM_CONFIG || {};

  /* ---------- 館名同步 ---------- */
  document.querySelectorAll("[data-cfg]").forEach(function (el) {
    var k = el.getAttribute("data-cfg");
    if (cfg[k]) el.textContent = cfg[k];
  });
  if (cfg.MUSEUM_NAME_ZH) {
    document.title = cfg.MUSEUM_NAME_ZH + (cfg.MUSEUM_NAME_EN ? " " + cfg.MUSEUM_NAME_EN : "") + "｜AI 建築概念與虛擬策展模擬";
    var og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute("content", cfg.MUSEUM_NAME_ZH + " " + (cfg.MUSEUM_NAME_EN || ""));
    var mv = document.getElementById("mv");
    if (mv) mv.setAttribute("alt", cfg.MUSEUM_NAME_ZH + "四層綠丘量體 3D 模型");
  }

  /* ---------- 導覽 ---------- */
  var nav = document.getElementById("nav");
  var menuBtn = document.getElementById("menuBtn");
  var navLinks = document.getElementById("navLinks");
  window.addEventListener("scroll", function () {
    nav.classList.toggle("is-scrolled", window.scrollY > 8);
  }, { passive: true });
  menuBtn.addEventListener("click", function () {
    var open = menuBtn.getAttribute("aria-expanded") === "true";
    menuBtn.setAttribute("aria-expanded", String(!open));
    menuBtn.setAttribute("aria-label", open ? "開啟選單" : "關閉選單");
    navLinks.classList.toggle("is-open", !open);
  });
  navLinks.addEventListener("click", function (e) {
    if (e.target.closest("a")) {
      navLinks.classList.remove("is-open");
      menuBtn.setAttribute("aria-expanded", "false");
    }
  });
  var sections = ["exhibitions", "architecture", "model", "floors", "sculpture", "visit"]
    .map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.querySelectorAll("a").forEach(function (a) {
          a.classList.toggle("is-current", a.getAttribute("href") === "#" + en.target.id);
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ---------- Lightbox ---------- */
  var lb = document.getElementById("lb");
  var lbImg = document.getElementById("lbImg");
  var lbCap = document.getElementById("lbCap");
  var lbPrev = document.getElementById("lbPrev");
  var lbNext = document.getElementById("lbNext");
  var lbClose = document.getElementById("lbClose");
  var lbItems = [];
  var lbIndex = 0;
  var lastFocus = null;

  function showLb(i) {
    lbIndex = (i + lbItems.length) % lbItems.length;
    var it = lbItems[lbIndex];
    lbImg.src = it.src;
    lbImg.alt = it.alt || it.title;
    lbCap.innerHTML = "";
    var b = document.createElement("b");
    b.textContent = it.title;
    lbCap.appendChild(b);
    if (it.desc) lbCap.appendChild(document.createTextNode(it.desc));
    if (lbItems.length > 1) {
      lbCap.appendChild(document.createTextNode("　(" + (lbIndex + 1) + " / " + lbItems.length + ")"));
    }
    var multi = lbItems.length > 1;
    lbPrev.hidden = !multi;
    lbNext.hidden = !multi;
  }
  function openLb(items, i, trigger) {
    lbItems = items; lastFocus = trigger || document.activeElement;
    showLb(i);
    lb.hidden = false;
    document.body.classList.add("lb-open");
    lbClose.focus();
  }
  function closeLb() {
    lb.hidden = true;
    document.body.classList.remove("lb-open");
    if (lastFocus) lastFocus.focus();
  }
  lbClose.addEventListener("click", closeLb);
  lbPrev.addEventListener("click", function () { showLb(lbIndex - 1); });
  lbNext.addEventListener("click", function () { showLb(lbIndex + 1); });
  lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-fig")) closeLb(); });
  document.addEventListener("keydown", function (e) {
    if (lb.hidden) return;
    if (e.key === "Escape") closeLb();
    if (e.key === "ArrowLeft" && lbItems.length > 1) showLb(lbIndex - 1);
    if (e.key === "ArrowRight" && lbItems.length > 1) showLb(lbIndex + 1);
    if (e.key === "Tab") { // 簡易焦點鎖定
      var f = [lbClose, lbPrev, lbNext].filter(function (x) { return !x.hidden; });
      var idx = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  var galleryItems = [
    { src: "assets/renders/hero_sunrise_aerial.jpg", title: "01　定案日出鳥瞰", desc: "概念視覺模擬。約 18 m 白色雙曲面屋頂、整體溫和墊高約一層的綠丘、主入口大開放廣場與四組有機雕塑聚落，遠方為大武山。" },
    { src: "assets/renders/aerial_roads_parking.jpg", title: "02　全區道路與停車配置空拍", desc: "概念視覺模擬。西側 12 m 莒光路、北側屏北路一段、沿莒光路側翼的生態訪客停車場與後勤車道。相對位置以 A-00 基地配置圖為準。" },
    { src: "assets/renders/view1_entrance_plaza_sunset.jpg", title: "03　視角一・主入口開放廣場", desc: "概念視覺模擬。夕陽人視，流線石材廣場平緩銜接樹蔭弧形座椅與雕塑聚落，仰望白色雙曲面迎賓大拱。" },
    { src: "assets/renders/view2_east_pond_dawu_dusk.jpg", title: "04　視角二・東側生態水池與大武山", desc: "概念視覺模擬。藍調暮色中，三層挑高的曲面玻璃立面與水岸拱形雕塑倒映於生態水池，遠方為大武山。" },
    { src: "assets/renders/view3_sculpture_park_morning.jpg", title: "05　視角三・雕塑園區樹蔭步道", desc: "概念視覺模擬。清晨人視，漫步林蔭步道，近距離欣賞石雕、流線金屬與玻璃裝置，遠望丘頂白色曲面屋頂與大武山。" }
  ];
  document.querySelectorAll("#gallery .g-item").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openLb(galleryItems, parseInt(btn.getAttribute("data-index"), 10) || 0, btn);
    });
  });

  function bindPlanZoom(root) {
    (root || document).querySelectorAll(".plan-zoom").forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        var t = btn.getAttribute("data-title");
        openLb([{ src: btn.getAttribute("data-plan"), title: t, desc: "概念示意，非施工圖。可用瀏覽器縮放查看細節。" }], 0, btn);
      });
    });
  }

  /* ---------- 樓層平面 ---------- */
  var floors = [
    {
      tab: "A-00", tabName: "全區基地", code: "A-00", title: "全區基地配置圖",
      sub: "擴大基地約 140 × 110 m，含戶外雕塑園區",
      img: "plan_00_site_masterplan",
      spaces: [
        ["基地", "美術館基地與戶外雕塑園區", "約 140 × 110 m", "位於國立屏北高中南側／西南側的台糖彭厝農場農地，避開北側鹽埔淨水廠。"],
        ["道路", "莒光路與屏北路一段", "莒光路寬 12 m", "基地西側臨莒光路，北側鄰接屏北路一段。"],
        ["停車", "訪客生態停車場", "臨莒光路側翼", "植草磚停車，含小客車與遊覽車格，與步行雕塑園區分流。"],
        ["廣場", "主入口大開放廣場", "西側臨莒光路", "由莒光路側經緩坡進入，銜接大廳與雕塑園區。"],
        ["園區", "四組雕塑聚落", "沿緩坡草地", "主草坡區《預言》、樹蔭林間區、水岸互動區、南側活動草坪區。"],
        ["水景", "生態雨水池", "東側", "收集屋頂雨水，並倒映東側曲面玻璃與大武山天際。"]
      ],
      green: ["覆土綠丘地形：假地下室，沉浸黑盒暗空間", "生態雨水池與集水屋頂", "雕塑園區樹蔭步道與綠化"]
    },
    {
      tab: "B1", tabName: "覆土底層", code: "A-0B", title: "B1 覆土底層（假地下室）",
      sub: "層高約 4.5–5 m · 基地四周地形墊高覆土包覆 · 無光害沉浸黑盒與典藏層",
      img: "plan_B1_faux_basement",
      spaces: [
        ["B1-1", "大型沉浸投影黑盒主廳", "約 30 × 18 m（約 480 m²）", "全暗無光害，360° 曲面投影牆，適合大型沉浸式作品。"],
        ["B1-2", "AI 聲光裝置暗展廳", "約 20 × 14 m（約 250 m²）", "聲光裝置與 AI 生成影像的暗室展廳。"],
        ["B1-3", "典藏庫房與策展整備區", "約 18 × 12 m", "西側接服務車道與作品卸貨口，供典藏與布展使用。"],
        ["B1-4", "機電與雨水回收蓄水池", "約 16 × 10 m", "機電設備與屋頂雨水回收儲存。"]
      ],
      green: ["地形堆疊形成的「假地下室」，免真實深開挖", "覆土層自然隔熱降溫（被動式降溫）", "中央斜向坡道與電梯樓梯核連接 1F"]
    },
    {
      tab: "1F", tabName: "主入口層", code: "A-01", title: "1F 入口大廳、數位導覽廳與自然公園",
      sub: "層高約 5 m · 流動曲面樓板約 68 × 48 m · 西側覆土堆疊「假地下室」",
      img: "plan_01_1F_lobby",
      spaces: [
        ["1F-1", "挑高主大廳", "約 26 × 18 m（約 380 m²）", "由主入口大開放廣場平緩進入，挑高連接上層中庭。"],
        ["1F-2", "數位媒體導覽廳", "約 18 × 12 m", "展覽導覽與數位媒體介紹。"],
        ["1F-3", "咖啡與文創區", "約 14 × 10 m", "咖啡休憩與文創商品。"],
        ["1F-4", "戶外雕塑庭園", "東側", "室內與戶外雕塑園區的過渡庭園。"],
        ["1F-5", "覆土暗走廊", "西側", "覆土包覆的暗走廊，通往 B1 黑盒。"]
      ],
      green: ["西側、北側以覆土堆疊地形包覆，形成被動降溫的「假地下室」暗空間", "東側打開為曲面落地玻璃，面向大武山", "周邊戶外雕塑園區、樹蔭步道與休憩座椅"]
    },
    {
      tab: "2F", tabName: "主展覽層", code: "A-02", title: "2F 沉浸展廳 A、雕塑／AI 裝置翼 B 與挑空天橋",
      sub: "層高約 4.5 m · 俯瞰 1F 挑空中庭 · 東側曲面玻璃全景廊道朝大武山",
      img: "plan_02_2F_galleries",
      spaces: [
        ["2F-1", "展廳 A：大型沉浸投影廳", "約 26 × 18 m（約 420 m²）", "北側曲面展牆，延續下方覆土暗空間的沉浸體驗。"],
        ["2F-2", "展廳 B：雕塑與 AI 裝置翼", "約 20 × 14 m（約 260 m²）", "雕塑與 AI 裝置作品展示。"],
        ["2F-3", "挑空中庭（俯瞰 1F 大廳）", "中央", "流線空橋跨越挑空，串連兩翼展廳與斜向坡道。"]
      ],
      green: ["東向曲面玻璃全景廊道朝大武山，引入自然光", "斜向空橋跨越挑空，連通兩翼", "中央電梯與樓梯核"]
    },
    {
      tab: "3F", tabName: "天空展廳", code: "A-03", title: "3F 朝向大武山天空展廳 C 與屋頂景觀平台",
      sub: "層高約 4.5–5 m · 屋頂主脊高度約 18 m（整體基地地勢微墊高一層約 4 m）",
      img: "plan_03_3F_sky_gallery",
      spaces: [
        ["3F-1", "展廳 C：天空展廳", "約 24 × 15 m（約 320 m²）", "全高曲面玻璃朝大武山，屋頂主脊維持約 18 m 原流線造型。"],
        ["3F-2", "屋頂觀景平台", "西側", "眺望雕塑園區與周邊地景。"]
      ],
      green: ["集水綠屋頂（雨水導向生態池）", "東側面向大武山全高曲面玻璃", "西側、北側為集水綠屋頂，雨水沿曲面導向生態雨水池"]
    }
  ];

  var tabsEl = document.getElementById("floorTabs");
  var panel = document.getElementById("floorPanel");

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  floors.forEach(function (f, i) {
    var b = document.createElement("button");
    b.className = "floor-tab";
    b.setAttribute("role", "tab");
    b.id = "tab-" + i;
    b.setAttribute("aria-controls", "floorPanel");
    b.setAttribute("aria-selected", i === 0 ? "true" : "false");
    b.tabIndex = i === 0 ? 0 : -1;
    b.innerHTML = '<span class="ft-code">' + esc(f.tab) + '</span><span class="ft-name">' + esc(f.tabName) + "</span>";
    b.addEventListener("click", function () { renderFloor(i); });
    b.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var n = (i + (e.key === "ArrowRight" ? 1 : -1) + floors.length) % floors.length;
      renderFloor(n);
      tabsEl.children[n].focus();
    });
    tabsEl.appendChild(b);
  });

  function renderFloor(i) {
    var f = floors[i];
    Array.prototype.forEach.call(tabsEl.children, function (t, k) {
      t.setAttribute("aria-selected", k === i ? "true" : "false");
      t.tabIndex = k === i ? 0 : -1;
    });
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", "tab-" + i);
    var base = "assets/plans/" + f.img;
    var title = f.code + " " + f.title;
    panel.innerHTML =
      '<div class="floor-figure">' +
        '<button class="plan-zoom" data-plan="' + base + '.png" data-title="' + esc(title) + '">' +
          '<picture><source srcset="' + base + '.webp" type="image/webp"><img src="' + base + '.png" width="2400" height="1600" alt="' + esc(title) + '"></picture>' +
          '<span class="zoom-hint">點選放大</span>' +
        "</button>" +
      "</div>" +
      '<div class="floor-side">' +
        '<p class="fs-code">' + esc(f.code) + "</p>" +
        "<h3>" + esc(f.title) + "</h3>" +
        '<p class="fs-sub">' + esc(f.sub) + "</p>" +
        '<ul class="spaces">' + f.spaces.map(function (s) {
          return '<li><span class="sp-id">' + esc(s[0]) + '</span><div><span class="sp-name">' + esc(s[1]) + '</span><span class="sp-size">' + esc(s[2]) + '</span><p class="sp-desc">' + esc(s[3]) + "</p></div></li>";
        }).join("") + "</ul>" +
        '<div class="floor-green"><h4>設計重點</h4><ul>' + f.green.map(function (g) { return "<li>" + esc(g) + "</li>"; }).join("") + "</ul></div>" +
      "</div>";
    bindPlanZoom(panel);
  }
  renderFloor(0);
  bindPlanZoom(document);

  /* ---------- 3D 模型 ---------- */
  var mvEl = document.getElementById("mv");
  var presetBtns = document.querySelectorAll(".view-presets button");
  presetBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      mvEl.cameraOrbit = btn.getAttribute("data-orbit");
      presetBtns.forEach(function (b) { b.classList.toggle("is-active", b === btn); });
    });
  });
  var rotateBtn = document.getElementById("rotateBtn");
  rotateBtn.addEventListener("click", function () {
    var on = rotateBtn.getAttribute("aria-pressed") !== "true";
    rotateBtn.setAttribute("aria-pressed", String(on));
    rotateBtn.textContent = on ? "自動旋轉：開" : "自動旋轉：關";
    if (on) { mvEl.setAttribute("auto-rotate", ""); mvEl.setAttribute("rotation-per-second", "8deg"); }
    else mvEl.removeAttribute("auto-rotate");
  });
  document.getElementById("resetBtn").addEventListener("click", function () {
    presetBtns[0].click();
    mvEl.cameraTarget = "auto auto auto";
    mvEl.fieldOfView = "auto";
  });
  mvEl.addEventListener("camera-change", function (e) {
    if (e.detail && e.detail.source === "user-interaction") {
      presetBtns.forEach(function (b) { b.classList.remove("is-active"); });
    }
  });
})();
