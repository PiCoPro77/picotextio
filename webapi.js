// PiCoTextio web - stands in for the pywebview bridge: same method names as picotextio.Api, so simple.js is shared.
(function (G) {
  if (G.pywebview && G.pywebview.api) return;                       // running inside the PC app: nothing to do
  const { FtdiUsb, WebSerial, md5 } = G.PCT_T;
  const { Engine, BOARDS } = G.PCT_ENGINE;
  const VERSION = "0.4-web-20261212-2341";
  const MASTER_SHA256 = ["62a2ea94fd266fd0ec8ccc37d35d3ec43bf8b5d85eb9363508d72b205d10d57d"];   // same as licensing.py
  const ANDROID = /Android/i.test(navigator.userAgent);
  const emit = (k, d) => { if (G.onEvent) G.onEvent(k, d); };
  const eng = new Engine(emit);
  const files = {}; let fileN = 0, busy = false, wake = null, last = null;

  async function sha256hex(text) {
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join("");
  }
  const norm = t => String(t || "").replace(/\s+/g, "").toUpperCase();
  function machine() {
    let m = localStorage.getItem("pct_mid");
    if (!m) { m = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join("").toUpperCase(); localStorage.setItem("pct_mid", m); }
    return m.replace(/(.{4})/g, "$1-").slice(0, -1);
  }
  async function licence() {
    const code = localStorage.getItem("pct_code");
    if (code && MASTER_SHA256.includes(await sha256hex(code)))
      return { valid: true, reason: "ok", machine: machine(), features: ["read", "check", "write", "report"], lic: { customer: "PiCo Electronic" } };
    return { valid: false, reason: "missing", machine: machine() };
  }
  async function lockWake(on) {                                      // keep the screen on during long jobs
    try {
      if (on && navigator.wakeLock) wake = await navigator.wakeLock.request("screen");
      else if (wake) { await wake.release(); wake = null; }
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", () => { if (busy && document.visibilityState === "visible") lockWake(true); });
  async function one(fn) {                                            // one board operation at a time
    if (busy) throw new Error("busy");
    busy = true; await lockWake(true);
    try { return await fn(); } finally { busy = false; lockWake(false); }
  }
  function download(data, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }
  function pickFile() {
    return new Promise(res => {
      const i = document.createElement("input"); i.type = "file"; i.accept = ".bin,application/octet-stream";
      i.onchange = () => res(i.files[0] || null); i.oncancel = () => res(null); i.click();
    });
  }
  const stamp = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, "0")).join(""); };

  const api = {
    async init() {
      let b = localStorage.getItem("pct_board"); if (!BOARDS[b]) b = "leonardo";
      eng.select_board(b);
      const boards = Object.entries(BOARDS).map(([id, v]) => ({ id, name: v.name, cpu: v.cpu, leo: v.leo, flash: !!v.flash,
        jumper: v.jumper, conn: v.conn, expert: false, kb: (v.save[1] - v.save[0]) / 1024 }));
      return { version: VERSION, license: await licence(), boards, board: b, web: true, usb: FtdiUsb.supported() || WebSerial.supported(),
        webupd: localStorage.getItem("pct_upd") !== "0" };    // phone read MD5 + K2000 bench steps 1-3 passed 2026-12-12
    },
    async select_board(id) { const r = eng.select_board(id); localStorage.setItem("pct_board", id); return r; },
    async ports_info() {
      const ports = [];
      (await FtdiUsb.devices()).forEach((d, i) => ports.push({ port: "usb:" + i, desc: d.productName || "FTDI USB-serial", usb: true }));
      if (!ports.length && FtdiUsb.supported()) ports.push({ port: "usb", desc: "Câble USB-série (FTDI)", usb: true });
      if (!ANDROID && WebSerial.supported()) ports.push({ port: "serial", desc: "Port COM du PC", usb: false });
      return { ports, pick: ports.length ? ports[0].port : null };
    },
    async connect(port, baud, board) {
      return one(async () => {
        let t;
        if (port === "serial") t = new WebSerial(await WebSerial.request());
        else {
          const devs = await FtdiUsb.devices(), i = +(port.split(":")[1] || 0);
          t = new FtdiUsb(devs[i] || await FtdiUsb.request());
        }
        if (board) localStorage.setItem("pct_board", board);
        return eng.connect(t, board);
      });
    },
    async state() { return { connected: !!eng.b, board: eng.bid, port: null, info: eng.b ? eng.info() : null }; },
    async alive() { if (busy) return null; busy = true; try { return await eng.alive(); } finally { busy = false; } },
    summary() { return one(() => eng.summary()); },
    disconnect() { return eng.disconnect(); },
    stop() { eng.stop(); },
    async save() {
      return one(async () => {
        const [s, e] = BOARDS[eng.bid].save, r = await eng.read_region(s, e, 2);
        if (r.same) { download(r.data, r.name); last = null; }
        return { same: r.same, diff: r.diff, md5: r.md5, saved: r.same ? r.name : null, tmp: null, name: r.name };
      });
    },
    async save_last() { return { saved: null, pending: false }; },
    async backup(passes) {
      return one(async () => {
        const [s, e] = BOARDS[eng.bid].save, r = await eng.read_region(s, e, +passes || 1);
        if (!r.same) return { same: false, saved: null };
        const name = r.name.replace(/\.bin$/, `_backup_${stamp()}.bin`);
        download(r.data, name);
        return { same: true, saved: name, md5: r.md5 };
      });
    },
    async open_file(group) {
      const f = await pickFile(); if (!f) return null;
      const raw = new Uint8Array(await f.arrayBuffer()), id = "mem:" + (++fileN);
      files[id] = raw;
      try { return Object.assign(eng.check_file(group, raw), { path: id, file: f.name }); }
      catch (e) { return { path: id, file: f.name, size: raw.length, md5: md5(raw), ver: null, err: e.message }; }
    },
    async update(group, path, lang) {
      const raw = files[path]; if (!raw) throw new Error("file: open it again");
      return one(async () => {
        eng.check_file(group, raw);
        const r = group === "FW" ? await eng.update_fw(raw) : await eng.kf_update(raw);
        return { ok: r.ok, bad: r.bad, steps: [r.ok ? "ok" : "verify"] };
      });
    },
    check() { return one(() => eng.run_check()); },
    async report(serial, lang) {
      const sn = String(serial || "").replace(/[^A-Za-z0-9_-]/g, "") || "carte";
      const d = new Date(), name = `PiCoTextio_${sn}_${d.toISOString().slice(0, 16).replace(/[-:T]/g, "")}.html`;
      download(new TextEncoder().encode(eng.report_html(sn, lang, VERSION)), name);
      return name;
    },
    async open_folder() {},
    async license_status() { return licence(); },
    async license_install(text) {
      if (MASTER_SHA256.includes(await sha256hex(norm(text)))) { localStorage.setItem("pct_code", norm(text)); return licence(); }
      return { valid: false, reason: "signature", machine: machine() };
    },
    async license_load() {
      const f = await pickFile(); if (!f) return null;
      return api.license_install(await f.text());
    },
  };
  G.pywebview = { api };
  addEventListener("load", () => G.dispatchEvent(new Event("pywebviewready")));
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
    let reloaded = false;                       // a new version took over: reload once, never during a job
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded && !busy && !eng.b) { reloaded = true; location.reload(); } });
  }
})(window);
