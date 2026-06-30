"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");

const STEAM_BASE = 76561197960265728n;

function steamRoots() {
  const roots = [];
  if (process.platform === "win32") {
    roots.push("C:\\Program Files (x86)\\Steam", "C:\\Program Files\\Steam");
  } else if (process.platform === "darwin") {
    roots.push(path.join(os.homedir(), "Library", "Application Support", "Steam"));
  } else {
    roots.push(path.join(os.homedir(), ".steam", "steam"), path.join(os.homedir(), ".local", "share", "Steam"));
  }
  return roots.filter((r) => {
    try {
      return fs.existsSync(r);
    } catch {
      return false;
    }
  });
}

function fromLoginUsers(root, found, names) {
  try {
    const vdf = fs.readFileSync(path.join(root, "config", "loginusers.vdf"), "utf8");
    const re = /"(7656119\d{10})"\s*\{([\s\S]*?)\}/g;
    let m;
    let mostRecent = null;
    while ((m = re.exec(vdf))) {
      const id = m[1];
      found.add(id);
      const name = m[2].match(/"(?:AccountName|PersonaName)"\s*"([^"]+)"/i);
      if (name) names[id] = name[1];
      if (/"MostRecent"\s*"1"/.test(m[2])) mostRecent = id;
    }
    return mostRecent;
  } catch {
    return null;
  }
}

function fromUserdata(root, found) {
  try {
    const ud = path.join(root, "userdata");
    for (const name of fs.readdirSync(ud)) {
      const accId = Number(name);
      if (Number.isInteger(accId) && accId > 0) {
        found.add((STEAM_BASE + BigInt(accId)).toString());
      }
    }
  } catch {}
}

function collectSteam() {
  const found = new Set();
  const names = {};
  let primary = null;

  for (const root of steamRoots()) {
    const mr = fromLoginUsers(root, found, names);
    if (mr) primary = mr;
    fromUserdata(root, found);
  }

  const all = [...found];
  if (!primary && all.length) primary = all[0];
  return { primary, all, names };
}

module.exports = { collectSteam };
