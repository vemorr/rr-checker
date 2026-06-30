"use strict";

const { run, ps, isWindows } = require("./util");

async function collectProcesses() {
  if (isWindows) {
    const script =
      "Get-CimInstance Win32_Process | " +
      "Select-Object Name,ProcessId,ExecutablePath | " +
      "ForEach-Object { \"$($_.Name) | $($_.ExecutablePath) | $($_.ProcessId)\" }";
    const out = await ps(script);
    const lines = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length) return lines;
    const tl = await run("tasklist /fo csv /nh");
    return tl
      .split(/\r?\n/)
      .map((l) => l.replace(/^"|"$/g, "").split('","')[0])
      .filter(Boolean);
  }

  const out = await run("ps -axo comm=");
  return out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 500);
}

module.exports = { collectProcesses };
