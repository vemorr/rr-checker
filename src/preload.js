"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("rr", {
  start: (code) => ipcRenderer.invoke("check:start", { code }),
  answer: (questionId, text) => ipcRenderer.invoke("check:answer", { questionId, text }),
  onLog: (cb) => ipcRenderer.on("check:log", (_e, msg) => cb(msg)),
  onProgress: (cb) => ipcRenderer.on("check:progress", (_e, v) => cb(v)),
  onWaiting: (cb) => ipcRenderer.on("check:waiting", (_e, data) => cb(data)),
  onVerdict: (cb) => ipcRenderer.on("check:verdict", (_e, v) => cb(v)),
});
