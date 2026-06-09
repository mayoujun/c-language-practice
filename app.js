"use strict";

const allQuestions = window.QUESTION_BANK.questions;
let filtered = [...allQuestions];
let index = 0;
let selected = "";
let score = 0;
let answered = new Set();
let wrongSet = new Set(JSON.parse(localStorage.getItem("cWrongQuestions") || "[]"));

const el = (id) => document.getElementById(id);
const unique = (items) => [...new Set(items)].filter(Boolean);

function fillSelect(id, values, label) {
  const select = el(id);
  select.innerHTML = "";
  select.append(new Option(label, ""));
  values.forEach((value) => select.append(new Option(value, value)));
}

function initFilters() {
  fillSelect("chapterFilter", unique(allQuestions.map((q) => q.chapter)), "全部章节");
  fillSelect("typeFilter", unique(allQuestions.map((q) => q.type)), "全部题型");
  fillSelect("topicFilter", unique(allQuestions.map((q) => q.topic)), "全部考点");
  el("bankStats").textContent = allQuestions.length + " 题 · " + unique(allQuestions.map((q) => q.topic)).length + " 个考点";
}

function applyFilters() {
  const chapter = el("chapterFilter").value;
  const type = el("typeFilter").value;
  const topic = el("topicFilter").value;
  const query = el("searchInput").value.trim().toLowerCase();
  filtered = allQuestions.filter((q) => {
    const haystack = [q.stem, q.taskTitle, q.topic, q.options.map((o) => o.text).join(" ")].join(" ").toLowerCase();
    return (!chapter || q.chapter === chapter)
      && (!type || q.type === type)
      && (!topic || q.topic === topic)
      && (!query || haystack.includes(query));
  });
  index = 0;
  selected = "";
  renderQuestion();
}

function currentQuestion() {
  return filtered[index];
}

function renderQuestion() {
  const q = currentQuestion();
  el("progressText").textContent = filtered.length ? (index + 1) + " / " + filtered.length : "0 / 0";
  el("scoreText").textContent = "得分 " + score;
  el("feedback").hidden = true;
  el("feedback").className = "feedback";
  selected = "";

  if (!q) {
    el("questionMeta").textContent = "没有匹配题目";
    el("topicPill").textContent = "空";
    el("questionStem").textContent = "换一个筛选条件试试。";
    el("options").innerHTML = "";
    return;
  }

  el("questionMeta").textContent = q.id + " · " + q.chapter + " · " + q.type + " · " + q.taskTitle;
  el("topicPill").textContent = q.topic;
  el("questionStem").textContent = q.stem;
  el("options").innerHTML = "";

  q.options.forEach((option) => {
    const label = document.createElement("label");
    label.className = "option";
    label.innerHTML = '<input type="radio" name="answer" value="' + option.key + '"><div><strong>' + option.key + '.</strong> ' + escapeHtml(option.text).replace(/\n/g, "<br>") + '</div>';
    label.addEventListener("click", () => {
      selected = option.key;
      document.querySelectorAll(".option").forEach((node) => node.classList.remove("selected"));
      label.classList.add("selected");
    });
    el("options").append(label);
  });
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function showAnswer(checkMode) {
  const q = currentQuestion();
  if (!q) return;
  const feedback = el("feedback");
  const isCorrect = selected && selected === q.answer;
  if (checkMode && selected && !answered.has(q.id)) {
    answered.add(q.id);
    if (isCorrect) score += 1;
  }
  feedback.hidden = false;
  feedback.className = "feedback " + (checkMode ? (isCorrect ? "good" : "bad") : "");
  feedback.innerHTML = [
    checkMode && selected ? (isCorrect ? "回答正确。" : "回答不正确。") : "",
    "答案：" + (q.answer || "未记录"),
    "考点：" + q.note,
    q.answerSource === "assistant_reference" ? "提示：该答案为推导参考，非平台公布答案。" : ""
  ].filter(Boolean).join("<br>");
  el("scoreText").textContent = "得分 " + score;
}

function saveWrongSet() {
  localStorage.setItem("cWrongQuestions", JSON.stringify([...wrongSet]));
  renderWrongList();
}

function renderWrongList() {
  const box = el("wrongList");
  const list = allQuestions.filter((q) => wrongSet.has(q.id));
  if (!list.length) {
    box.textContent = "还没有加入错题。";
    return;
  }
  box.innerHTML = "";
  list.slice(0, 30).forEach((q) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "wrong-item";
    item.textContent = q.id + " · " + q.topic + " · " + q.stem.slice(0, 46);
    item.addEventListener("click", () => {
      filtered = list;
      index = list.findIndex((x) => x.id === q.id);
      renderQuestion();
    });
    box.append(item);
  });
}

el("chapterFilter").addEventListener("change", applyFilters);
el("typeFilter").addEventListener("change", applyFilters);
el("topicFilter").addEventListener("change", applyFilters);
el("searchInput").addEventListener("input", applyFilters);
el("prevBtn").addEventListener("click", () => { if (filtered.length) { index = (index - 1 + filtered.length) % filtered.length; renderQuestion(); } });
el("nextBtn").addEventListener("click", () => { if (filtered.length) { index = (index + 1) % filtered.length; renderQuestion(); } });
el("checkBtn").addEventListener("click", () => showAnswer(true));
el("revealBtn").addEventListener("click", () => showAnswer(false));
el("wrongBtn").addEventListener("click", () => { const q = currentQuestion(); if (q) { wrongSet.add(q.id); saveWrongSet(); } });
el("resetBtn").addEventListener("click", () => { score = 0; answered = new Set(); applyFilters(); });
el("shuffleBtn").addEventListener("click", () => {
  filtered = [...filtered].sort(() => Math.random() - 0.5);
  index = 0;
  renderQuestion();
});

initFilters();
applyFilters();
renderWrongList();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
