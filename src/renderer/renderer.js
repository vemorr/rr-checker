"use strict";

const $ = (id) => document.getElementById(id);
const bar = document.querySelector(".bar");

const answered = new Set();
let currentQuestionId = null;

function logLine(msg) {
  const el = $("log");
  el.style.display = "block";
  el.textContent += msg + "\n";
  el.scrollTop = el.scrollHeight;
}

window.rr.onLog(logLine);

window.rr.onProgress((v) => {
  bar.style.display = "block";
  $("fill").style.width = v + "%";
  if (v >= 100) $("waiting").style.display = "flex";
});

window.rr.onWaiting(({ questions }) => {
  const pending = (questions || []).find((q) => !q.answer && !answered.has(q.id));
  if (pending && pending.id !== currentQuestionId) {
    currentQuestionId = pending.id;
    $("qText").textContent = pending.text;
    $("qAnswer").value = "";
    $("question").style.display = "block";
    $("qAnswer").focus();
  } else if (!pending && currentQuestionId) {
    currentQuestionId = null;
    $("question").style.display = "none";
  }
});

const VERDICT = {
  clean: { cls: "v-clean", text: "✅ Проверка пройдена" },
  suspicious: { cls: "v-suspicious", text: "⚠️ Требуется доп. проверка" },
  cheater: { cls: "v-cheater", text: "⛔ Обнаружены нарушения" },
};

window.rr.onVerdict((verdict) => {
  $("waiting").style.display = "none";
  $("question").style.display = "none";
  const v = VERDICT[verdict.result] || { cls: "", text: "Решение вынесено" };
  const el = $("verdict");
  el.className = v.cls;
  el.textContent = v.text;
  el.style.display = "block";
});

async function sendAnswer() {
  const text = $("qAnswer").value.trim();
  if (!text || !currentQuestionId) return;
  const qid = currentQuestionId;
  $("qSend").disabled = true;
  try {
    await window.rr.answer(qid, text);
    answered.add(qid);
    currentQuestionId = null;
    $("question").style.display = "none";
  } finally {
    $("qSend").disabled = false;
  }
}
$("qSend").addEventListener("click", sendAnswer);
$("qAnswer").addEventListener("keydown", (e) => e.key === "Enter" && sendAnswer());

$("code").addEventListener("input", (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
});

$("start").addEventListener("click", async () => {
  const code = $("code").value.trim();
  $("err").textContent = "";
  if (code.length !== 6) return ($("err").textContent = "Код должен быть из 6 символов");

  $("start").disabled = true;
  $("code").disabled = true;
  $("start").textContent = "Проверка идёт…";
  try {
    await window.rr.start(code);
  } catch (err) {
    $("err").textContent = err.message || "Ошибка проверки";
    $("start").disabled = false;
    $("code").disabled = false;
    $("start").textContent = "Начать проверку";
  }
});
