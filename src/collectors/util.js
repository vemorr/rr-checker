"use strict";

const { exec } = require("child_process");
const os = require("os");

const isWindows = process.platform === "win32";

function run(cmd, timeout = 15000) {
  return new Promise((resolve) => {
    exec(cmd, { timeout, maxBuffer: 1024 * 1024 * 16, windowsHide: true }, (err, stdout) => {
      resolve(stdout ? stdout.toString() : "");
    });
  });
}

function ps(script, timeout = 20000) {
  if (!isWindows) return Promise.resolve("");
  const encoded = Buffer.from(script, "utf16le").toString("base64");
  return run(`powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`, timeout);
}

function home() {
  return os.homedir();
}

module.exports = { run, ps, isWindows, home };
