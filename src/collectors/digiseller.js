"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { historyFiles, readDb } = require("./purchases");

const CODE_PARAM = /(?:unique[_-]?code|uniquecode|unicode)=([A-Za-z0-9]{12,20})/gi;
const NEAR_SHOP = /(?:oplata\.info|digiseller|plati\.(?:market|ru))[^\n]{0,200}?\b([A-Za-z0-9]{16})\b/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function addMatches(text, codes, emails) {
  let m;
  CODE_PARAM.lastIndex = 0;
  while ((m = CODE_PARAM.exec(text))) codes.add(m[1]);
  NEAR_SHOP.lastIndex = 0;
  while ((m = NEAR_SHOP.exec(text))) codes.add(m[1]);
  if (/oplata\.info|digiseller|plati\.(market|ru)/i.test(text)) {
    const e = text.match(EMAIL);
    if (e) e.slice(0, 20).forEach((x) => emails.add(x.toLowerCase()));
  }
}

function receiptDirs() {
  const home = os.homedir();
  return [path.join(home, "Downloads"), path.join(home, "Desktop"), path.join(home, "Documents")];
}

async function collectDigiseller() {
  const codes = new Set();
  const emails = new Set();

  for (const file of historyFiles()) {
    const buf = readDb(file);
    if (!buf) continue;
    addMatches(buf.toString("latin1"), codes, emails);
    if (codes.size >= 50) break;
  }

  for (const dir of receiptDirs()) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (!e.isFile()) continue;
      if (!/\.(txt|html?|eml|json|csv)$/i.test(e.name)) continue;
      try {
        const st = fs.statSync(path.join(dir, e.name));
        if (st.size > 2 * 1024 * 1024) continue;
        addMatches(fs.readFileSync(path.join(dir, e.name), "latin1"), codes, emails);
      } catch {}
    }
  }

  return { codes: [...codes].slice(0, 50), emails: [...emails].slice(0, 30) };
}

module.exports = { collectDigiseller };
