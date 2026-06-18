// lib/storage.js — chrome.storage.local 封装
// 作为 content script 和 sidepanel 共用工具，挂载到 self.LC

(function () {
  const KEY_SETTINGS = "lc_settings";
  const KEY_CURRENT_PROBLEM = "lc_currentProblem";
  const KEY_LAST_REMIND_DATE = "lc_lastRemindDate";

  const DEFAULT_SETTINGS = {
    llmBaseURL: "https://api.deepseek.com/v1",
    llmApiKey: "",
    llmModel: "deepseek-chat",
    reminderEnabled: true,
    preferredLang: "" // 空=跟随 leetcode 页面当前语言；否则固定使用该 langSlug
  };

  const SUPPORTED_LANGS = [
    ["python3", "Python 3"],
    ["cpp", "C++"],
    ["java", "Java"],
    ["c", "C"],
    ["javascript", "JavaScript"],
    ["typescript", "TypeScript"],
    ["golang", "Go"],
    ["rust", "Rust"],
    ["ruby", "Ruby"],
    ["php", "PHP"],
    ["swift", "Swift"],
    ["kotlin", "Kotlin"],
    ["scala", "Scala"],
    ["csharp", "C#"],
    ["mysql", "MySQL"],
    ["python", "Python 2"]
  ];

  function get(key) {
    return new Promise((resolve) => {
      chrome.storage.local.get(key, (res) => resolve(res[key]));
    });
  }

  function set(key, value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => resolve());
    });
  }

  async function getSettings() {
    const s = (await get(KEY_SETTINGS)) || {};
    return { ...DEFAULT_SETTINGS, ...s };
  }

  function setSettings(partial) {
    return get(KEY_SETTINGS).then((cur) => {
      const merged = { ...(cur || {}), ...partial };
      return set(KEY_SETTINGS, merged);
    });
  }

  function getCurrentProblem() {
    return get(KEY_CURRENT_PROBLEM);
  }

  function setCurrentProblem(p) {
    return set(KEY_CURRENT_PROBLEM, p);
  }

  function getLastRemindDate() {
    return get(KEY_LAST_REMIND_DATE);
  }

  function setLastRemindDate(dateStr) {
    return set(KEY_LAST_REMIND_DATE, dateStr);
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  const LC = (self.LC = self.LC || {});
  LC.storage = {
    KEYS: { KEY_SETTINGS, KEY_CURRENT_PROBLEM, KEY_LAST_REMIND_DATE },
    DEFAULT_SETTINGS,
    SUPPORTED_LANGS,
    getSettings,
    setSettings,
    getCurrentProblem,
    setCurrentProblem,
    getLastRemindDate,
    setLastRemindDate,
    todayStr
  };
})();
