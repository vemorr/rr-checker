"use strict";

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");

const { Bridge } = require("./bridge");
const { SERVER_URL } = require("./config");
const { collectSystem } = require("./collectors/system");
const { collectProcesses } = require("./collectors/processes");
const { collectScan } = require("./collectors/scan");
const { collectForensics } = require("./collectors/forensics");
const { collectSteam } = require("./collectors/steam");
const { collectSecurity } = require("./collectors/security");
const { collectStartup } = require("./collectors/startup");
const { collectPurchases } = require("./collectors/purchases");
const { collectDigiseller } = require("./collectors/digiseller");

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 560,
    height: 640,
    resizable: false,
    title: "RR Checker",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

function log(msg) {
  if (win && !win.isDestroyed()) win.webContents.send("check:log", msg);
}
function progress(value) {
  if (win && !win.isDestroyed()) win.webContents.send("check:progress", value);
}

const STEPS = [
  { kind: "processes", label: "Запущенные процессы", fn: collectProcesses },
  { kind: "scan", label: "Сканирование файлов", fn: collectScan },
  { kind: "security", label: "Настройки безопасности", fn: collectSecurity },
  { kind: "startup", label: "Автозагрузка и задачи", fn: collectStartup },
  { kind: "purchases", label: "Покупки/история браузера", fn: collectPurchases },
  { kind: "forensics", label: "Артефакты системы", fn: collectForensics },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let activeBridge = null;

ipcMain.handle("check:answer", async (_e, { questionId, text }) => {
  if (!activeBridge) return { ok: false };
  try {
    await activeBridge.answer(questionId, text);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("check:start", async (_e, { code }) => {
  const bridge = new Bridge(SERVER_URL, code);
  activeBridge = bridge;

  log("Проверяю код сессии…");
  await bridge.validate();

  const system = collectSystem();
  await bridge.connect(system);
  log(`Подключено как ${system.username}@${system.hostname}`);
  await bridge.progress(5);

  try {
    const steam = collectSteam();
    if (steam.all.length) {
      log(`Найдено Steam-аккаунтов на ПК: ${steam.all.length}`);
      await bridge.steam({ primary: steam.primary, all: steam.all });
    } else {
      log("Локальные Steam-аккаунты не найдены.");
    }
  } catch (err) {
    log("Steam: " + err.message);
  }
  await bridge.progress(15);

  let done = 0;
  for (const step of STEPS) {
    log("Сбор: " + step.label + "…");
    try {
      const items = await step.fn();
      await bridge.report({ kind: step.kind, label: step.label, items });
      log(`  ${step.label}: ${items.length} записей`);
    } catch (err) {
      log("  Ошибка: " + err.message);
      await bridge.report({ kind: step.kind, label: step.label, items: ["(ошибка сбора: " + err.message + ")"] });
    }
    done++;
    await bridge.progress(15 + Math.round((done / STEPS.length) * 80));
  }

  try {
    const ds = await collectDigiseller();
    if (ds.codes.length) {
      log(`Коды покупок Digiseller: ${ds.codes.length} → проверка через API…`);
      await bridge.digiseller(ds.codes);
    } else {
      log("Коды покупок Digiseller не найдены.");
    }
  } catch (err) {
    log("Digiseller: " + err.message);
  }

  await bridge.finish();
  await bridge.progress(100);
  log("Данные отправлены. Ожидаем решения администратора…");

  while (true) {
    if (win && win.isDestroyed()) return { ok: false };
    await sleep(2500);
    let poll;
    try {
      poll = await bridge.poll();
    } catch {
      continue;
    }
    if (win && !win.isDestroyed()) {
      win.webContents.send("check:waiting", {
        questions: poll.questions || [],
        verdict: poll.verdict || null,
      });
    }
    if (poll.verdict) {
      if (win && !win.isDestroyed()) win.webContents.send("check:verdict", poll.verdict);
      log("Администратор вынес решение.");
      return { ok: true, verdict: poll.verdict };
    }
  }
});
