"use strict";

const { run, ps, isWindows } = require("./util");

const VULN_DRIVERS = [
  "rtcore64.sys", "iqvw64e.sys", "gdrv.sys", "dbutil_2_3.sys", "winio64.sys",
  "winring0x64.sys", "atszio64.sys", "asio64.sys", "nscm.sys", "physmem.sys",
  "procexp152.sys", "mhyprot2.sys", "echo_driver.sys", "kprocesshacker.sys",
];

const MACRO_SOFTWARE = ["g hub", "ghub", "logitech", "razer synapse", "bloody", "oscar", "x7", " duga"];

const OVERLAY_KEYWORDS = ["esp", "aimbot", "wallhack", "cheat", "overlay", "rage", "legit", "menu - insert", "skeet", "fluent"];

async function collectSecurity() {
  if (!isWindows) return ["(проверки безопасности доступны только на Windows; запущено на " + process.platform + ")"];
  const out = [];

  try {
    const status = await ps("(Get-MpComputerStatus | Select-Object RealTimeProtectionEnabled,AntivirusEnabled | Format-List | Out-String)");
    if (/RealTimeProtectionEnabled\s*:\s*False/i.test(status)) out.push("DEFENDER-DISABLED: realtime protection OFF");
    if (/AntivirusEnabled\s*:\s*False/i.test(status)) out.push("DEFENDER-DISABLED: antivirus OFF");

    const excl = await ps(
      "$p=Get-MpPreference; $p.ExclusionPath + $p.ExclusionProcess | Where-Object { $_ } | ForEach-Object { $_ }"
    );
    for (const l of excl.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      out.push("DEFENDER-EXCLUSION: " + l);
    }
  } catch {}

  try {
    const bcd = await run("bcdedit");
    if (/testsigning\s+Yes/i.test(bcd)) out.push("TESTSIGNING:ON");
    if (/(^|\s)debug\s+Yes/i.test(bcd)) out.push("DEBUG:ON");
  } catch {}

  try {
    const sec = await ps("(Get-WinEvent -FilterHashtable @{LogName='Security';Id=1102} -MaxEvents 1 -ErrorAction SilentlyContinue | Measure-Object).Count");
    if (parseInt(sec.trim(), 10) > 0) out.push("CLEARED-LOG: Security (1102)");
    const sys = await ps("(Get-WinEvent -FilterHashtable @{LogName='System';Id=104} -MaxEvents 1 -ErrorAction SilentlyContinue | Measure-Object).Count");
    if (parseInt(sys.trim(), 10) > 0) out.push("CLEARED-LOG: System (104)");
  } catch {}

  try {
    const drv = await run("driverquery /v /fo csv");
    const lower = drv.toLowerCase();
    for (const d of VULN_DRIVERS) {
      if (lower.includes(d)) out.push("VULN-DRIVER: " + d);
    }
  } catch {}

  try {
    const procs = (await run("tasklist /fo csv /nh")).toLowerCase();
    for (const m of MACRO_SOFTWARE) {
      if (procs.includes(m)) {
        out.push("MACRO: " + m);
        break;
      }
    }
  } catch {}

  try {
    const titles = await ps(
      "Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object -ExpandProperty MainWindowTitle"
    );
    for (const t of titles.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
      const low = t.toLowerCase();
      if (OVERLAY_KEYWORDS.some((k) => low.includes(k))) out.push("OVERLAY-WINDOW: " + t);
    }
  } catch {}

  if (out.length === 0) out.push("(подозрительных настроек безопасности не найдено)");
  return out;
}

module.exports = { collectSecurity };
