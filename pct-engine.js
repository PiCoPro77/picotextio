// PiCoTextio web - board engine (JS port of engine.py / c165_bsl_reader.py, the parts the simple screen uses).
// No DOM here: runs in the browser and in Node (tests). Events go through emit(kind, data) like the Python engine.
(function (G) {
  const { md5, sleep } = G.PCT_T;
  const ST = G.PCT_STAGES;
  const IDS = { 0x55: "8xC166", 0xA5: "C167 (old)", 0xB5: "C165 (old step)", 0xC5: "C167 derivative (C167CR)", 0xD5: "device with ID registers" };
  const C167 = [0xA5, 0xC5, 0xD5];
  const BOARDS = {
    leonardo: { name: "Vamatex Leonardo · PROD. LEO VGA", cpu: "Infineon SAB-C165-LF", ident: [0xB5], leo: true, file: "Leonardo",
      save: [0x400000, 0x600000], jumper: "JP1", conn: "CN4" },
    k2000_c167: { name: "Nuova Vamatex K2000 · RTC-H", cpu: "Infineon SAF-C167CR-LM HA", ident: C167, leo: false, file: "K2000_RTC-H",
      save: [0x000000, 0x040000], jumper: "J1", conn: "X176", regions: { "0-262144": "FLASH_U11+U12" },
      flash: { base: 0x040000, size: 0x40000, sect: 0x8000, mfr: 0x0101, dev: 0x2020, chips: "2 × AM29F010B",
        // same board with 2 x Am29F040B (2026-12-14): 64 KB sectors; base null = bus mirror of 00'0000 (SALSEL span);
        // before erase (kf_window) above 256 KB must be a mirror or empty, else the file is not the whole flash
        alt: { 0xA4A4: { sect: 0x20000, chips: "2 × AM29F040B", base: null, span: 0x100000 } } } },
  };
  const SPAN = { 0: 0x100000, 1: 0x10000, 2: null, 3: 0x40000 };
  const INTERNAL = [0x00F000, 0x00FFFF], BOOTROM = [0x000000, 0x007FFF];
  const RP0H = 0xF108;
  const K2K_BOOTROM = [0xFA, 0x00, 0x00, 0x02, 0xFA, 0x00, 0x04, 0x00];
  const FL_BASE = { FL1: 0x400000, FL2: 0x500000 };
  const SECT = [0x0, 0x4000, 0x6000, 0x8000]; for (let i = 1; i < 16; i++) SECT.push(0x10000 * i);   // M29F800AB bottom boot
  const hex = (v, n = 6) => v.toString(16).toUpperCase().padStart(n, "0");
  const hexs = u8 => Array.from(u8, b => hex(b, 2)).join(" ");
  const le16 = v => [v & 0xFF, (v >> 8) & 0xFF];
  const sum16 = u8 => { let s = 0; for (const b of u8) s += b; return s & 0xFFFF; };
  const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const allFF = u8 => u8.every(x => x === 0xFF);

  function parseHeader(raw) {
    let s = ""; for (const b of raw) s += String.fromCharCode(b);
    const m = /(C[A-Z]{2}) {2,}[\s\S]{0,3}?(\d{5})(\d\d\.\d\d)\x00([^\x00\x0c\xff]*)/.exec(s);
    if (!m) return null;
    let v = m[3].replace(/^0+/, ""); if (v.startsWith(".")) v = "0" + v;
    return { tag: m[1], product: m[2], version: v, desc: m[4].replace(/^[ *]+|[ *]+$/g, "") };
  }

  // ---------------------------------------------------------------- monitor protocol (stage 2)
  class Bsl {
    constructor(t, log) { this.t = t; this.log = log; }
    async read(phys, cnt) {
      const page = Math.floor(phys / 0x4000), off = phys & 0x3FFF;
      for (let a = 0; a < 3; a++) {
        await this.t.write(Uint8Array.of(0x52, ...le16(page), ...le16(off), ...le16(cnt)));
        const d = await this.t.read(cnt + 2, 3000 + cnt * 3);
        if (d.length === cnt + 2 && sum16(d.subarray(0, cnt)) === (d[cnt] | d[cnt + 1] << 8)) return d.slice(0, cnt);
        this.log(`retry ${a + 1} at ${hex(phys)}`);
        await sleep(300); await this.t.purge(); await this.t.write(Uint8Array.of(0x3F)); await this.t.read(16, 300);
      }
      throw new Error(`read failed at ${hex(phys)}`);
    }
    async read16(a) { const d = await this.read(a, 2); return d[0] | d[1] << 8; }
    async ping() { await this.t.write(Uint8Array.of(0x3F)); const r = await this.t.read(1, 2000); return r.length === 1 && r[0] === 0x4B; }
    async c(addr, val) {                                  // one word write through the DPP1 window
      await this.t.write(Uint8Array.of(0x43, ...le16(Math.floor(addr / 0x4000)), ...le16(addr & 0x3FFF), ...le16(val)));
      const r = await this.t.read(1, 2000);
      if (r[0] !== 0x43) throw new Error("C command not acknowledged");
    }
    async einit() { await this.t.write(Uint8Array.of(0x45)); const r = await this.t.read(1, 2000); if (r[0] !== 0x45) throw new Error("EINIT not acknowledged"); }
    // 'P': n words into IRAM, checksum back, 'Y', program (unlock words built into the loaded monitor), 'K' or 'T'+left
    async program(chipBase, a, blk) {
      const n = blk.length;
      await this.t.write(Uint8Array.of(0x50, ...le16(Math.floor(chipBase / 0x4000)), ...le16(Math.floor(a / 0x4000)), ...le16(a & 0x3FFF), ...le16(n / 2), ...blk));
      const r = await this.t.read(2, 4000 + n * 3);
      if (r.length !== 2 || (r[0] | r[1] << 8) !== sum16(blk)) { await this.t.write(Uint8Array.of(0x4E)); throw new Error(`transfer checksum error at ${hex(a)}`); }
      await this.t.write(Uint8Array.of(0x59));
      const st = await this.t.read(1, 8000);
      if (st[0] === 0x54) { const l = await this.t.read(2, 2000); throw new Error(`program timeout near ${hex(a + n - 2 * (l[0] | l[1] << 8))}`); }
      if (st[0] !== 0x4B) throw new Error(`program: no answer at ${hex(a)}`);
    }
  }

  // ---------------------------------------------------------------- engine
  class Engine {
    constructor(emit) { this.emit = emit || (() => {}); this.bid = "leonardo"; this.t = null; this.b = null; this.ident = null; this._stop = false; }
    log(m) { this.emit("log", m); }
    get B() { return BOARDS[this.bid]; }
    prog(f, t, extra) { this.emit("prog", Object.assign({ f, t }, extra || {})); }
    stop() { this._stop = true; }
    chkStop() { if (this._stop) { this._stop = false; this.emit("prog", { f: 1, t: "", stopped: true }); throw new Error("cancelled"); } }
    select_board(id) {
      if (!BOARDS[id]) throw new Error("unknown board " + id);
      if (id !== this.bid) this.disconnect();
      this.bid = id;
      return { id };
    }
    async disconnect() { const t = this.t; this.t = null; this.b = null; this.ident = null; this.monX8 = false; this.kfv = null; if (t) try { await t.close(); } catch (e) {} }

    async connect(transport, board) {
      if (board) this.select_board(board);
      await this.disconnect();
      const t = transport; this.t = t;
      await t.open(19200);
      const inv = await t.inverted();
      if (inv && inv.length) {
        this.log(`adapter: inverted signals in EEPROM: ${inv.join(", ")}`);
        const bad = inv.filter(x => x === "TXD" || x === "RXD");
        if (bad.length) { await this.disconnect(); throw new Error(`adapter: ${bad.join("/")} inverted in its EEPROM`); }
      }
      await t.purge(); await t.write(Uint8Array.of(0x00));            // the zero byte must be the first thing sent
      const id = await t.read(1, 2000);
      if (id.length && id[0] === 0x4B) {                               // our monitor already runs: attach
        await sleep(200); await t.purge();
        this.b = new Bsl(t, m => this.log(m)); this.log("Monitor already running: attaching");
        await this.attachChecked(); return this.info();
      }
      if (!id.length || !IDS[id[0]]) {
        let rest = new Uint8Array(0);
        if (id.length) { await sleep(300); rest = await t.read(64, 100); }
        await this.disconnect();
        const got = id.length ? hexs([...id, ...rest]) : "—";
        this.log(`connect: sent 00, received ${got}`);
        throw new Error(`ident = ${got}`);
      }
      if (!this.B.ident.includes(id[0])) {
        await this.disconnect();
        const other = Object.values(BOARDS).find(v => v.ident.includes(id[0]));
        throw new Error(`BSL ident ${hex(id[0], 2)} (${IDS[id[0]]}) is not ${this.B.cpu}` + (other ? `: choose ${other.name}` : "") + ". Power-cycle the board and connect again.");
      }
      this.ident = id[0]; this.log(`BSL ident ${hex(id[0], 2)} (${IDS[id[0]]})`);
      await sleep(50); await t.write(ST.STAGE1); await sleep(300);
      await t.write(this.B.flash ? ST.STAGE2_X8 : ST.STAGE2);
      const k = await t.read(1, 4000);
      if (k[0] !== 0x4B) { await this.disconnect(); throw new Error("stage 2"); }
      this.b = new Bsl(t, m => this.log(m)); this.log("Monitor running");
      if (this.B.flash) await this.wrcfg();
      if (this.B.leo) {
        for (const [a, v, n] of [[0xFF12, 0x0180, "SYSCON"], [0xFE1C, 0x4009, "ADDRSEL3"], [0xFF18, 0x04A0, "BUSCON3"]]) {
          await this.b.c(a, v); this.log(`${n} = ${hex(await this.b.read16(a), 4)}`);
        }
        await this.b.einit(); this.log("EINIT");
      }
      return this.info();
    }
    async attachChecked() {
      const want = this.B.flash ? ST.STAGE2_X8 : ST.STAGE2;
      const mon = await this.b.read(ST.ORG, want.length);
      if (!eq(mon, want)) { await this.disconnect(); throw new Error("monitor of another board: power-cycle the board and connect again"); }
      if (this.B.leo) {
        const a3 = await this.b.read16(0xFE1C), b3 = await this.b.read16(0xFF18);
        if (a3 !== 0x4009 || b3 !== 0x04A0) { await this.disconnect(); throw new Error("Leonardo profile not found: power-cycle and connect again"); }
      }
      if (this.B.flash) await this.wrcfg();
      this.log("Attached");
    }
    // K2000: odd flash chip is strobed by WRH -> SYSCON.WRCFG must be 1 (the firmware sets it at start-up)
    async wrcfg() {
      const sc = await this.b.read16(0xFF12);
      if (!(sc & 0x80)) await this.b.c(0xFF12, sc | 0x80);
      this.log(`SYSCON ${hex(sc, 4)} -> ${hex(await this.b.read16(0xFF12), 4)} (WRCFG)`);
    }
    info() { return { name: this.B.name, board: this.bid }; }
    need() { if (!this.b) throw new Error("not connected"); return this.b; }
    async alive() { if (!this.b) return false; try { return await this.b.ping(); } catch (e) { return false; } }

    async summary() {
      const b = this.need(), out = { board: this.bid, program: null, detail: null, present: null };
      if (this.B.leo) {
        const h = parseHeader(await b.read(0x4001F0, 0x90));
        if (h) Object.assign(out, { program: "V" + h.version, detail: h.desc.split("**")[0].replace(/^[ *]+|[ *]+$/g, ""), present: true });
        else out.present = false;
      } else if (this.B.flash) {
        const d = await b.read(await this.zero(), 16);
        out.present = !allFF(d) && d[0] === 0xFA;
      }
      return out;
    }

    // ---------------------------------------------------------------- read
    async hidden() {
      const span = this.B.leo ? null : SPAN[(await this.b.read16(RP0H) >> 3) & 3];
      const w = [INTERNAL];
      if (span && (C167.includes(this.ident) || (this.ident == null && this.B.ident.every(x => C167.includes(x))))) w.unshift(BOOTROM);
      return { span, w };
    }
    async read(start, end, passes) {
      const b = this.need(); this._stop = false;
      const { span, w } = await this.hidden();
      for (const [lo, hi] of w) if (span && start <= hi && end > lo) this.log(`${hex(lo)}-${hex(hi)} read through the bus mirror at ${hex(lo + span)}`);
      const total = (end - start) * passes, t0 = Date.now(), data = [];
      for (let p = 1; p <= passes; p++) {
        const out = new Uint8Array(end - start);
        let a = start;
        while (a < end) {
          this.chkStop();
          const win = w.find(([lo, hi]) => lo <= a && a <= hi);
          let n, d;
          if (win) {
            n = Math.min(1024, win[1] + 1 - a, end - a);
            d = span ? await b.read(a + span, n) : new Uint8Array(n).fill(0xFF);
          } else {
            n = Math.min(1024, 0x4000 - (a & 0x3FFF), end - a);
            for (const [lo] of w) if (a < lo && lo < a + n) n = lo - a;
            d = await b.read(a, n);
          }
          out.set(d, a - start); a += n;
          const done = (p - 1) * (end - start) + (a - start), rate = done / Math.max((Date.now() - t0) / 1000, 1e-3);
          this.prog(done / total, `${hex(a)} · ${((total - done) / rate / 60).toFixed(1)} min`);
        }
        data.push(out);
      }
      const same = data.every(d => eq(d, data[0]));
      let diff = 0; if (!same) for (let i = 0; i < data[0].length; i++) if (data[0][i] !== data[1][i]) diff++;
      const sum = md5(data[0]);
      this.log(`Passes identical: ${same} · MD5 ${sum}`);
      return { same, diff, md5: sum, data: data[0] };
    }
    async read_region(start, end, passes) {
      const r = await this.read(start, end, passes);
      if (!r.same) return Object.assign(r, { data: null, name: null, ver: null });
      const h = (start === 0 || start === 0x400000) ? parseHeader(r.data.subarray(0x1F0, 0x280)) : null;
      const ver = h ? "V" + h.version : null;
      const known = this.B.leo ? { "4194304-6291456": "FW_FL1+FL2" } : (this.B.regions || {});
      const label = known[`${start}-${end}`] || `${hex(start)}-${hex(end - 1)}`;
      const date = new Date(), ds = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const name = [this.B.file, label, ver, ds].filter(Boolean).join("_") + ".bin";
      return Object.assign(r, { name, ver });
    }

    // ---------------------------------------------------------------- files
    check_file(group, raw) {
      const out = { size: raw.length, md5: md5(raw), ver: null, err: null };
      if (group === "FW") {
        if (raw.length !== 0x200000) throw new Error(`firmware file must be 2 MB (FL1 + FL2), this one is ${raw.length} bytes`);
        const h = parseHeader(raw.subarray(0x1F0, 0x280));
        if (!h) {
          const sw = new Uint8Array(0x300); for (let k = 0; k < 0x300; k++) sw[k] = raw[k ^ 1];
          throw new Error(parseHeader(sw.subarray(0x1F0, 0x280)) ? "byte order swapped (T48 file?)" : "no CNF firmware header: not a Leonardo firmware file");
        }
        out.ver = "V" + h.version;
      } else if (group === "K2K") {
        if (raw.length !== 0x40000) throw new Error(`K2000 flash file must be 256 KB (U11 + U12), this one is ${raw.length} bytes`);
        if (eq(raw.subarray(0, 8), K2K_BOOTROM)) throw new Error("this is the BSL boot ROM read (00'0000-7FFF), not the flash: use the full flash read");
        if (raw[0] !== 0xFA) throw new Error("no C166 reset vector (JMPS) at 000000: wrong file or byte order swapped (T48 file?)");
      } else throw new Error("unknown file kind");
      return out;
    }

    // ---------------------------------------------------------------- Leonardo flash (M29F800AB x16, FL1 + FL2)
    sectEnd(s) { const i = SECT.indexOf(s); return i + 1 < SECT.length ? SECT[i + 1] : 0x100000; }
    async fl_id(name) {
      const b = this.need(), base = FL_BASE[name];
      let mfr, dev, prot = 0;
      try {
        await b.c(base + 0xAAA, 0xAA); await b.c(base + 0x554, 0x55); await b.c(base + 0xAAA, 0x90);
        const d = await b.read(base, 4); mfr = d[0] | d[1] << 8; dev = d[2] | d[3] << 8;
        for (const s of SECT) prot += (await b.read(base + s + 4, 2))[0] & 1;
      } finally { await b.c(base, 0xF0); }
      const r = { chip: name, mfr: hex(mfr, 4), dev: hex(dev, 4), protected: prot, ok: (mfr & 0xFF) === 0x20 };
      this.log(`${name} ID: manufacturer ${r.mfr} device ${r.dev} · protected sectors ${prot}`);
      return r;
    }
    async fl_erase(name, s, timeout = 12000) {
      const b = this.need(), base = FL_BASE[name];
      await b.c(base + 0xAAA, 0xAA); await b.c(base + 0x554, 0x55); await b.c(base + 0xAAA, 0x80);
      await b.c(base + 0xAAA, 0xAA); await b.c(base + 0x554, 0x55); await b.c(base + s, 0x30);
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        if (allFF(await b.read(base + s, 2))) return;
        await sleep(50);
      }
      await b.c(base, 0xF0);
      throw new Error(`${name} erase timeout at ${hex(s, 5)}`);
    }
    async programAt(base, off, data, prog) {           // shared by both boards: blocks of <=256 words inside one 16 KB page
      const b = this.need();
      let i = 0;
      while (i < data.length) {
        const a = base + off + i, n = Math.min(ST.PMAX * 2, data.length - i, 0x4000 - (a & 0x3FFF));
        const blk = data.subarray(i, i + n);
        if (!allFF(blk)) await b.program(base, a, blk);
        i += n; if (prog) prog(i / data.length);
      }
    }
    async readback(base, off, size, prog) {
      const b = this.need(), out = new Uint8Array(size);
      let a = 0;
      while (a < size) {
        const n = Math.min(1024, size - a, 0x4000 - ((base + off + a) & 0x3FFF));
        out.set(await b.read(base + off + a, n), a); a += n;
        if (prog) prog(a / size);
      }
      return out;
    }
    async update_fw(raw) {
      for (const chip of ["FL1", "FL2"]) {
        const r = await this.fl_id(chip);
        if (!r.ok || r.protected) throw new Error(`${chip}: ID ${r.mfr}/${r.dev}, ${r.protected} protected sectors: nothing erased`);
      }
      const imgs = { FL1: raw.subarray(0, 0x100000), FL2: raw.subarray(0x100000) };
      const plan = [["FL1", "erase", .05], ["FL1", "prog", .25], ["FL2", "erase", .05], ["FL2", "prog", .25], ["FL1", "verify", .2], ["FL2", "verify", .2]];
      const base = {}; let acc = 0; for (const [c, k, w] of plan) { base[c + k] = [acc, w]; acc += w; }
      const step = (c, k, f, t) => { const [b0, w] = base[c + k]; this.prog(b0 + w * f, t, { stage: `${c}:${k}`, sf: f }); };
      for (const name of ["FL1", "FL2"]) {
        for (let k = 0; k < SECT.length; k++) { step(name, "erase", k / SECT.length, `${name} · erase sector ${k + 1}/${SECT.length}`); await this.fl_erase(name, SECT[k]); }
        step(name, "erase", 1, `${name} · erased`);
        await this.programAt(FL_BASE[name], 0, imgs[name], f => step(name, "prog", f, `${name} · program ${Math.round(f * 100)}%`));
      }
      const bad = {};
      for (const name of ["FL1", "FL2"]) {
        const d = await this.readback(FL_BASE[name], 0, 0x100000, f => step(name, "verify", f, `${name} · verify ${Math.round(f * 100)}%`));
        bad[name] = 0; for (let i = 0; i < d.length; i++) if (d[i] !== imgs[name][i]) bad[name]++;
      }
      const ok = !bad.FL1 && !bad.FL2;
      this.log(`Firmware written · verify FL1 ${bad.FL1} diff · FL2 ${bad.FL2} diff`);
      return { ok, bad };
    }

    // ---------------------------------------------------------------- K2000 flash (2 x Am29F010B / Am29F040B, x8 + x8)
    async kf_mon() {
      const F = this.B.flash; if (!F) throw new Error("no flash write for " + this.B.name);
      const b = this.need();
      if (!this.monX8) {
        if (!eq(await b.read(ST.ORG, ST.STAGE2_X8.length), ST.STAGE2_X8)) throw new Error("the monitor in the board is not the K2000 one: power-cycle and connect again");
        this.monX8 = true;
      }
      return F;
    }
    async kf() {                                   // geometry of the chips really fitted (from their ID, once per connection)
      await this.kf_mon();
      if (!this.kfv) { const r = await this.kf_id(); if (!r.ok) throw new Error(`flash ID ${r.mfr}/${r.dev} is not ${this.kf_expect()}: nothing done`); }
      return this.kfv;
    }
    kf_expect() { const F = this.B.flash; return [F.dev, ...Object.keys(F.alt || {}).map(Number)].map(d => `${hex(F.mfr, 4)}/${hex(d, 4)}`).join(" or "); }
    async zero() {                                 // CPU address showing flash 00'0000 (BSL boot ROM hides 00'0000-7FFF)
      return SPAN[(await this.b.read16(RP0H) >> 3) & 3] || this.B.flash.base;
    }
    async kf_id() {
      const F = await this.kf_mon(), b = this.b, base = F.base;   // unlock 555/2AA: high address bits don't care
      let mfr, dev, G = null; const prot = [];
      this.kfv = null;
      try {
        await b.c(base + 0xAAA, 0xAAAA); await b.c(base + 0x554, 0x5555); await b.c(base + 0xAAA, 0x9090);
        const d = await b.read(base, 4); mfr = d[0] | d[1] << 8; dev = d[2] | d[3] << 8;
        const alt = mfr === F.mfr ? (F.alt || {})[dev] : null;
        if (mfr === F.mfr && (dev === F.dev || alt)) {
          G = Object.assign({}, F, alt || {}, { dev });
          if (G.base == null) G.base = await this.zero();
          for (let s = 0; s < G.size; s += G.sect) { const w = await b.read(G.base + s + 4, 2); if ((w[0] | w[1]) & 1) prot.push(hex(s)); }
        }
      } finally { await b.c(base, 0xF0F0); }
      this.kfv = G;
      const r = { mfr: hex(mfr, 4), dev: hex(dev, 4), protected: prot, ok: !!G, chips: G ? G.chips : "?" };
      this.log(`K2000 flash ID: ${r.mfr} / ${r.dev} = ${r.chips} · protected: ${prot.join(", ") || "none"}` + (G ? ` · window ${hex(G.base)}` : ""));
      return r;
    }
    async kf_window(G) {                           // before any erase, read-only (same as engine.kf_window)
      const b = this.b, base = G.base;
      for (const o of [0x8000, 0x10000, 0x20000, 0x30000])
        if (o < G.size && !eq(await b.read(base + o, 64), await b.read(o, 64)))
          throw new Error(`flash window ${hex(base)} is not 00'0000 (differs at ${hex(o)}): nothing erased`);
      const span = G.span || G.size, kinds = new Set();
      for (let o = G.size; o < span; o += 0x4000) {
        const hi = await b.read(base + o + 0x100, 64), lo = await b.read(base + o % G.size + 0x100, 64);
        if (eq(hi, lo)) kinds.add("mirror");
        else if (allFF(hi)) kinds.add("empty");
        else throw new Error(`${G.chips}: data above 256 KB (at ${hex(o)}), the 256 KB file is not the whole flash: nothing erased`);
      }
      if (span > G.size) this.log(`${G.chips} above 256 KB: ${[...kinds].sort().join(" + ")}` + (kinds.size === 1 && kinds.has("mirror") ? " (A17/A18 tied)" : ""));
    }
    async kf_erase(s, timeout = 30000) {
      const F = await this.kf(), b = this.b, base = F.base;
      await b.c(base + 0xAAA, 0xAAAA); await b.c(base + 0x554, 0x5555); await b.c(base + 0xAAA, 0x8080);
      await b.c(base + 0xAAA, 0xAAAA); await b.c(base + 0x554, 0x5555); await b.c(base + s, 0x3030);
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        if (allFF(await b.read(base + s, 2))) {
          const d = await this.readback(base, s, F.sect);           // both chips really blank?
          let ev = 0, od = 0; for (let i = 0; i < d.length; i++) if (d[i] !== 0xFF) (i & 1 ? od++ : ev++);
          if (ev || od) { await b.c(base, 0xF0F0); throw new Error(`K2000 flash ${hex(s)} not erased: ${ev} even / ${od} odd bytes not FF`); }
          return;
        }
        await sleep(50);
      }
      await b.c(base, 0xF0F0);
      throw new Error(`K2000 flash erase timeout at ${hex(s)}`);
    }
    async kf_update(raw) {
      await this.kf_mon();
      const r = await this.kf_id();
      if (!r.ok) throw new Error(`flash ID ${r.mfr}/${r.dev} is not ${this.kf_expect()}: nothing erased`);
      if (r.protected.length) throw new Error(`protected sectors ${r.protected.join(", ")}: nothing erased`);
      const F = this.kfv;
      if (raw.length !== F.size) throw new Error(`file ${raw.length} bytes, flash ${F.size}: nothing erased`);
      await this.kf_window(F);
      const n = F.size / F.sect;
      for (let k = 0; k < n; k++) { this.prog(0.10 * k / n, `erase ${k + 1}/${n}`); await this.kf_erase(k * F.sect); }
      await this.programAt(F.base, 0, raw, f => this.prog(0.10 + 0.55 * f, `program ${Math.round(f * 100)}%`));
      const d = await this.readback(F.base, 0, F.size, f => this.prog(0.65 + 0.35 * f, `verify ${Math.round(f * 100)}%`));
      let bad = 0; for (let i = 0; i < d.length; i++) if (d[i] !== raw[i]) bad++;
      this.prog(1, "");
      this.log(`K2000 flash written · verify ${bad} diff`);
      return { ok: bad === 0, bad };
    }
  }

  // ---------------------------------------------------------------- Leonardo board check (port of engine.run_check)
  const COMP = [["cpu", "CPU", "Processeur C165 (BSL)", "C165 CPU (BSL)"], ["ser", "T232 · CN4", "Liaison série RS232", "RS232 serial link"],
    ["sup", "SUP", "Surveillance / reset (ADM691)", "Supervisor / reset (ADM691)"], ["cfg", "GAL · JP5", "Configuration de démarrage", "Startup configuration"],
    ["boot", "BOOT", "EPROM de démarrage", "Boot EPROM"], ["fl1", "FL1", "Flash programme 1", "Program flash 1"],
    ["fl2", "FL2", "Flash programme 2", "Program flash 2"], ["fw", "FW", "Firmware", "Firmware"],
    ["sram", "SRAM", "Mémoire de travail", "Work RAM"], ["can", "CAN", "Contrôleur CAN (SJA1000)", "CAN controller (SJA1000)"],
    ["lcdc", "LCDC", "Contrôleur écran (SED1354)", "Display controller (SED1354)"], ["pcmcia", "PCMCIA", "Lecteur carte mémoire", "Memory card slot"],
    ["bat", "BAT", "Batterie de sauvegarde", "Backup battery"]];
  // chip selects copied from BOOT (CS2 without READY so a missing WAIT never hangs the bus)
  const CS_CFG = { 1: [0xFE18, 0x0081, 0xFF14, 0x044D], 2: [0xFE1A, 0x2009, 0xFF16, 0x04B0], 4: [0xFE1E, 0x800B, 0xFF1A, 0x041D] };
  const RAM = 0xF00000, RAM_SIZE = 0x20000, CAN = 0x008000, LCDC = 0x3F0000, PCM_COMMON = 0x800000, PCM_ATTR = 0xC00000;
  const floating = d => { for (let i = 0; i < d.length; i++) if (i & 1 ? ![0x80, 0xA0, 0xC0, 0xE0, 0].includes(d[i]) : d[i] !== 0) return false; return true; };
  const P = Engine.prototype;
  P.cs = async function (n) { const [a, av, bc, bv] = CS_CFG[n]; await this.b.c(a, av); await this.b.c(bc, bv); };
  P.chk = function (key, status, detail = "") { this.check[key] = [status, detail]; this.emit("chk", { key, status, detail }); };
  P.test_sram = async function () {                       // non-destructive: every word touched is restored
    const b = this.b; await this.cs(4);
    const rd = a => b.read16(a), a0 = RAM + 0x1000, keep = await rd(a0);
    let badBits = 0;
    try { for (const w of [0x55AA, 0xAA55, 0x0102, 0x0408, 0x1020, 0x4080, 0xFFFF, 0x0000]) { await b.c(a0, w); badBits |= (await rd(a0)) ^ w; } }
    finally { await b.c(a0, keep); }
    const offs = [0]; for (let k = 1; k <= 16; k++) offs.push(1 << k);
    const saved = {}; for (const o of offs) saved[o] = await rd(RAM + o);
    const badAddr = []; let mirror = false;
    try {
      for (let i = 0; i < offs.length; i++) await b.c(RAM + offs[i], 0xA500 | i);
      for (let i = 0; i < offs.length; i++) {
        const got = await rd(RAM + offs[i]);
        if (got !== (0xA500 | i)) {
          const j = (got & 0xFF00) === 0xA500 && (got & 0xFF) < offs.length ? got & 0xFF : i;
          const line = offs[j] ? "A" + (Math.log2(offs[j]) | 0) : "A0";
          if (!badAddr.includes(line)) badAddr.push(line);
        }
      }
      mirror = (await rd(RAM + RAM_SIZE)) === 0xA500;
    } finally { for (const o of [...offs].reverse()) await b.c(RAM + o, saved[o]); }
    const ok = badBits === 0 && !badAddr.length;
    let det = ok ? "D0-D7, A0-A16 OK" : badBits ? "data lines " + [...Array(16).keys()].filter(k => badBits >> k & 1).map(k => "D" + k % 8).join(",") : "address lines " + badAddr.join(",");
    det += mirror ? " · 128 KB" : " · size?";
    this.log(`SRAM test: ${det}`); return [ok, det];
  };
  P.test_can = async function () {
    const b = this.b; await this.cs(1);
    const r1 = await b.read(CAN, 32); await b.read(CAN, 32);
    const mode = r1[0], sr = r1[2];
    if (floating(r1) || r1.every(x => x === 0xFF) || r1.every(x => x === 0)) return [false, `no answer (MOD ${hex(mode, 2)})`];
    if (!(mode & 1)) await b.c(CAN, mode | 1);
    const keep = r1[4] | r1[5] << 8, bad = [];
    try { for (const w of [0xAA55, 0x55AA, 0x0FF0]) { await b.c(CAN + 4, w); const got = await b.read16(CAN + 4); if (got !== w) bad.push(`${hex(w, 4)}->${hex(got, 4)}`); } }
    finally { await b.c(CAN + 4, keep); }
    const det = `MOD ${hex(mode, 2)} · SR ${hex(sr, 2)} · ` + (bad.length ? "R/W " + bad.join(" ") : "ACR/AMR R/W OK");
    this.log(`CAN test: ${det}`); return [!bad.length, det];
  };
  P.test_lcdc = async function () {
    const b = this.b; await this.cs(2);
    const r1 = await b.read(LCDC, 16), r2 = await b.read(LCDC, 16), rev = r1[0];
    const ok = eq(r1, r2) && !floating(r1) && rev !== 0 && rev !== 0xFF;
    const det = ok ? `REG[00]=${hex(rev, 2)} (product ${(rev >> 2).toString(2).padStart(6, "0")}, rev ${rev & 3})` : `no stable answer (REG[00]=${hex(rev, 2)})`;
    this.log(`LCDC test: ${det}`); return [ok, det];
  };
  P.test_pcmcia = async function () {
    const b = this.b; await this.cs(4);
    const a1 = await b.read(PCM_ATTR, 32), a2 = await b.read(PCM_ATTR, 32), c1 = await b.read(PCM_COMMON, 16);
    const cis = a1.filter((_, i) => !(i & 1));
    if (eq(a1, a2) && [0x01, 0x17, 0x18].includes(cis[0]) && cis[1] !== 0 && cis[1] !== 0xFF)
      return [true, `card present · CIS tuple ${hex(cis[0], 2)} len ${cis[1]}`];
    if (eq(a1, a2) && eq(c1, await b.read(PCM_COMMON, 16)) && c1.some(x => x !== 0xFF && x !== 0)) return [true, "card without CIS"];
    return [null, "no card inserted (insert one to test the slot)"];
  };
  // ---------------------------------------------------------------- K2000 RTC-H check
  // Map from the firmware start-up (00'05C4): SYSCON |= 84h, ADDRSEL1=0406h BUSCON1=04AFh (CS1 = 04'0000-07'FFFF,
  // 16-bit, 256 KB = SRAM U8+U9), ADDRSEL2=0804h BUSCON2=060Bh (CS2 = 08'0000, 8-bit I/O). In BSL no CS1 is active,
  // so 04'0000 shows the flash mirror; the SRAM test opens CS1 for its duration only and closes it again.
  const K2K_COMP = [["cpu", "U1", "Processeur C167CR (BSL)", "C167CR CPU (BSL)"], ["ser", "U16 · X176", "Liaison série RS232", "RS232 serial link"],
    ["sup", "U10", "Surveillance / reset (MAX691)", "Supervisor / reset (MAX691)"], ["cfg", "RP0H", "Configuration de démarrage", "Startup configuration"],
    ["flash", "U11 + U12", "Flash programme (2 × AM29F010B / 040B)", "Program flash (2 × AM29F010B / 040B)"], ["fw", "FW", "Programme", "Program"],
    ["sram", "U8 + U9", "Mémoire de travail (2 × CY62128)", "Work RAM (2 × CY62128)"], ["bat", "BT1", "Batterie de sauvegarde", "Backup battery"]];
  const CLK = { 7: 4, 6: 3, 5: 2, 4: 5, 3: 1, 2: 1.5, 1: 0.5, 0: 2.5 };
  P.test_k2k_sram = async function () {                 // non-destructive: every word touched is restored
    const b = this.b, A1 = 0xFE18, B1 = 0xFF14, base = 0x040000;
    const a1 = await b.read16(A1), b1 = await b.read16(B1);
    const before = await b.read(base, 16);                 // flash mirror while CS1 is closed
    let badBits = 0; const badAddr = [];
    await b.c(A1, 0x0406); await b.c(B1, 0x04AF);          // open CS1 exactly as the firmware does
    try {
      const a0 = base + 0x1000, keep = await b.read16(a0);
      try {
        const pats = [0x55AA, 0xAA55, 0xFFFF, 0x0000]; for (let k = 0; k < 16; k++) pats.push(1 << k);
        for (const w of pats) { await b.c(a0, w); badBits |= (await b.read16(a0)) ^ w; }
      } finally { await b.c(a0, keep); }
      const offs = [0]; for (let k = 1; k <= 17; k++) offs.push(1 << k);
      const saved = {}; for (const o of offs) saved[o] = await b.read16(base + o);
      try {
        for (let i = 0; i < offs.length; i++) await b.c(base + offs[i], 0xA500 | i);
        for (let i = 0; i < offs.length; i++) {
          const got = await b.read16(base + offs[i]);
          if (got !== (0xA500 | i)) {
            const j = (got & 0xFF00) === 0xA500 && (got & 0xFF) < offs.length ? got & 0xFF : i;
            const line = offs[j] ? "A" + (Math.log2(offs[j]) | 0) : "A0";
            if (!badAddr.includes(line)) badAddr.push(line);
          }
        }
      } finally { for (const o of [...offs].reverse()) await b.c(base + o, saved[o]); }
    } finally { await b.c(B1, b1); await b.c(A1, a1); }   // close CS1: 04'0000 is the flash mirror again
    const back = eq(await b.read(base, 16), before);
    const ok = badBits === 0 && !badAddr.length && back;
    const det = !back ? "CS1 not closed again" : ok ? "D0-D15, A1-A17 OK · 256 KB" :
      badBits ? "data lines " + [...Array(16).keys()].filter(k => badBits >> k & 1).map(k => "D" + k).join(",") + (badBits & 0xFF && badBits >> 8 ? "" : badBits & 0xFF ? " (U8/U9 even)" : " (U8/U9 odd)")
        : "address lines " + badAddr.join(",");
    this.log(`K2000 SRAM test: ${det}`); return [ok, det];
  };
  P.run_check_k2k = async function () {
    const b = this.need();
    this.check = {};
    for (const [k] of K2K_COMP) this.chk(k, "wait");
    this.chk("cpu", "run"); const ok = await b.ping();
    this.chk("cpu", ok ? "ok" : "bad", this.ident ? `BSL ident ${hex(this.ident, 2)}` : "BSL");
    this.chk("ser", ok ? "ok" : "bad", "X176 · 19200");
    this.chk("sup", "run"); let good = true;
    for (let i = 0; i < 10; i++) { good = good && await b.ping(); await sleep(1000); this.prog((i + 1) / 30, "SUP"); }
    this.chk("sup", good ? "ok" : "bad", "10 s");
    const rp = await b.read16(RP0H), cs = (rp >> 1) & 3, sal = (rp >> 3) & 3, k = CLK[(rp >> 5) & 7];
    const cfgOk = (cs === 0 || cs === 3) && (sal === 0 || sal === 2);   // firmware needs CS2..CS0 and A19..A16
    this.chk("cfg", cfgOk ? "ok" : "bad", `RP0H ${hex(rp, 4)} · CPU ${5 * k} MHz (5 MHz × ${k})`);
    this.chk("flash", "run"); this.prog(0.4, "FLASH");
    let r; try { r = await this.kf_id(); } catch (e) { r = { ok: false, mfr: "?", dev: e.message, protected: [] }; }
    this.chk("flash", r.ok && !r.protected.length ? "ok" : "bad",
      r.ok ? (r.protected.length ? `protected: ${r.protected.join(", ")}` : `ID ${r.mfr} / ${r.dev} · 0 protected`) : `ID ${r.mfr} / ${r.dev} (expected ${this.kf_expect()})`);
    this.chk("fw", "run"); this.prog(0.55, "FW");
    const z = await this.zero(), v = await b.read(z, 4), rtx = await b.read(z + 0xCCE6, 7);
    const rtxOk = String.fromCharCode(...rtx) === "RTX-166";
    this.chk("fw", v[0] === 0xFA ? "ok" : "bad", v[0] === 0xFA ? `JMPS ${hex(v[1], 2)}:${hex(v[2] | v[3] << 8, 4)}${rtxOk ? " · RTX-166" : ""}` : "no program (no reset vector)");
    this.chk("sram", "run"); this.prog(0.7, "SRAM");
    try { r = await this.test_k2k_sram(); } catch (e) { r = [false, e.message]; }
    this.chk("sram", r[0] ? "ok" : "bad", r[1]);
    this.chk("bat", "na", "—");
    this.prog(1, "");
    const d = new Date();
    this.last = { date: d.toISOString().slice(0, 16).replace("T", " "), boot: "—", app: rtxOk ? "RTX-166" : "—", desc: "" };
    const vals = Object.values(this.check);
    return { ok: vals.filter(x => x[0] === "ok").length, bad: vals.filter(x => x[0] === "bad").length, boot: "—", app: this.last.app, desc: "" };
  };
  P.run_check = async function () {
    const b = this.need();
    if (this.B.flash) return this.run_check_k2k();
    if (!this.B.leo) throw new Error("Leonardo only");
    this.check = {};
    for (const [k] of COMP) this.chk(k, "wait");
    this.chk("cpu", "run"); let ok = await b.ping();
    this.chk("cpu", ok ? "ok" : "bad", this.ident ? `BSL ident ${hex(this.ident, 2)}` : "BSL");
    this.chk("ser", ok ? "ok" : "bad", "CN4 · 19200");
    this.chk("sup", "run"); let good = true;
    for (let i = 0; i < 10; i++) { good = good && await b.ping(); await sleep(1000); this.prog((i + 1) / 40, "SUP"); }
    this.chk("sup", good ? "ok" : "bad", "10 s");
    const rp = await b.read16(RP0H), bc0 = await b.read16(0xFF0C);
    this.chk("cfg", rp === 0x00F7 && bc0 === 0x0600 ? "ok" : "bad", `RP0H ${hex(rp, 4)} · BUSCON0 ${hex(bc0, 4)}`);
    this.chk("boot", "run");
    const boot = new Uint8Array(0x4000);
    for (let a = 0; a < 0x4000; a += 1024) { boot.set(await b.read(a, 1024), a); this.prog(0.25 + 0.4 * a / 0x4000, "BOOT"); }
    const bh = parseHeader(boot.subarray(0x1F0, 0x280));
    this.chk("boot", bh ? "ok" : "bad", bh ? "V" + bh.version : "—");
    for (const [key, base] of [["fl1", 0x400000], ["fl2", 0x500000]]) {
      this.chk(key, "run"); let fine = true;
      for (const off of [0, 0x40000, 0x80000, 0xC0000]) { const d1 = await b.read(base + off, 64), d2 = await b.read(base + off, 64); fine = fine && eq(d1, d2) && !floating(d1); }
      this.chk(key, fine ? "ok" : "bad", "M29F800AB");
    }
    this.prog(0.85, "FW");
    const ah = parseHeader(await b.read(0x4001F0, 0x90));
    this.chk("fw", ah ? "ok" : "bad", ah ? `V${ah.version} · ${ah.desc.slice(0, 30)}` : "no program header");
    for (const [key, fn] of [["sram", "test_sram"], ["can", "test_can"], ["lcdc", "test_lcdc"], ["pcmcia", "test_pcmcia"]]) {
      this.chk(key, "run");
      let r; try { r = await this[fn](); } catch (e) { r = [false, e.message]; }
      this.chk(key, r[0] === null ? "na" : r[0] ? "ok" : "bad", r[1]);
    }
    this.chk("bat", "na", "battery test on the PC version");
    this.prog(1, "");
    const d = new Date();
    this.last = { date: d.toISOString().slice(0, 16).replace("T", " "), boot: bh ? `${bh.tag} V${bh.version}` : "—",
      app: ah ? `${ah.tag} V${ah.version}` : "—", desc: ah ? ah.desc : "" };
    const vals = Object.values(this.check);
    return { ok: vals.filter(v => v[0] === "ok").length, bad: vals.filter(v => v[0] === "bad").length, boot: this.last.boot, app: this.last.app, desc: this.last.desc };
  };
  P.report_html = function (serial, lang, version) {
    if (!this.last) throw new Error("no check yet");
    const fr = lang === "fr", e = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const lab = { ok: ["Bon", "Good"], bad: ["Défectueux", "Faulty"], na: ["Non testé", "Not tested"], wait: ["—", "—"], run: ["—", "—"] };
    const rows = (this.B.flash ? K2K_COMP : COMP).map(([k, code, f, en]) => { const [st, det] = this.check[k] || ["na", ""];
      return `<tr class="${st}"><td>${code}</td><td>${fr ? f : en}</td><td>${lab[st][fr ? 0 : 1]}</td><td>${e(det)}</td></tr>`; }).join("");
    const nBad = Object.values(this.check).filter(v => v[0] === "bad").length;
    const verdict = nBad ? (fr ? `CARTE DÉFECTUEUSE (${nBad})` : `BOARD FAULTY (${nBad})`) : (fr ? "CARTE BONNE" : "BOARD GOOD");
    return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>PiCoTextio ${e(serial)}</title>
<style>body{font:14px 'Segoe UI',Arial;margin:20px;color:#2d2a3e;background:#f4f1ec}.card{background:#fff;border-radius:18px;padding:20px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #eee;padding:7px;text-align:left}
.ok td:nth-child(3){color:#1f8a4c;font-weight:600}.bad td:nth-child(3){color:#c8423b;font-weight:700}.na{color:#999}
.v{font-size:21px;font-weight:800;color:${nBad ? "#c8423b" : "#1f8a4c"}}</style>
<div class="card"><h1>PiCoTextio · ${fr ? "Rapport de vérification" : "Board check report"}</h1>
<p>${e(this.B.name)} · ${e(this.B.cpu)}<br>${fr ? "N° de carte" : "Board no."}: <b>${e(serial)}</b> · ${this.last.date}<br>
BOOT ${e(this.last.boot)} · FW ${e(this.last.app)} ${e(this.last.desc)}</p><p class="v">${verdict}</p>
<table><tr><th>Code</th><th>${fr ? "Composant" : "Component"}</th><th>${fr ? "Résultat" : "Result"}</th><th>${fr ? "Détail" : "Detail"}</th></tr>${rows}</table>
<p style="margin-top:20px;color:#888;font-size:12px">${fr ? "Généré par" : "Generated by"} PiCoTextio ${e(version)} · © PiCo Electronic</p></div>`;
  };

  G.PCT_ENGINE = { Engine, BOARDS, parseHeader, IDS, COMP, K2K_COMP };
})(typeof window !== "undefined" ? window : globalThis);
