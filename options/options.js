// options/options.js
const $ = (id) => document.getElementById(id);

// 填充语言下拉
(function fillLangs() {
  const sel = $("preferredLang");
  for (const [slug, name] of LC.storage.SUPPORTED_LANGS) {
    const opt = document.createElement("option");
    opt.value = slug;
    opt.textContent = name;
    sel.appendChild(opt);
  }
})();

async function load() {
  const s = await LC.storage.getSettings();
  $("llmBaseURL").value = s.llmBaseURL;
  $("llmApiKey").value = s.llmApiKey;
  $("llmModel").value = s.llmModel;
  $("reminderEnabled").checked = !!s.reminderEnabled;
  $("preferredLang").value = s.preferredLang || "";
}

function setStatus(msg, ok) {
  const el = $("status");
  el.textContent = msg;
  el.className = ok ? "ok" : msg ? "err" : "";
}

$("save").addEventListener("click", async () => {
  await LC.storage.setSettings({
    llmBaseURL: $("llmBaseURL").value.trim().replace(/\/$/, ""),
    llmApiKey: $("llmApiKey").value.trim(),
    llmModel: $("llmModel").value.trim(),
    reminderEnabled: $("reminderEnabled").checked,
    preferredLang: $("preferredLang").value
  });
  setStatus("已保存", true);
});

$("test").addEventListener("click", async () => {
  const s = await LC.storage.getSettings();
  if (!s.llmApiKey) {
    setStatus("请先填写 API Key", false);
    return;
  }
  setStatus("测试中…", null);
  try {
    const res = await fetch(`${s.llmBaseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${s.llmApiKey}`
      },
      body: JSON.stringify({
        model: s.llmModel,
        messages: [{ role: "user", content: "ping" }],
        max_tokens: 8
      })
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      setStatus(`HTTP ${res.status} ${txt.slice(0, 200)}`, false);
      return;
    }
    const json = await res.json();
    const reply =
      json.choices && json.choices[0] && json.choices[0].message
        ? json.choices[0].message.content
        : "(空回复)";
    setStatus(`连接成功，模型回复：${reply}`, true);
  } catch (e) {
    setStatus(`错误：${e.message}`, false);
  }
});

load();
