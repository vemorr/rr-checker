"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const { run, ps, isWindows } = require("./util");

async function collectForensics() {
  if (!isWindows) {
    return ["(форензика доступна только на Windows; клиент запущен на " + process.platform + ")"];
  }

  const lines = [];

  try {
    const recent = path.join(os.homedir(), "AppData", "Roaming", "Microsoft", "Windows", "Recent");
    for (const f of fs.readdirSync(recent)) {
      if (f.toLowerCase().endsWith(".lnk")) lines.push("RECENT: " + f.replace(/\.lnk$/i, ""));
    }
  } catch {}

  try {
    const pf = "C:\\Windows\\Prefetch";
    for (const f of fs.readdirSync(pf)) {
      if (f.toLowerCase().endsWith(".pf")) lines.push("PREFETCH: " + f.replace(/-[0-9A-F]+\.pf$/i, ""));
    }
  } catch {}

  try {
    const bam = await run(
      'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\bam\\State\\UserSettings" /s'
    );
    for (const l of bam.split(/\r?\n/)) {
      const m = l.match(/([A-Za-z]:\\[^\s].*\.exe)/i);
      if (m) lines.push("BAM: " + m[1]);
    }
  } catch {}

  try {
    const usb = await run('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Enum\\USBSTOR" /s');
    const seen = new Set();
    for (const l of usb.split(/\r?\n/)) {
      const m = l.match(/Disk&Ven_([^&]+)&Prod_([^\\&\s]+)/i);
      if (m) {
        const k = `${m[1]} ${m[2]}`;
        if (!seen.has(k)) {
          seen.add(k);
          lines.push("USB: " + k);
        }
      }
    }
  } catch {}

  try {
    const out = await ps(
      "Get-ChildItem -Path 'C:\\$Recycle.Bin' -Recurse -Force -ErrorAction SilentlyContinue | " +
        "Where-Object { $_.Extension -match 'exe|dll|scr' } | Select-Object -ExpandProperty Name"
    );
    for (const l of out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      lines.push("RECYCLED: " + l);
    }
  } catch {}

  if (lines.length === 0) lines.push("(артефакты не прочитаны — возможно, нужны права администратора)");
  return lines;
}

module.exports = { collectForensics };
