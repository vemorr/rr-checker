"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");

const EXT = new Set([".exe", ".scr", ".com", ".bat", ".dll", ".sys"]);
const MAX_FILES = 4000;

function targetDirs() {
  const home = os.homedir();
  const dirs = [
    path.join(home, "Downloads"),
    path.join(home, "Desktop"),
    path.join(home, "Documents"),
    os.tmpdir(),
  ];
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    dirs.push(local, roaming, path.join(local, "Temp"), "C:\\Users\\Public");
  }
  return [...new Set(dirs)];
}

function walk(dir, depth, acc) {
  if (depth < 0 || acc.length >= MAX_FILES) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (acc.length >= MAX_FILES) return;
    const full = path.join(dir, e.name);
    try {
      if (e.isDirectory()) {
        if (/node_modules|\.git|Windows\\WinSxS/i.test(full)) continue;
        walk(full, depth - 1, acc);
      } else if (EXT.has(path.extname(e.name).toLowerCase())) {
        acc.push(full);
      }
    } catch {}
  }
}

async function collectScan() {
  const acc = [];
  for (const dir of targetDirs()) {
    walk(dir, 2, acc);
  }
  return [...new Set(acc)];
}

module.exports = { collectScan };
