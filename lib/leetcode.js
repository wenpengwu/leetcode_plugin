// lib/leetcode.js — LeetCode CN GraphQL 封装
// 依赖：必须在 leetcode.cn 页面上下文运行（content script 天然满足）

(function () {
  const GRAPHQL_URL = "https://leetcode.cn/graphql";

  async function gql(query, variables, operationName) {
    const body = operationName
      ? JSON.stringify({ query, variables, operationName })
      : JSON.stringify({ query, variables });
    const res = await fetch(GRAPHQL_URL, {
      method: "POST",
      credentials: "include",
      headers: {
        "content-type": "application/json",
        "origin": "https://leetcode.cn",
        "referer": "https://leetcode.cn/"
      },
      body
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`GraphQL HTTP ${res.status} ${txt.slice(0, 200)}`);
    }
    const json = await res.json();
    if (json.errors && json.errors.length) {
      throw new Error(json.errors[0].message || "GraphQL error");
    }
    return json.data;
  }

  // 每日一题：leetcode.cn 用 questionOfToday → todayRecord
  const QUESTION_OF_TODAY = `query questionOfToday {
    todayRecord {
      date
      question {
        questionFrontendId
        questionId
        title
        titleSlug
        translatedTitle
        difficulty
      }
    }
  }`;

  // 题目详情：leetcode.cn 字段名
  const QUESTION = `query question($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionFrontendId
      questionId
      title
      titleSlug
      translatedTitle
      difficulty
      content
      translatedContent
      status
      codeSnippets {
        lang
        langSlug
        code
      }
    }
  }`;

  async function getToday() {
    const data = await gql(QUESTION_OF_TODAY, {});
    const rec = (data && data.todayRecord && data.todayRecord[0]) || null;
    if (!rec) return null;
    return {
      date: rec.date,
      question: rec.question
    };
  }

  async function getQuestion(titleSlug) {
    const data = await gql(QUESTION, { titleSlug });
    return data && data.question ? data.question : null;
  }

  // 判定今日题目是否已答：用 question.status === "ac"
  async function isTodaySolved() {
    const today = await getToday();
    if (!today || !today.question) return { solved: false, question: null };
    const q = today.question;
    try {
      const detail = await getQuestion(q.titleSlug);
      if (detail && detail.status === "ac") {
        return { solved: true, question: q };
      }
    } catch (e) {
      // ignore
    }
    return { solved: false, question: q };
  }

  function htmlToText(html) {
    if (!html) return "";
    // 先处理上下标：LeetCode 题面用 <sup>5</sup> <sub>2</sub>
    // 转成 unicode 上下标，避免 innerText 把 "10<sup>5</sup>" 变成 "105"
    let processed = html
      .replace(/<sup[^>]*>([\s\S]*?)<\/sup>/gi, (_, g) => toSup(g))
      .replace(/<sub[^>]*>([\s\S]*?)<\/sub>/gi, (_, g) => toSub(g));
    const doc = new DOMParser().parseFromString(processed, "text/html");
    return (doc.body.innerText || "").trim();
  }

  function toSup(str) {
    const map = { "0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹","+":"⁺","-":"⁻","=":"⁼","(":"⁽",")":"⁾","n":"ⁿ","i":"ⁱ" };
    let r = "";
    // 去掉内部 HTML 标签
    const txt = str.replace(/<[^>]+>/g, "");
    for (const ch of txt) r += map[ch] || ch;
    return r;
  }
  function toSub(str) {
    const map = { "0":"₀","1":"₁","2":"₂","3":"₃","4":"₄","5":"₅","6":"₆","7":"₇","8":"₈","9":"₉","+":"₊","-":"₋","=":"₌","(":"₍",")":"₎","a":"ₐ","e":"ₑ","i":"ᵢ","n":"ₙ" };
    let r = "";
    const txt = str.replace(/<[^>]+>/g, "");
    for (const ch of txt) r += map[ch] || ch;
    return r;
  }

  function pickCodeSnippet(snippets, langSlug) {
    if (!snippets || !snippets.length) return null;
    const bySlug = snippets.find((s) => s.langSlug === langSlug);
    if (bySlug) return bySlug;
    const byName = snippets.find((s) => s.lang === langSlug);
    if (byName) return byName;
    return null;
  }

  function getCurrentLangSlug() {
    try {
      return localStorage.getItem("global_lang") || "python3";
    } catch (e) {
      return "python3";
    }
  }

  function langDisplayName(langSlug) {
    const map = {
      python3: "Python 3", python: "Python 2", cpp: "C++", c: "C",
      java: "Java", javascript: "JavaScript", typescript: "TypeScript",
      golang: "Go", rust: "Rust", ruby: "Ruby", php: "PHP", swift: "Swift",
      kotlin: "Kotlin", scala: "Scala", csharp: "C#", mysql: "MySQL"
    };
    return map[langSlug] || langSlug;
  }

  const LC = (self.LC = self.LC || {});
  LC.leetcode = {
    getToday,
    getQuestion,
    isTodaySolved,
    htmlToText,
    pickCodeSnippet,
    getCurrentLangSlug,
    langDisplayName
  };
})();
