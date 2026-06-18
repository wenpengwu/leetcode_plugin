// content/content.js — 注入 leetcode.cn
// 职责：检测当前题目页 / 检查每日一题 / 发消息给 background 与 sidepanel

(function () {
  const PROBLEM_RE = /^\/problems\/([a-z0-9-]+)\/?/i;
  let lastSlug = null;
  let dailyChecked = false;

  function slugFromPath() {
    const m = location.pathname.match(PROBLEM_RE);
    return m ? m[1] : null;
  }

  async function captureProblem(slug) {
    try {
      const q = await LC.leetcode.getQuestion(slug);
      if (!q) return;
      const settings = await LC.storage.getSettings();
      // 选语言：优先设置里的 preferredLang；否则读页面当前语言；再否则 python3
      const langSlug =
        settings.preferredLang || LC.leetcode.getCurrentLangSlug() || "python3";
      const snippet = LC.leetcode.pickCodeSnippet(q.codeSnippets, langSlug);
      const problem = {
        questionFrontendId: q.questionFrontendId,
        title: q.title,
        titleCn: q.translatedTitle || q.title,
        titleSlug: q.titleSlug,
        difficulty: q.difficulty,
        contentHtml: q.translatedContent || q.content,
        codeSnippet: snippet ? snippet.code : "",
        codeLang: snippet ? snippet.lang : "",
        codeLangSlug: snippet ? snippet.langSlug : langSlug,
        codeSnippets: q.codeSnippets || [],
        capturedAt: Date.now()
      };
      await LC.storage.setCurrentProblem(problem);
      chrome.runtime.sendMessage({ type: "PROBLEM_DETECTED", problem }).catch(() => {});
    } catch (e) {
      console.warn("[LC助手] 抓取题目失败:", e);
    }
  }

  async function checkDaily() {
    const settings = await LC.storage.getSettings();
    if (!settings.reminderEnabled) return;
    const today = LC.storage.todayStr();
    const last = await LC.storage.getLastRemindDate();
    if (last === today) return; // 今天已检查过
    try {
      const { solved, question } = await LC.leetcode.isTodaySolved();
      if (!solved && question) {
        chrome.runtime
          .sendMessage({ type: "REMIND_DAILY", question, date: today })
          .catch(() => {});
      }
      // 无论是否提醒，都标记今天已检查（已答则不发通知，但避免重复查询）
      await LC.storage.setLastRemindDate(today);
    } catch (e) {
      console.warn("[LC助手] 每日检查失败:", e);
    }
  }

  function tick() {
    const slug = slugFromPath();
    if (slug && slug !== lastSlug) {
      lastSlug = slug;
      captureProblem(slug);
    }
  }

  // 监听来自 sidepanel 的「重抓」请求
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "REFRESH_PROBLEM") {
      const slug = slugFromPath();
      if (slug) {
        lastSlug = null; // 强制重新抓
        tick();
      }
      sendResponse({ ok: true });
      return true;
    }
  });

  // 启动
  tick();
  setInterval(tick, 1000);

  // 每日检查只跑一次（脚本注入时）
  if (!dailyChecked) {
    dailyChecked = true;
    checkDaily();
  }
})();
