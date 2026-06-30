"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { run, isWindows } = require("./util");

const WEEK = 7 * 24 * 3600 * 1000;
const EXE = new Set([".exe", ".scr", ".com", ".bat", ".dll"]);

function recentExecutables() {
  const out = [];
  const home = os.homedir();
  const dirs = [path.join(home, "Downloads"), path.join(home, "Desktop"), os.tmpdir()];
  if (isWindows) {
    dirs.push(process.env.LOCALAPPDATA || "", process.env.APPDATA || "");
  }
  const now = Date.now();
  for (const dir of dirs.filter(Boolean)) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isFile() || !EXE.has(path.extname(e.name).toLowerCase())) continue;
      try {
        const st = fs.statSync(path.join(dir, e.name));
        if (now - st.mtimeMs < WEEK) out.push("RECENT-EXE: " + path.join(dir, e.name));
      } catch {}
    }
  }
  return out;
}

async function collectStartup() {
  const out = [];

  if (isWindows) {
    const runKeys = [
      "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
      "HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
      "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce",
    ];
    for (const key of runKeys) {
      try {
        const res = await run(`reg query "${key}"`);
        for (const l of res.split(/\r?\n/)) {
          const m = l.match(/REG_(?:EXPAND_)?SZ\s+(.+\.(?:exe|bat|scr|com|dll)[^\s]*)/i);
          if (m) out.push("RUN-KEY: " + m[1].trim().replace(/^"|"$/g, ""));
        }
      } catch {}
    }

    try {
      const sf = path.join(os.homedir(), "AppData", "Roaming", "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
      for (const f of fs.readdirSync(sf)) out.push("STARTUP: " + f);
    } catch {}

    try {
      const tasks = await run('schtasks /query /fo csv /v', 25000);
      const seen = new Set();
      for (const l of tasks.split(/\r?\n/)) {
        const m = l.match(/([A-Za-z]:\\[^",]+\.(?:exe|bat|scr|com))/i);
        if (m && !seen.has(m[1].toLowerCase())) {
          seen.add(m[1].toLowerCase());
          out.push("TASK: " + m[1]);
        }
      }
    } catch {}
  }

  out.push(...recentExecutables());
  if (out.length === 0) out.push("(автозагрузка пуста)");
  return out;
}

module.exports = { collectStartup };
