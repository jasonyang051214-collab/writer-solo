// src/storage.js - 霧都日報本地存檔管理（每日 3 格時段、無飢餓設定）
const WRITER_SAVE_KEY = "fog_city_writer_solo_v3";

function getDefaultWriterState() {
  return {
    day: 1,
    money: 12,
    timeSlots: 3,            // 每日 3 格時段
    articlesWritten: 0,
    wroteCasualToday: false,
    readNewsToday: false,
    collectedItems: [],      // [{ id, dayFound, written, angleLabel, earned }]
    activeCaseIndex: 0,
    activeCaseStage: 0,
    weatherId: "w_mist",
    unreadLetterId: "let_01", // 開局門縫有一封編輯部短箋
    receivedLetters: [],
    unlockedDecor: [],       // 東區走私行購得的書桌擺設
    usedAuntLoan: false
  };
}

function loadWriterSave() {
  try {
    const raw = localStorage.getItem(WRITER_SAVE_KEY);
    if (!raw) return getDefaultWriterState();
    const parsed = JSON.parse(raw);
    const merged = { ...getDefaultWriterState(), ...parsed };

    // 相容舊版字串陣列格式
    if (Array.isArray(merged.collectedItems)) {
      merged.collectedItems = merged.collectedItems.map((entry) => {
        if (typeof entry === "string") {
          return { id: entry, dayFound: 1, written: true, angleLabel: "舊檔收錄", earned: 0 };
        }
        return entry;
      });
    }
    if (!Number.isFinite(merged.timeSlots) || merged.timeSlots > 3) {
      merged.timeSlots = 3;
    }
    return merged;
  } catch (e) {
    return getDefaultWriterState();
  }
}

function saveWriterState(state) {
  try {
    localStorage.setItem(WRITER_SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("存檔失敗：", e);
  }
}

function clearWriterSave() {
  localStorage.removeItem(WRITER_SAVE_KEY);
}