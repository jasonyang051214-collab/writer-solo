// src/game_solo.js - 霧都日報 單機核心引擎
// 規格：每日 3 格行動（圓角小方塊）、雙環純白圓幣、天氣極簡圖示、看報免扣時段、短稿/大稿分流、紙墨底部彈窗

const MAX_TIME_SLOTS = 3;

const WEATHER_SVGS = {
  // 實心雲 ＋ 下方三排水平斷續霧線（對應你第 1 張圖：濃霧）
  "濃霧": `<svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path d="M6.5 13h11a3.5 3.5 0 0 0 .4-6.98A5.002 5.002 0 0 0 8.2 5.2 4 4 0 0 0 6.5 13Z" fill="currentColor"/>
    <path d="M5 16h3M11 16h8M4 18.8h7M14 18.8h4M7 21.5h6M16 21.5h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  // 實心雲 ＋ 下方四道斜向短雨絲（對應你第 2 張圖：薄霧微雨）
  "薄霧": `<svg width="16" height="16" viewBox="0 0 24 19" fill="none">
    <path d="M6.5 13.5h11a3.5 3.5 0 0 0 .4-6.98A5.002 5.002 0 0 0 8.2 5.7 4 4 0 0 0 6.5 13.5Z" fill="currentColor"/>
    <path d="M7 16.2l-1 2.4M12 16.2l-1 2.4M17 16.2l-1 2.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  // 單朵實心雲（對應你第 3 張圖：陰晴微霧）
  "微霧": `<svg width="16" height="16" viewBox="0 0 24 20" fill="none">
    <path d="M6.5 16.5h11a3.5 3.5 0 0 0 .4-6.98A5.002 5.002 0 0 0 8.2 8.7 4 4 0 0 0 6.5 16.5Z" fill="currentColor"/>
  </svg>`,

  // 實心雲 ＋ 下方四道斜向短雨絲（對應你第 2 張圖：薄霧微雨）
  "夜雨": `<svg width="16" height="16" viewBox="0 0 24 19" fill="none">
    <path d="M6.5 13.5h11a3.5 3.5 0 0 0 .4-6.98A5.002 5.002 0 0 0 8.2 5.7 4 4 0 0 0 6.5 13.5Z" fill="currentColor"/>
    <path d="M7 16.2l-1 2.4M12 16.2l-1 2.4M17 16.2l-1 2.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`
};

let currentNews = null;
let currentCollectionFilter = "all";
let currentRightSubtab = "city";
let isTransitioningDay = false;

// ==================== 視覺小元件：雙環純白小圓幣 & 圓角小方塊行動格 ====================

function coinHTML(amount) {
  return `<span class="inline-flex items-center gap-1.5 text-[#f5f0e6] font-semibold"><span class="coin-ring-icon" aria-hidden="true"></span><span>${amount}</span></span>`;
}

// 渲染頂欄中央 3 顆圓角小方塊行動格
function renderSquareSlotsBar(totalSlots, filledSlots) {
  let squares = "";
  for (let i = 0; i < totalSlots; i++) {
    const isFilled = i < filledSlots;
    squares += `<span class="time-sq ${isFilled ? "active" : "used"}"></span>`;
  }
  return squares;
}

// 行動或地點卡片上的小型圓角方塊消耗標示
function hexCostBadge(cost = 1) {
  return `<span class="inline-flex items-center gap-1.5 text-[10px] text-white/95"><span class="time-sq active" style="width:6.5px;height:6.5px;"></span><span>${cost}格</span></span>`;
}

// ==================== 紙墨底部彈窗控制（取代所有原生 alert / confirm） ====================

function openInkSheet({ kicker = "", title = "", bodyHTML = "", footerHTML = "" }) {
  const overlay = document.getElementById("ink-sheet-overlay");
  const kickerEl = document.getElementById("ink-sheet-kicker");
  const titleEl = document.getElementById("ink-sheet-title");
  const bodyEl = document.getElementById("ink-sheet-body");
  const footerEl = document.getElementById("ink-sheet-footer");
  if (!overlay) return;

  kickerEl.innerText = kicker;
  titleEl.innerText = title;
  bodyEl.innerHTML = bodyHTML;
  footerEl.innerHTML = footerHTML || `
    <button onclick="closeInkSheet()" class="w-full py-2 rounded bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-700 text-xs cursor-pointer">
      收起紙箋
    </button>
  `;
  overlay.classList.add("open");
}

function closeInkSheet() {
  const overlay = document.getElementById("ink-sheet-overlay");
  if (overlay) overlay.classList.remove("open");
}

function handleSheetBackdropClick(e) {
  if (e.target && e.target.id === "ink-sheet-overlay") {
    closeInkSheet();
  }
}

// ==================== 初始化與資料同步 ====================

function initSoloGame() {
  if (!Number.isFinite(state.timeSlots)) {
    state.timeSlots = MAX_TIME_SLOTS;
  }
  syncCurrentNews();
  renderAllUI();
}

function syncCurrentNews() {
  if (typeof NEWS_POOL === "undefined" || !Array.isArray(NEWS_POOL) || NEWS_POOL.length === 0) return;
  const idx = (state.activeCaseIndex || 0) % NEWS_POOL.length;
  currentNews = NEWS_POOL[idx];
  if (Array.isArray(currentNews.stages) && (state.activeCaseStage || 0) >= currentNews.stages.length) {
    state.activeCaseStage = currentNews.stages.length - 1;
  }
}

function getTodayWeather() {
  if (window.currentWeatherState && window.currentWeatherState.name) {
    return window.currentWeatherState;
  }
  if (state && state.weather && state.weather.name) {
    return state.weather;
  }
  if (typeof WEATHER_POOL !== "undefined" && Array.isArray(WEATHER_POOL) && WEATHER_POOL.length > 0) {
    return WEATHER_POOL.find((w) => w.id === state.weatherId) || WEATHER_POOL[0];
  }
  return { name: "濃霧無雨", shortName: "濃霧", desc: "河面飄著一層灰白濃霧。" };
}

function consumeTimeSlots(cost, actionLabel = "這件事") {
  if (isTransitioningDay) return false;
  if (state.timeSlots < cost) {
    openInkSheet({
      kicker: "時辰已盡",
      title: "今日剩餘行動格不足",
      bodyHTML: `<p>進行「${actionLabel}」需要 ${hexCostBadge(cost)}，但今日行動格已耗盡。點右上角「歇息」進入明日吧。</p>`
    });
    return false;
  }
  state.timeSlots = Math.max(0, state.timeSlots - cost);
  saveWriterState(state);
  renderAllUI();
  return true;
}

// ==================== 全局介面渲染 ====================

function renderAllUI() {
  syncCurrentNews();

  const dayEl = document.getElementById("ui-day");
  const weatherIconEl = document.getElementById("ui-weather-icon");
  const slotsBarEl = document.getElementById("top-time-slots");
  const moneyEl = document.getElementById("ui-money");
  const artEl = document.getElementById("ui-articles");
  const countEl = document.getElementById("ui-item-count");

  if (dayEl) dayEl.innerText = state.day;

  if (weatherIconEl) {
    const w = getTodayWeather();
    const key = w.shortName || (w.name ? w.name.slice(0, 2) : "濃霧");
    weatherIconEl.innerHTML = WEATHER_SVGS[key] || WEATHER_SVGS["濃霧"];
    weatherIconEl.title = `天氣：${w.name || key}（點擊望向窗外）`;
  }

  if (slotsBarEl) slotsBarEl.innerHTML = renderSquareSlotsBar(MAX_TIME_SLOTS, state.timeSlots);
  if (moneyEl) moneyEl.innerText = state.money;
  if (artEl) artEl.innerText = state.articlesWritten;
  if (countEl) countEl.innerText = state.collectedItems.length;

  const newsTag = document.getElementById("newspaper-tag");
  if (newsTag) {
    newsTag.innerHTML = state.readNewsToday ? "晨報" : `晨報 <span class="text-amber-400">●</span>`;
    newsTag.classList.toggle("has-alert-glow", !state.readNewsToday);
  }

  const envTag = document.getElementById("envelope-tag");
  if (envTag) {
    envTag.innerHTML = state.unreadLetterId ? `新信箋 <span class="text-amber-300">✦</span>` : "信箋";
    envTag.classList.toggle("has-alert-glow", Boolean(state.unreadLetterId));
  }

  const unwrittenCount = state.collectedItems.filter((c) => !c.written).length;
  const penTag = document.getElementById("pen-tag");
  if (penTag) {
    penTag.innerHTML = unwrittenCount > 0 ? `撰稿 (${unwrittenCount})` : "撰稿";
    penTag.classList.toggle("has-alert-glow", unwrittenCount > 0 && state.timeSlots > 0);
  }

  const hintEl = document.getElementById("desk-hint-text");
  if (hintEl) {
    if (state.unreadLetterId) {
      hintEl.innerText = "門縫下似乎壓著一封新信箋（點桌右火漆信封）";
    } else if (!state.readNewsToday) {
      hintEl.innerText = "今晨的《霧都日報》已攤在桌上（看報免扣行動格）";
    } else if (unwrittenCount > 0) {
      hintEl.innerText = `手邊有 ${unwrittenCount} 件未成稿舊物，點沾水筆可寫專題大稿`;
    } else if (state.timeSlots === 0) {
      hintEl.innerText = "夜色已深，點右上角「歇息」進入次日";
    } else {
      hintEl.innerText = "點桌上物件互動，或往右滑前往霧城街區";
    }
  }

  renderCollectionUI();
  renderCityAndShopUI();
}

// ==================== 書桌物件互動（中頁） ====================

function inspectWindowWeather() {
  const box = document.getElementById("window-whisper");
  if (!box) return;
  const weather = getTodayWeather();
  const desc = weather.desc || "窗外霧氣沉沉，遠處泰晤士河的輪船汽笛隱約傳來。";
  box.innerHTML = `<div class="text-amber-300 font-bold mb-0.5">【${weather.name}】</div><div>${desc}</div>`;
  box.classList.add("show");
  if (whisperTimer) clearTimeout(whisperTimer);
  whisperTimer = setTimeout(() => {
    box.classList.remove("show");
  }, 3200);
}

function openNewspaperSheet() {
  syncCurrentNews();
  state.readNewsToday = true;
  saveWriterState(state);
  renderAllUI();

  if (!currentNews) return;
  const stageIdx = state.activeCaseStage || 0;
  const stageText = currentNews.stages[stageIdx] || currentNews.stages[0];

  openInkSheet({
    kicker: `FOG CITY CHRONICLE · 第 ${stageIdx + 1}/${currentNews.stages.length} 日（看報免扣時段）`,
    title: currentNews.title,
    bodyHTML: `
      <div class="inline-block px-2 py-0.5 rounded bg-amber-950/80 border border-amber-800/60 text-amber-300 text-[11px]">
        ${currentNews.tag}
      </div>
      <p class="text-stone-200 leading-relaxed pt-1">${stageText}</p>
      <div class="p-2.5 rounded bg-black/45 border border-stone-800 text-[11px] text-amber-300/95">
        <span class="text-stone-400">線索痕跡：</span>${currentNews.clue}
      </div>
    `,
    footerHTML: `
      <button onclick="closeInkSheet()" class="w-full py-2 rounded bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs cursor-pointer">
        折好報紙，壓回桌角
      </button>
    `
  });
}

function openNotebookSheet() {
  syncCurrentNews();
  const unwrittenItems = state.collectedItems
    .map((c) => ITEMS_POOL.find((it) => it.id === c.id))
    .filter(Boolean);

  const clueBlock = currentNews
    ? `
      <div class="p-2.5 rounded bg-black/45 border border-stone-800 space-y-1">
        <div class="text-[11px] text-amber-400 font-bold">目前追蹤版面：${currentNews.title}</div>
        <div class="text-[11px] text-stone-300">關鍵氣味與痕跡：${currentNews.clue}</div>
      </div>
    `
    : `<p class="text-stone-500 italic">今日尚無記錄在案的報紙線索。</p>`;

  const collectedBlock = unwrittenItems.length === 0
    ? `<p class="text-stone-500 italic text-[11px]">手邊尚未帶回任何舊物線索。</p>`
    : unwrittenItems.map((it) => `
        <div class="p-2 rounded bg-black/35 border border-stone-800/90 space-y-0.5">
          <div class="text-amber-200 font-bold text-[11px]">${it.name}</div>
          <div class="text-stone-400 text-[11px]">${it.hint}</div>
        </div>
      `).join("");

  openInkSheet({
    kicker: "FIELD NOTEBOOK · 隨身手記",
    title: "線索與調查備忘",
    bodyHTML: `
      <div class="space-y-2">
        <div class="text-[11px] text-stone-400 font-bold">一、當期報紙摘要</div>
        ${clueBlock}
        <div class="text-[11px] text-stone-400 font-bold pt-1">二、手邊實物線索（${unwrittenItems.length} 件）</div>
        <div class="space-y-1.5">${collectedBlock}</div>
      </div>
    `
  });
}

function openLettersSheet() {
  if (state.unreadLetterId && typeof LETTERS_POOL !== "undefined") {
    const letter = LETTERS_POOL.find((l) => l.id === state.unreadLetterId);
    state.unreadLetterId = null;
    if (letter) {
      let bonusLine = "";
      if (letter.effect === "extra_money" && letter.amount > 0) {
        state.money += letter.amount;
        bonusLine = `<div class="p-2 rounded bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 text-[11px]">隨信附帶潤筆補貼：+${coinHTML(letter.amount)}</div>`;
      }
      state.receivedLetters.unshift({
        day: state.day,
        sender: letter.sender,
        subject: letter.subject,
        body: letter.body
      });
      saveWriterState(state);
      renderAllUI();

      openInkSheet({
        kicker: "UNDER THE DOOR · 新拆信箋",
        title: letter.subject,
        bodyHTML: `
          <div class="text-[11px] text-amber-400">寄件人：${letter.sender}</div>
          <p class="text-stone-200 leading-relaxed pt-1">${letter.body}</p>
          ${bonusLine}
        `
      });
      return;
    }
  }

  const archiveHTML = state.receivedLetters.length === 0
    ? `<p class="text-stone-500 italic py-4 text-center">門縫下沒有新信封，舊信匣也還空著。</p>`
    : state.receivedLetters.map((l) => `
        <div class="p-2.5 rounded bg-black/40 border border-stone-800 space-y-1">
          <div class="flex justify-between text-[11px]">
            <span class="text-amber-300 font-bold">${l.subject}</span>
            <span class="text-stone-500">第 ${l.day} 天</span>
          </div>
          <div class="text-[10px] text-stone-400">${l.sender}</div>
          <p class="text-[11px] text-stone-300 pt-0.5">${l.body}</p>
        </div>
      `).join("");

  openInkSheet({
    kicker: "CORRESPONDENCE · 信件匣",
    title: "門縫來信紀錄",
    bodyHTML: `<div class="space-y-2">${archiveHTML}</div>`
  });
}

function openWritingSheet() {
  const canAffordSlot = state.timeSlots >= 1;
  const casualDisabled = !canAffordSlot || state.wroteCasualToday;

  const unwrittenEntries = state.collectedItems.filter((c) => !c.written);
  const featureListHTML = unwrittenEntries.length === 0
    ? `<p class="text-[11px] text-stone-500 italic p-2.5 rounded bg-black/35 border border-stone-800/80">手邊暫無新帶回的舊物素材。往右滑前往霧城街區帶回物件後，即可在此撰寫調查大稿。</p>`
    : unwrittenEntries.map((entry) => {
        const item = ITEMS_POOL.find((it) => it.id === entry.id);
        if (!item) return "";
        return `
          <div class="p-2.5 rounded bg-black/45 border border-stone-800 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-amber-200 font-bold">${item.name}</span>
              ${hexCostBadge(1)}
            </div>
            <p class="text-[11px] text-stone-400">${item.hint}</p>
            <div class="grid grid-cols-2 gap-2 pt-0.5">
              <button onclick="publishFeatureArticle('${item.id}', 'normal')" ${!canAffordSlot ? "disabled" : ""}
                class="py-1.5 px-2 rounded bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-stone-200 border border-stone-700 text-[11px] cursor-pointer">
                市井奇聞稿 (+${coinHTML(item.value)})
              </button>
              <button onclick="publishFeatureArticle('${item.id}', 'deep')" ${!canAffordSlot ? "disabled" : ""}
                class="py-1.5 px-2 rounded bg-amber-900/60 hover:bg-amber-800/80 disabled:opacity-40 text-amber-200 border border-amber-700/70 text-[11px] cursor-pointer">
                深挖案件專題
              </button>
            </div>
          </div>
        `;
      }).join("");

  openInkSheet({
    kicker: "WRITING DESK · 伏案撰稿",
    title: "選擇今日撰寫的稿件",
    bodyHTML: `
      <div class="space-y-3">
        <div class="p-3 rounded bg-black/45 border border-stone-800 space-y-2">
          <div class="flex justify-between items-center">
            <span class="font-bold text-amber-100">市井短稿（每日限 1 篇）</span>
            <div class="flex items-center gap-2">
              ${hexCostBadge(1)}
              <span class="text-xs font-bold">+${coinHTML(2)}</span>
            </div>
          </div>
          <p class="text-[11px] text-stone-400">記錄街頭見聞與天氣隨筆，換取穩定的基本生活費。</p>
          <button onclick="writeCasualArticle()" ${casualDisabled ? "disabled" : ""}
            class="w-full py-2 rounded ${casualDisabled ? "bg-stone-900 text-stone-500 border-stone-800" : "bg-amber-800/90 hover:bg-amber-700 text-stone-950 font-bold border-amber-400"} border text-xs cursor-pointer">
            ${state.wroteCasualToday ? "今日短稿已交稿" : "提筆寫短稿"}
          </button>
        </div>

        <div class="space-y-1.5">
          <div class="flex justify-between items-center text-[11px] text-stone-400">
            <span class="font-bold">調查專題大稿（依帶回證物撰寫）</span>
            <span>對中當期案件可獲額外稿酬</span>
          </div>
          ${featureListHTML}
        </div>
      </div>
    `
  });
}

function writeCasualArticle() {
  if (state.wroteCasualToday) return;
  if (!consumeTimeSlots(1, "撰寫市井短稿")) return;

  state.wroteCasualToday = true;
  state.money += 2;
  state.articlesWritten += 1;
  saveWriterState(state);
  renderAllUI();

  openInkSheet({
    kicker: "ARTICLE PUBLISHED · 已交稿",
    title: "市井短稿送抵編輯部",
    bodyHTML: `<p>你在微光下寫完一篇霧城街巷隨筆，編輯部支付了 ${coinHTML(2)} 稿費。</p>`
  });
}

function publishFeatureArticle(itemId, angle) {
  const entry = state.collectedItems.find((c) => c.id === itemId && !c.written);
  const item = ITEMS_POOL.find((it) => it.id === itemId);
  if (!entry || !item) return;
  if (!consumeTimeSlots(1, "撰寫專題大稿")) return;

  const matchesCurrentCase = currentNews && item.caseId === currentNews.id;
  let reward = item.value;
  let comment = "";

  if (angle === "deep") {
    if (matchesCurrentCase) {
      reward = item.value + 4;
      comment = `稿件精準切中《${currentNews.title}》的隱秘線索，主編破例追加了頭版獎金！`;
    } else {
      reward = Math.max(2, item.value - 1);
      comment = "你試圖將這件舊物往近期大案上靠攏，但證據略顯牽強，編輯部刪減了部分篇幅。";
    }
  } else {
    comment = "你以冷靜克制的筆調寫出這件舊物的來歷，順利刊登於社會副刊。";
  }

  entry.written = true;
  entry.angleLabel = angle === "deep" ? "案件專題" : "市井奇聞";
  entry.earned = reward;
  state.money += reward;
  state.articlesWritten += 1;
  saveWriterState(state);
  renderAllUI();

  openInkSheet({
    kicker: "FEATURE PUBLISHED · 專題刊出",
    title: `《關於「${item.name}」的調查手記》`,
    bodyHTML: `
      <p>${comment}</p>
      <div class="p-2.5 rounded bg-black/45 border border-stone-800 flex justify-between items-center">
        <span class="text-stone-400">實收稿酬</span>
        <span class="font-bold text-sm">+${coinHTML(reward)}</span>
      </div>
    `
  });
}

// ==================== 右頁：霧城街區與東區走私行 ====================

function switchRightSubtab(tab) {
  currentRightSubtab = tab === "smuggle" ? "smuggle" : "city";
  renderCityAndShopUI();
}

function renderCityAndShopUI() {
  const cityBtn = document.getElementById("right-subtab-city");
  const smuggleBtn = document.getElementById("right-subtab-smuggle");
  const cityView = document.getElementById("right-view-city");
  const smuggleView = document.getElementById("right-view-smuggle");
  if (!cityView || !smuggleView) return;

  if (currentRightSubtab === "city") {
    cityBtn.className = "px-2.5 py-1 rounded bg-amber-800/85 text-stone-950 font-bold text-xs cursor-pointer";
    smuggleBtn.className = "px-2.5 py-1 rounded bg-black/40 text-stone-300 border border-stone-800 text-xs cursor-pointer";
    cityView.classList.remove("hidden");
    smuggleView.classList.add("hidden");
  } else {
    smuggleBtn.className = "px-2.5 py-1 rounded bg-amber-800/85 text-stone-950 font-bold text-xs cursor-pointer";
    cityBtn.className = "px-2.5 py-1 rounded bg-black/40 text-stone-300 border border-stone-800 text-xs cursor-pointer";
    smuggleView.classList.remove("hidden");
    cityView.classList.add("hidden");
  }

  if (typeof LOCATIONS_POOL !== "undefined") {
    cityView.innerHTML = LOCATIONS_POOL.map((loc) => {
      const canTime = state.timeSlots >= 1;
      const canMoney = state.money >= loc.fare;
      const canGo = canTime && canMoney;
      const fareText = loc.fare === 0 ? `<span class="text-stone-400">步行免費</span>` : `車資 ${coinHTML(loc.fare)}`;

      return `
        <button onclick="travelToLocation('${loc.id}')" ${!canGo ? "disabled" : ""}
          class="w-full text-left p-2.5 rounded border transition ${
            canGo
              ? "bg-black/45 hover:bg-stone-900/90 border-stone-800 hover:border-amber-700/70 cursor-pointer"
              : "bg-black/25 border-stone-900 opacity-45 cursor-not-allowed"
          }">
          <div class="flex justify-between items-center gap-2">
            <span class="font-bold text-amber-200">${loc.name} <span class="text-[10px] text-stone-500 font-normal">[${loc.tier}]</span></span>
            <div class="flex items-center gap-2 shrink-0">
              ${hexCostBadge(1)}
              <span class="text-[11px]">${fareText}</span>
            </div>
          </div>
          <p class="text-[11px] text-stone-400 mt-1 leading-relaxed">${loc.desc}</p>
        </button>
      `;
    }).join("");
  }

  if (typeof SMUGGLER_SHOP_POOL !== "undefined") {
    smuggleView.innerHTML = `
      <p class="text-[11px] text-stone-400 pb-1">無數值加成，僅為出租屋書桌增添一點舊時代的體面。</p>
      ${SMUGGLER_SHOP_POOL.map((dec) => {
        const owned = state.unlockedDecor.includes(dec.id);
        const canBuy = !owned && state.money >= dec.cost;
        return `
          <div class="p-2.5 rounded bg-black/45 border border-stone-800 space-y-1.5">
            <div class="flex justify-between items-center">
              <span class="font-bold text-amber-100">${dec.name}</span>
              <span class="text-xs font-bold">${coinHTML(dec.cost)}</span>
            </div>
            <p class="text-[11px] text-stone-400 leading-relaxed">${dec.desc}</p>
            <button onclick="buySmugglerDecor('${dec.id}')" ${!canBuy ? "disabled" : ""}
              class="w-full py-1.5 rounded text-[11px] border ${
                owned
                  ? "bg-stone-900 text-stone-500 border-stone-800"
                  : canBuy
                    ? "bg-amber-900/60 hover:bg-amber-800 text-amber-200 border-amber-700 cursor-pointer"
                    : "bg-stone-900/60 text-stone-600 border-stone-800 cursor-not-allowed"
              }">
              ${owned ? "已擺上書桌" : "買下並帶回書桌"}
            </button>
          </div>
        `;
      }).join("")}
    `;
  }
}

function travelToLocation(locId) {
  const loc = LOCATIONS_POOL.find((l) => l.id === locId);
  if (!loc) return;
  if (state.money < loc.fare) {
    openInkSheet({
      kicker: "CARRIAGE FARE · 車資不足",
      title: "口袋裡的先令不夠付車資",
      bodyHTML: `<p>前往「${loc.name}」需要車資 ${coinHTML(loc.fare)}，先回書桌寫篇短稿湊點零錢吧。</p>`
    });
    return;
  }
  if (!consumeTimeSlots(1, `前往${loc.name}`)) return;

  state.money -= loc.fare;

  let encounterHTML = "";
  if (typeof ENCOUNTERS_POOL !== "undefined" && Math.random() < 0.35) {
    const enc = ENCOUNTERS_POOL[Math.floor(Math.random() * ENCOUNTERS_POOL.length)];
    if (enc.effect === "find_coin") {
      state.money += 1;
      encounterHTML = `
        <div class="p-2.5 rounded bg-amber-950/35 border border-amber-800/50 text-[11px] space-y-0.5">
          <div class="text-amber-300 font-bold">途中偶遇 · ${enc.speaker}</div>
          <div class="text-stone-300">${enc.text}（撿到 +${coinHTML(1)}）</div>
        </div>
      `;
    } else {
      encounterHTML = `
        <div class="p-2.5 rounded bg-black/50 border border-stone-800 text-[11px] space-y-0.5">
          <div class="text-amber-300 font-bold">途中偶遇 · ${enc.speaker}</div>
          <div class="text-stone-300">${enc.text}</div>
        </div>
      `;
    }
  }

  saveWriterState(state);
  renderAllUI();

  const localItems = ITEMS_POOL.filter((it) => it.locationId === loc.id);
  const otherItems = ITEMS_POOL.filter((it) => it.locationId !== loc.id).sort(() => Math.random() - 0.5);
  const stallItems = [...localItems, ...otherItems].slice(0, 3).sort(() => Math.random() - 0.5);

  const rumorBlock = loc.actionType === "tavern" && currentNews
    ? `<div class="p-2.5 rounded bg-black/45 border border-stone-800 text-[11px] text-stone-300">
         <span class="text-amber-400 font-bold">酒客低語：</span>「最近別隨便碰跟『${currentNews.clue.split("、")[0]}』扯上關係的舊貨……」
       </div>`
    : "";

  const itemsHTML = stallItems.map((it) => {
    const owned = state.collectedItems.some((c) => c.id === it.id);
    const canAfford = !owned && state.money >= it.cost;
    return `
      <div class="p-2.5 rounded bg-black/45 border border-stone-800 space-y-1.5">
        <div class="flex justify-between items-center">
          <span class="font-bold text-amber-100">${it.name}</span>
          <span class="font-bold text-xs">${coinHTML(it.cost)}</span>
        </div>
        <p class="text-[11px] text-stone-400 leading-relaxed">${it.hint}</p>
        <button onclick="buyMarketItem('${it.id}')" ${!canAfford ? "disabled" : ""}
          class="w-full py-1.5 rounded text-[11px] border ${
            owned
              ? "bg-stone-900 text-stone-500 border-stone-800"
              : canAfford
                ? "bg-amber-800/90 hover:bg-amber-700 text-stone-950 font-bold border-amber-400 cursor-pointer"
                : "bg-stone-900/60 text-stone-600 border-stone-800 cursor-not-allowed"
          }">
          ${owned ? "已收入書架" : `買下帶回書桌 (${coinHTML(it.cost)})`}
        </button>
      </div>
    `;
  }).join("");

  openInkSheet({
    kicker: `MISTBOROUGH · ${loc.tier}程街區`,
    title: loc.name,
    bodyHTML: `
      ${encounterHTML}
      ${rumorBlock}
      <div class="text-[11px] text-stone-400">油布攤上擺著幾件沾著霧氣的舊物：</div>
      <div class="space-y-2">${itemsHTML}</div>
    `,
    footerHTML: `
      <button onclick="closeInkSheet(); goSlide(1);" class="w-full py-2 rounded bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs cursor-pointer">
        裹緊風衣返回書桌
      </button>
    `
  });
}

function buyMarketItem(itemId) {
  const item = ITEMS_POOL.find((it) => it.id === itemId);
  if (!item) return;
  if (state.collectedItems.some((c) => c.id === item.id)) return;
  if (state.money < item.cost) return;

  state.money -= item.cost;
  state.collectedItems.push({
    id: item.id,
    dayFound: state.day,
    written: false,
    angleLabel: "",
    earned: 0
  });
  saveWriterState(state);
  renderAllUI();

  openInkSheet({
    kicker: "CURIO ACQUIRED · 收入風衣口袋",
    title: item.name,
    bodyHTML: `
      <p class="italic text-stone-300">「${item.story}」</p>
      <p class="text-[11px] text-amber-300/90">已帶回出租屋書桌。回到中頁點擊「沾水筆」即可將它寫成調查大稿。</p>
    `,
    footerHTML: `
      <button onclick="closeInkSheet(); goSlide(1);" class="w-full py-2 rounded bg-amber-800/90 hover:bg-amber-700 text-stone-950 font-bold border-amber-400 text-xs cursor-pointer">
        回到書桌準備撰稿
      </button>
    `
  });
}

function buySmugglerDecor(decorId) {
  const dec = SMUGGLER_SHOP_POOL.find((d) => d.id === decorId);
  if (!dec || state.unlockedDecor.includes(dec.id) || state.money < dec.cost) return;

  state.money -= dec.cost;
  state.unlockedDecor.push(dec.id);
  saveWriterState(state);
  renderAllUI();

  openInkSheet({
    kicker: "SMUGGLER'S PARCEL · 走私行舊物",
    title: dec.name,
    bodyHTML: `<p>${dec.desc}</p>`
  });
}

// ==================== 左頁：收藏與檔案 ====================

function setCollectionFilter(filter) {
  currentCollectionFilter = filter;
  const bar = document.getElementById("collection-filter-bar");
  if (bar) {
    bar.querySelectorAll("button").forEach((btn) => {
      const active = btn.getAttribute("data-filter") === filter;
      btn.className = active
        ? "px-2 py-1 rounded bg-amber-900/50 text-amber-200 border border-amber-700/70 cursor-pointer"
        : "px-2 py-1 rounded bg-black/40 text-stone-400 border border-stone-800 cursor-pointer";
    });
  }
  renderCollectionUI();
}

function renderCollectionUI() {
  const list = document.getElementById("collection-list");
  if (list) {
    const entries = state.collectedItems
      .map((entry) => ({ entry, item: ITEMS_POOL.find((it) => it.id === entry.id) }))
      .filter(({ item }) => item && (currentCollectionFilter === "all" || item.category === currentCollectionFilter));

    if (entries.length === 0) {
      list.innerHTML = `<p class="text-stone-500 italic py-6 text-center">此分類下還沒有任何收錄。</p>`;
    } else {
      list.innerHTML = entries.map(({ entry, item }) => {
        const hasEcho = currentNews && item.caseId === currentNews.id && (state.activeCaseStage || 0) > 0 && item.nightEcho;
        const statusTag = entry.written
          ? `<span class="text-[10px] text-emerald-400/90">已刊稿</span>`
          : `<span class="text-[10px] text-amber-400">待撰稿</span>`;

        return `
          <div onclick="inspectCollectedItem('${item.id}')" class="p-2.5 rounded bg-black/45 hover:bg-stone-900/80 border border-stone-800 space-y-1 cursor-pointer transition">
            <div class="flex justify-between items-center">
              <span class="text-amber-200 font-bold">${item.name}</span>
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] px-1.5 py-0.2 rounded bg-stone-900 text-stone-400 border border-stone-700">${item.category}</span>
                ${statusTag}
              </div>
            </div>
            <div class="text-[11px] text-stone-400 leading-relaxed">${item.story}</div>
            ${hasEcho ? `<div class="text-[11px] text-amber-300/95 pt-1 border-t border-amber-900/35">✦ ${item.nightEcho}</div>` : ""}
          </div>
        `;
      }).join("");
    }
  }

  const loanEl = document.getElementById("ui-loan-status");
  if (loanEl) {
    loanEl.innerHTML = state.usedAuntLoan
      ? `<span class="text-stone-500">嬸嬸求援：已用罄（限 1 次）</span>`
      : `<button onclick="promptAuntLoan()" class="text-amber-400 hover:text-amber-300 underline cursor-pointer inline-flex items-center gap-1">向遠方嬸嬸求援 (+${coinHTML(10)})</button>`;
  }
}

function inspectCollectedItem(itemId) {
  const entry = state.collectedItems.find((c) => c.id === itemId);
  const item = ITEMS_POOL.find((it) => it.id === itemId);
  if (!entry || !item) return;

  openInkSheet({
    kicker: `ARCHIVE · ${item.category} · 第 ${entry.dayFound} 天收錄`,
    title: item.name,
    bodyHTML: `
      <p class="text-stone-200 leading-relaxed">${item.story}</p>
      <div class="p-2.5 rounded bg-black/45 border border-stone-800 text-[11px] text-stone-400">
        物證特徵：${item.hint}
      </div>
      ${item.nightEcho ? `<div class="text-[11px] text-amber-300/90">深夜異動紀錄：${item.nightEcho}</div>` : ""}
    `
  });
}

function promptAuntLoan() {
  if (state.usedAuntLoan) return;
  openInkSheet({
    kicker: "FAMILY LETTER · 緊急求援",
    title: "向遠方的嬸嬸借錢",
    bodyHTML: `<p>整趟霧城寫作生涯中，嬸嬸只會接濟你這一次（+${coinHTML(10)}）。確定要寄出這封求助信嗎？</p>`,
    footerHTML: `
      <button onclick="confirmAuntLoan()" class="w-full py-2 rounded bg-amber-800/90 hover:bg-amber-700 text-stone-950 font-bold border border-amber-400 text-xs cursor-pointer">
        寄出求助信 (+${coinHTML(10)})
      </button>
      <button onclick="closeInkSheet()" class="w-full py-2 rounded bg-stone-900 text-stone-300 border border-stone-700 text-xs cursor-pointer">
        再撐一撐
      </button>
    `
  });
}

function confirmAuntLoan() {
  if (state.usedAuntLoan) return;
  state.usedAuntLoan = true;
  state.money += 10;
  saveWriterState(state);
  renderAllUI();
  openInkSheet({
    kicker: "REMITTANCE · 匯款抵達",
    title: "嬸嬸的回信",
    bodyHTML: `<p>信差送來一只泛黃的信封，裡面夾著 ${coinHTML(10)} 與一張簡短便條：「省著點花。」</p>`
  });
}

function promptResetSave() {
  openInkSheet({
    kicker: "ARCHIVE RESET · 重設進度",
    title: "確定要清空目前存檔嗎？",
    bodyHTML: `<p>這將清除目前的天數、先令與書架上的所有收藏品，回到第 1 天清晨。</p>`,
    footerHTML: `
      <button onclick="confirmResetSave()" class="w-full py-2 rounded bg-red-900/80 hover:bg-red-800 text-red-100 border border-red-600 text-xs cursor-pointer">
        確定重設存檔
      </button>
      <button onclick="closeInkSheet()" class="w-full py-2 rounded bg-stone-900 text-stone-300 border border-stone-700 text-xs cursor-pointer">
        取消
      </button>
    `
  });
}

function confirmResetSave() {
  clearWriterSave();
  state = loadWriterSave();
  closeInkSheet();
  initSoloGame();
  goSlide(1);
}

// ==================== 換日結算與三段過場 ====================

function promptAdvanceNextDay() {
  if (isTransitioningDay) return;

  if (state.money <= 0 && state.usedAuntLoan) {
    openInkSheet({
      kicker: "EPILOGUE · 霧城落幕",
      title: "煤油耗盡，抽屜已空",
      bodyHTML: `
        <p>你已無力支付今晚的房租與煤油費。你在霧城獨自撐過了 <b>${state.day}</b> 天，留下 <b>${state.articlesWritten}</b> 篇刊出稿件與 <b>${state.collectedItems.length}</b> 件舊物。</p>
      `,
      footerHTML: `
        <button onclick="confirmResetSave()" class="w-full py-2 rounded bg-amber-800/90 hover:bg-amber-700 text-stone-950 font-bold border border-amber-400 text-xs cursor-pointer">
          重新踏入霧城（第 1 天）
        </button>
      `
    });
    return;
  }

  const remainingNote = state.timeSlots > 0
    ? `<p class="text-amber-300/90 text-[11px]">今日尚餘 ${state.timeSlots} 格行動點未用完。</p>`
    : "";

  openInkSheet({
    kicker: "END OF DAY · 吹熄油燈",
    title: `結束第 ${state.day} 天，進入次日？`,
    bodyHTML: `
      <p>過夜將扣除基本房租與煤油開銷 ${coinHTML(1)}，並推進明日晨報進展。</p>
      ${remainingNote}
    `,
    footerHTML: `
      <button onclick="closeInkSheet(); executeAdvanceNextDay();" class="w-full py-2 rounded bg-amber-800/90 hover:bg-amber-700 text-stone-950 font-bold border border-amber-400 text-xs cursor-pointer">
        熄燈入睡（-${coinHTML(1)}）
      </button>
      <button onclick="closeInkSheet()" class="w-full py-2 rounded bg-stone-900 text-stone-300 border border-stone-700 text-xs cursor-pointer">
        再待一會兒
      </button>
    `
  });
}

function executeAdvanceNextDay() {
  if (isTransitioningDay) return;
  isTransitioningDay = true;

  const usedSlots = MAX_TIME_SLOTS - state.timeSlots;
  let summaryLabel = "平淡";
  if (usedSlots === 0) summaryLabel = "悠閒無為";
  else if (usedSlots >= MAX_TIME_SLOTS) summaryLabel = "充實奔波";

  const nextDay = state.day + 1;

  // 在全黑過場中（打字「第 N 天」時）同步更新天數、天氣與頂欄 UI
  const applyNewDayData = () => {
    if (currentNews && Array.isArray(currentNews.stages) && currentNews.stages.length > 0) {
      if ((state.activeCaseStage || 0) + 1 < currentNews.stages.length) {
        state.activeCaseStage = (state.activeCaseStage || 0) + 1;
      } else {
        state.activeCaseIndex = ((state.activeCaseIndex || 0) + 1) % NEWS_POOL.length;
        state.activeCaseStage = 0;
      }
    }

    if (window.currentWeatherState && window.currentWeatherState.name) {
      state.weather = window.currentWeatherState;
    } else if (typeof WEATHER_POOL !== "undefined" && WEATHER_POOL.length > 0) {
      const todayW = getTodayWeather();
      const weights = todayW.nextWeights || { w_mist: 1 };
      const entries = Object.entries(weights);
      const total = entries.reduce((sum, [, w]) => sum + w, 0);
      let roll = Math.random() * total;
      let pickedId = entries[0][0];
      for (const [id, w] of entries) {
        roll -= w;
        if (roll <= 0) { pickedId = id; break; }
      }
      state.weatherId = pickedId;
    }

    if (!state.unreadLetterId && typeof LETTERS_POOL !== "undefined" && Math.random() < 0.35) {
      state.unreadLetterId = LETTERS_POOL[Math.floor(Math.random() * LETTERS_POOL.length)].id;
    }

    state.money = Math.max(0, state.money - 1);
    state.day = nextDay;
    state.timeSlots = MAX_TIME_SLOTS;
    state.wroteCasualToday = false;
    state.readNewsToday = false;

    saveWriterState(state);
    renderAllUI();
  };

  if (typeof playDayTransition === "function") {
    playDayTransition(summaryLabel, nextDay, applyNewDayData, () => {
      isTransitioningDay = false;
    });
  } else {
    applyNewDayData();
    isTransitioningDay = false;
  }
}