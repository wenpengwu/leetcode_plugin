// sidepanel/sidepanel.js
const $ = (id) => document.getElementById(id);
let problem = null;
let history = []; // {role, content}

const SYSTEM_PROMPT =
  "你是一位算法辅导老师。用户正在做 LeetCode 题目。" +
  "默认请给出**思路提示**而非完整代码：先讲清楚应当使用什么数据结构/算法、为什么这样选、" +
  "时间和空间复杂度，必要时给出伪代码骨架。只有当用户明确要求「完整代码」「直接给答案」时才提供完整代码。" +
  "请使用中文回答。";

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// 简易 markdown：代码块、行内代码、加粗、换行
function renderMarkdown(src) {
  // 先按代码块切分，避免代码块内的内容被 markdown 规则误处理
  const parts = [];
  const re = /```(\w+)?\n?([\s\S]*?)```/g;
  let last = 0;
  let m;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) parts.push({ type: "text", text: src.slice(last, m.index) });
    parts.push({ type: "code", lang: m[1] || "", code: m[2].replace(/\n$/, "") });
    last = re.lastIndex;
  }
  if (last < src.length) parts.push({ type: "text", text: src.slice(last) });

  return parts
    .map((p) => {
      if (p.type === "code") {
        const id = "code-" + Math.random().toString(36).slice(2, 9);
        return `<div class="code-block">
          <div class="code-head"><span class="code-lang">${escapeHtml(p.lang || "code")}</span><button class="copy-btn" data-code-id="${id}">复制</button></div>
          <pre><code id="${id}">${escapeHtml(p.code)}</code></pre>
        </div>`;
      }
      return renderInlineMd(p.text);
    })
    .join("");
}

// 简易 LaTeX 渲染：支持 \(...\) 和 $...$ 行内、$$...$$ 块级
function renderLatex(s) {
  const SYMS = {
    "\\circ": "°",
    "\\times": "×",
    "\\div": "÷",
    "\\pm": "±",
    "\\mp": "∓",
    "\\le": "≤",
    "\\leq": "≤",
    "\\leqslant": "≤",
    "\\ge": "≥",
    "\\geq": "≥",
    "\\geqslant": "≥",
    "\\ne": "≠",
    "\\neq": "≠",
    "\\approx": "≈",
    "\\equiv": "≡",
    "\\infty": "∞",
    "\\cdot": "·",
    "\\ldots": "…",
    "\\cdots": "⋯",
    "\\vdots": "⋮",
    "\\ddots": "⋱",
    "\\to": "→",
    "\\rightarrow": "→",
    "\\leftarrow": "←",
    "\\Rightarrow": "⇒",
    "\\Leftarrow": "⇐",
    "\\leftrightarrow": "↔",
    "\\Leftrightarrow": "⇔",
    "\\alpha": "α", "\\beta": "β", "\\gamma": "γ", "\\delta": "δ",
    "\\epsilon": "ε", "\\varepsilon": "ε", "\\zeta": "ζ", "\\eta": "η",
    "\\theta": "θ", "\\vartheta": "ϑ", "\\iota": "ι", "\\kappa": "κ",
    "\\lambda": "λ", "\\mu": "μ", "\\nu": "ν", "\\xi": "ξ",
    "\\pi": "π", "\\varpi": "ϖ", "\\rho": "ρ", "\\varrho": "ϱ",
    "\\sigma": "σ", "\\varsigma": "ς", "\\tau": "τ", "\\upsilon": "υ",
    "\\phi": "φ", "\\varphi": "φ", "\\chi": "χ", "\\psi": "ψ", "\\omega": "ω",
    "\\Gamma": "Γ", "\\Delta": "Δ", "\\Theta": "Θ", "\\Lambda": "Λ",
    "\\Xi": "Ξ", "\\Pi": "Π", "\\Sigma": "Σ", "\\Upsilon": "Υ",
    "\\Phi": "Φ", "\\Psi": "Ψ", "\\Omega": "Ω",
    "\\sum": "Σ", "\\prod": "Π", "\\int": "∫", "\\oint": "∮",
    "\\partial": "∂", "\\nabla": "∇", "\\forall": "∀", "\\exists": "∃",
    "\\in": "∈", "\\notin": "∉", "\\subset": "⊂", "\\supset": "⊃",
    "\\cup": "∪", "\\cap": "∩", "\\emptyset": "∅", "\\setminus": "∖",
    "\\angle": "∠", "\\perp": "⊥", "\\parallel": "∥",
    "\\degree": "°", "\\deg": "°",
    "\\%": "%",
    "\\#": "#",
    "\\&": "&",
    "\\_": "_",
    "\\,": " ",
    "\\:": " ",
    "\\;": " ",
    "\\!": ""
  };
  const FUNCS = ["\\min", "\\max", "\\sin", "\\cos", "\\tan", "\\log", "\\ln", "\\exp", "\\lim", "\\gcd", "\\lcm"];
  function conv(expr) {
    let r = expr;
    // \text{...} → 取出内容（去掉花括号）
    r = r.replace(/\\text\{([^{}]*)\}/g, "$1");
    r = r.replace(/\\mathrm\{([^{}]*)\}/g, "$1");
    r = r.replace(/\\mathbf\{([^{}]*)\}/g, (_, g) => `<b>${g}</b>`);
    r = r.replace(/\\mathit\{([^{}]*)\}/g, (_, g) => `<i>${g}</i>`);
    // 函数名 \min \max 等：去掉反斜杠，保留为普通文本（如 \min → min）
    for (const fn of FUNCS) {
      r = r.split(fn).join(fn.slice(1));
    }
    // \frac{a}{b} → (a)/(b)
    r = r.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)");
    // \sqrt{x} → √(x)
    r = r.replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)");
    r = r.replace(/\\sqrt\s+([a-zA-Z0-9])/g, "√$1");
    // \binom{n}{k} → C(n,k)
    r = r.replace(/\\binom\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "C($1,$2)");
    // 先做符号替换（这样 ^\circ 里的 \circ 先变成 °，再处理 ^°）
    for (const [k, v] of Object.entries(SYMS)) {
      r = r.split(k).join(v);
    }
    // ^{...} 和 _{...}
    r = r.replace(/\^\{([^{}]+)\}/g, (_, g) => toSuperscript(g));
    r = r.replace(/_\{([^{}]+)\}/g, (_, g) => toSubscript(g));
    // ^x 单字符（此时 \circ 等已转成 °，不会误吃）
    r = r.replace(/\^([a-zA-Z0-9+\-°])/g, (_, g) => toSuperscript(g));
    r = r.replace(/_([a-zA-Z0-9])/g, (_, g) => toSubscript(g));
    // \left \right
    r = r.replace(/\\left/g, "").replace(/\\right/g, "");
    // \\ 换行
    r = r.replace(/\\\\/g, "<br>");
    // \ (反斜杠加空格) → 空格
    r = r.replace(/\\\s/g, " ");
    // 残留的反斜杠命令：去掉反斜杠
    r = r.replace(/\\([a-zA-Z]+)/g, "$1");
    return r;
  }
  // 块级 $$...$$
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, e) => `<div class="math-block">${conv(e).trim()}</div>`);
  // 行内 \(...\)
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, e) => conv(e).trim());
  // 行内 $...$
  s = s.replace(/\$([^$\n]+?)\$/g, (_, e) => conv(e).trim());
  return s;
}

function toSuperscript(str) {
  const map = { "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻","=":"⁼","(":"⁽",")":"⁾","n":"ⁿ","i":"ⁱ" };
  let r = "";
  for (const ch of str) r += map[ch] || ch;
  return r;
}
function toSubscript(str) {
  const map = { "0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉","+":"₊","-":"₋","=":"₌","(":"₍",")":"₎","a":"ₐ","e":"ₑ","i":"ᵢ","n":"ₙ" };
  let r = "";
  for (const ch of str) r += map[ch] || ch;
  return r;
}

function renderInlineMd(text) {
  // 标准化换行
  text = text.replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  const out = [];
  let inList = false;
  let listType = null; // 'ul' | 'ol'
  let para = [];

  function flushPara() {
    if (!para.length) return;
    const joined = para.join(" ");
    out.push(`<p>${inlineFmt(joined)}</p>`);
    para = [];
  }
  function closeList() {
    if (inList) {
      out.push(`</${listType}>`);
      inList = false;
      listType = null;
    }
  }

  for (const raw of lines) {
    const line = raw;
    // 标题
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushPara();
      closeList();
      const level = h[1].length;
      out.push(`<h${level}>${inlineFmt(h[2])}</h${level}>`);
      continue;
    }
    // 水平线
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushPara();
      closeList();
      out.push("<hr>");
      continue;
    }
    // 引用
    const bq = line.match(/^>\s?(.*)$/);
    if (bq) {
      flushPara();
      closeList();
      out.push(`<blockquote>${inlineFmt(bq[1])}</blockquote>`);
      continue;
    }
    // 无序列表
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ul) {
      flushPara();
      if (!inList || listType !== "ul") {
        closeList();
        out.push("<ul>");
        inList = true;
        listType = "ul";
      }
      out.push(`<li>${inlineFmt(ul[1])}</li>`);
      continue;
    }
    // 有序列表
    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ol) {
      flushPara();
      if (!inList || listType !== "ol") {
        closeList();
        out.push("<ol>");
        inList = true;
        listType = "ol";
      }
      out.push(`<li>${inlineFmt(ol[1])}</li>`);
      continue;
    }
    // 空行 → 段落分隔
    if (/^\s*$/.test(line)) {
      flushPara();
      closeList();
      continue;
    }
    // 普通文本累积成段
    closeList();
    para.push(line.trim());
  }
  flushPara();
  closeList();
  return out.join("");
}

function inlineFmt(s) {
  // 行内代码先保护起来，避免被其他规则破坏
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(c);
    return `CODE${codes.length - 1}`;
  });
  // 加粗 + 斜体
  s = escapeHtml(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  s = s.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  // LaTeX 数学
  s = renderLatex(s);
  // 行内链接 [text](url)
  s = s.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer">$1</a>'
  );
  // 还原行内代码
  s = s.replace(/CODE(\d+)/g, (_, i) => `<code>${escapeHtml(codes[+i])}</code>`);
  return s;
}

function renderProblem(p) {
  const card = $("problemCard");
  if (!p) {
    card.className = "problem-card empty";
    card.innerHTML = '<div class="empty-hint">打开任意 leetcode.cn 题目页即可自动加载题目。</div>';
    return;
  }
  const diffClass = p.difficulty
    ? `chip-${p.difficulty.toLowerCase().replace(/\s/g, "")}`
    : "";
  const desc = LC.leetcode.htmlToText(p.contentHtml || "");
  const snippets = p.codeSnippets || [];
  const langOpts = snippets
    .map(
      (s) =>
        `<option value="${escapeHtml(s.langSlug)}" ${
          s.langSlug === (p.codeLangSlug || "") ? "selected" : ""
        }>${escapeHtml(s.lang)}</option>`
    )
    .join("");
  card.className = "problem-card";
  card.innerHTML = `
    <div class="problem-title">#${p.questionFrontendId} ${escapeHtml(p.titleCn || p.title)}</div>
    <div class="problem-meta">
      <span>${escapeHtml(p.titleSlug)}</span>
      ${p.difficulty ? `<span class="chip ${diffClass}">${escapeHtml(p.difficulty)}</span>` : ""}
      ${langOpts ? `<select id="langSelect">${langOpts}</select>` : ""}
    </div>
    <div class="problem-desc">${escapeHtml(desc)}</div>
    ${p.codeSnippet ? `<div class="problem-code">${escapeHtml(p.codeSnippet)}</div>` : ""}
  `;
  const sel = $("langSelect");
  if (sel) {
    sel.addEventListener("change", () => {
      const slug = sel.value;
      const s = snippets.find((x) => x.langSlug === slug);
      if (s) {
        p.codeLangSlug = s.langSlug;
        p.codeLang = s.lang;
        p.codeSnippet = s.code;
        LC.storage.setCurrentProblem(p);
        // 只更新代码块，不重渲染整个卡片
        const codeBox = card.querySelector(".problem-code");
        if (codeBox) {
          codeBox.textContent = s.code;
        } else {
          const div = document.createElement("div");
          div.className = "problem-code";
          div.textContent = s.code;
          card.appendChild(div);
        }
      }
    });
  }
}

function addMsg(role, content, opts = {}) {
  const div = document.createElement("div");
  div.className = `msg ${role}${opts.error ? " error" : ""}`;
  if (role === "ai") {
    div.innerHTML = renderMarkdown(content);
  } else {
    div.textContent = content;
  }
  $("chat").appendChild(div);
  $("chat").scrollTop = $("chat").scrollHeight;
  return div;
}

function problemBlock(p) {
  if (!p) return "(用户当前未打开题目页)";
  const desc = LC.leetcode.htmlToText(p.contentHtml || "");
  return [
    `# ${p.questionFrontendId}. ${p.titleCn || p.title}  [${p.difficulty || "?"}]`,
    "",
    desc,
    "",
    `## 函数签名（${p.codeLang || p.codeLangSlug || "?"}）`,
    p.codeSnippet || "(未获取到)"
  ].join("\n");
}

async function send() {
  if (!problem) {
    addMsg("system", "请先打开一个 leetcode.cn 题目页。");
    return;
  }
  const text = $("input").value.trim();
  if (!text) return;
  $("input").value = "";
  addMsg("user", text);
  history.push({ role: "user", content: text });

  const settings = await LC.storage.getSettings();
  if (!settings.llmApiKey) {
    addMsg("system", "请先在选项页配置 LLM API Key。");
    return;
  }

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "system", content: `当前题目信息：\n${problemBlock(problem)}` },
    ...history
  ];

  $("sendBtn").disabled = true;
  const aiDiv = document.createElement("div");
  aiDiv.className = "msg ai";
  aiDiv.textContent = "";
  $("chat").appendChild(aiDiv);
  $("chat").scrollTop = $("chat").scrollHeight;

  let acc = "";
  let firstChunk = true;
  const updateDiv = () => {
    aiDiv.innerHTML = renderMarkdown(acc);
    $("chat").scrollTop = $("chat").scrollHeight;
  };

  try {
    const res = await fetch(`${settings.llmBaseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${settings.llmApiKey}`
      },
      body: JSON.stringify({
        model: settings.llmModel,
        messages,
        stream: true,
        temperature: 0.5
      })
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      aiDiv.remove();
      addMsg("system", `请求失败：HTTP ${res.status} ${txt.slice(0, 200)}`);
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // SSE：按行切，每行以 "data: " 开头
      const lines = buffer.split("\n");
      buffer = lines.pop(); // 保留最后不完整的一行
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const obj = JSON.parse(data);
          const delta =
            obj.choices &&
            obj.choices[0] &&
            obj.choices[0].delta &&
            obj.choices[0].delta.content;
          if (delta) {
            if (firstChunk) {
              firstChunk = false;
              aiDiv.classList.remove("thinking");
              aiDiv.textContent = "";
            }
            acc += delta;
            updateDiv();
          }
        } catch (e) {
          // 忽略解析失败的片段
        }
      }
    }

    if (!acc) {
      aiDiv.textContent = "(空回复)";
    }
    history.push({ role: "assistant", content: acc });
  } catch (e) {
    if (!acc) aiDiv.remove();
    addMsg("system", `错误：${e.message}`);
  } finally {
    $("sendBtn").disabled = false;
  }
}

async function refreshFromTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url || !/leetcode\.cn\/problems\//.test(tab.url)) {
      addMsg("system", "当前标签页不是 leetcode.cn 题目页。");
      return;
    }
    // 让 content script 主动重抓一次
    await chrome.tabs.sendMessage(tab.id, { type: "REFRESH_PROBLEM" }).catch(() => {});
    // content script 抓完后会通过 PROBLEM_DETECTED 推送过来；同时这里也兜底读一次 storage
    setTimeout(async () => {
      const p = await LC.storage.getCurrentProblem();
      if (p) {
        problem = p;
        renderProblem(p);
      }
    }, 800);
  } catch (e) {
    addMsg("system", `读取失败：${e.message}`);
  }
}

async function init() {
  const p = await LC.storage.getCurrentProblem();
  if (p) {
    problem = p;
    renderProblem(p);
  }
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "PROBLEM_DETECTED" && msg.problem) {
      problem = msg.problem;
      renderProblem(msg.problem);
    }
  });

  $("sendBtn").addEventListener("click", send);
  $("input").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });
  $("refreshBtn").addEventListener("click", refreshFromTab);
  $("clearBtn").addEventListener("click", () => {
    history = [];
    $("chat").innerHTML = "";
  });

  // 事件委托：复制代码按钮
  $("chat").addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy-btn");
    if (!btn) return;
    const id = btn.getAttribute("data-code-id");
    const codeEl = document.getElementById(id);
    if (!codeEl) return;
    const text = codeEl.textContent;
    try {
      await navigator.clipboard.writeText(text);
      const orig = btn.textContent;
      btn.textContent = "已复制";
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("copied");
      }, 1500);
    } catch (err) {
      btn.textContent = "复制失败";
      setTimeout(() => (btn.textContent = "复制"), 1500);
    }
  });
}

init();
