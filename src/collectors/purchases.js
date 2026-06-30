"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");

const TRIGGERS = [
  "oplata.info", "digiseller", "plati.market", "plati.ru", "gamebreaker",
  "yougame", "lolz.guru", "lolz.live", "zelenka", "unknowncheats", "hera.gg",
  "onestopcheats", "ringce", "wallhax", "skeet.cc", "gamesense.pub", "fecurity",
  "aimbot", "wallhack", "norecoil", "spoofer", "rust cheat", "rust hack",
  "читы+на+раст", "чит на раст",
];

function browserDirs() {
  const home = os.homedir();
  const win = process.platform === "win32";
  const mac = process.platform === "darwin";
  const local = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
  const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");

  const chromium = [];
  if (win) {
    chromium.push(
      path.join(local, "Google", "Chrome", "User Data"),
      path.join(local, "Microsoft", "Edge", "User Data"),
      path.join(local, "BraveSoftware", "Brave-Browser", "User Data"),
      path.join(local, "Yandex", "YandexBrowser", "User Data"),
      path.join(roaming, "Opera Software", "Opera Stable"),
      path.join(roaming, "Opera Software", "Opera GX Stable")
    );
  } else if (mac) {
    const app = path.join(home, "Library", "Application Support");
    chromium.push(
      path.join(app, "Google", "Chrome"),
      path.join(app, "Microsoft Edge"),
      path.join(app, "BraveSoftware", "Brave-Browser"),
      path.join(app, "Yandex", "YandexBrowser")
    );
  } else {
    chromium.push(
      path.join(home, ".config", "google-chrome"),
      path.join(home, ".config", "microsoft-edge"),
      path.join(home, ".config", "BraveSoftware", "Brave-Browser")
    );
  }

  let firefoxRoot = path.join(home, ".mozilla", "firefox");
  if (win) firefoxRoot = path.join(roaming, "Mozilla", "Firefox", "Profiles");
  else if (mac) firefoxRoot = path.join(home, "Library", "Application Support", "Firefox", "Profiles");

  return { chromium, firefoxRoot };
}

function historyFiles() {
  const files = [];
  const { chromium, firefoxRoot } = browserDirs();

  for (const root of chromium) {
    try {
      const direct = path.join(root, "History");
      if (fs.existsSync(direct)) files.push(direct);
      for (const sub of fs.readdirSync(root, { withFileTypes: true })) {
        if (sub.isDirectory()) {
          const h = path.join(root, sub.name, "History");
          if (fs.existsSync(h)) files.push(h);
        }
      }
    } catch {}
  }

  try {
    for (const sub of fs.readdirSync(firefoxRoot, { withFileTypes: true })) {
      if (sub.isDirectory()) {
        const p = path.join(firefoxRoot, sub.name, "places.sqlite");
        if (fs.existsSync(p)) files.push(p);
      }
    }
  } catch {}

  return [...new Set(files)];
}

function readDb(file) {
  try {
    return fs.readFileSync(file);
  } catch {
    const tmp = path.join(os.tmpdir(), "rrh_" + path.basename(file) + "_" + process.pid);
    try {
      fs.copyFileSync(file, tmp);
      const b = fs.readFileSync(tmp);
      fs.unlinkSync(tmp);
      return b;
    } catch {
      return null;
    }
  }
}

async function collectPurchases() {
  const files = historyFiles();
  if (files.length === 0) return ["(истории браузеров не найдены)"];

  const hits = new Set();
  for (const file of files) {
    const buf = readDb(file);
    if (!buf) continue;
    const text = buf.toString("latin1");
    const urls = text.match(/https?:\/\/[a-zA-Z0-9.\-/_?=&%#:@+~]{5,300}/g) || [];
    for (const url of urls) {
      const low = url.toLowerCase();
      if (TRIGGERS.some((t) => low.includes(t))) {
        hits.add(url.replace(/[^\x20-\x7e].*$/, ""));
        if (hits.size >= 300) break;
      }
    }
    if (hits.size >= 300) break;
  }

  if (hits.size === 0) return ["(подозрительных покупок/посещений не найдено)"];
  return [...hits];
}

module.exports = { collectPurchases, historyFiles, readDb };
