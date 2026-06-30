"use strict";

const os = require("os");
const { app } = require("electron");

function collectSystem() {
  let username = "unknown";
  try {
    username = os.userInfo().username;
  } catch {}
  const platform = process.platform;
  const osName =
    platform === "win32"
      ? `Windows ${os.release()}`
      : platform === "darwin"
      ? `macOS ${os.release()}`
      : `${platform} ${os.release()}`;

  return {
    os: osName,
    arch: process.arch,
    hostname: os.hostname(),
    username,
    appVersion: (() => {
      try {
        return app.getVersion();
      } catch {
        return "1.0.0";
      }
    })(),
  };
}

module.exports = { collectSystem };
