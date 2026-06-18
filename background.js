// background.js — service worker
// 职责：点击图标开侧栏 / 接收 content 消息发通知 / 通知点击跳题

let pendingDailySlug = null;

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((e) => console.warn("setPanelBehavior failed:", e));
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "REMIND_DAILY" && msg.question) {
    const q = msg.question;
    const date = msg.date || "";
    const notifId = `lc-daily-${date}`;
    const title = q.titleCn || q.title || q.titleSlug;    const message = `今日题目：${title}（#${q.questionFrontendId} · ${q.difficulty}）\n点击前往答题`;
    pendingDailySlug = q.titleSlug;
    const iconUrl = chrome.runtime.getURL("icons/icon-48.png");
    chrome.notifications.create(notifId, {
      type: "basic",
      iconUrl,
      title: "LeetCode 每日一题未解答",
      message,
      priority: 2,
      isClickable: true
    });
    sendResponse({ ok: true });
    return true;
  }
});

chrome.notifications.onClicked.addListener((notifId) => {
  if (notifId.startsWith("lc-daily-") && pendingDailySlug) {
    chrome.tabs.create({
      url: `https://leetcode.cn/problems/${pendingDailySlug}/`
    });
    chrome.notifications.clear(notifId);
  }
});
