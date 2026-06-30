"use strict";

class Bridge {
  constructor(serverUrl, code) {
    this.base = serverUrl.replace(/\/$/, "");
    this.code = code.trim().toUpperCase();
  }

  async _post(kind, payload) {
    const res = await fetch(`${this.base}/api/check/${this.code}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, payload }),
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const j = await res.json();
        if (j.error) msg = j.error;
      } catch {}
      throw new Error(msg);
    }
    return res.json();
  }

  async validate() {
    const res = await fetch(`${this.base}/api/check/${this.code}`);
    if (!res.ok) {
      let msg = `Код недействителен (${res.status})`;
      try {
        const j = await res.json();
        if (j.error) msg = j.error;
      } catch {}
      throw new Error(msg);
    }
    return res.json();
  }

  connect(clientInfo) {
    return this._post("connect", clientInfo);
  }

  progress(value) {
    return this._post("progress", { progress: value });
  }

  report(section) {
    return this._post("report", { ...section, collectedAt: Date.now() });
  }

  steam(payload) {
    const body = typeof payload === "string" ? { query: payload } : payload;
    return this._post("steam", body);
  }

  digiseller(codes) {
    return this._post("digiseller", { codes });
  }

  finish() {
    return this._post("finish", {});
  }

  async poll() {
    const res = await fetch(`${this.base}/api/check/${this.code}/poll`);
    if (!res.ok) throw new Error(`poll HTTP ${res.status}`);
    return res.json();
  }

  answer(questionId, text) {
    return this._post("answer", { questionId, text });
  }
}

module.exports = { Bridge };
