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
      flash: { base: 0x040000, size: 0x40000, sect: 0x8000, mfr: 0x0101, dev: 0x2020, chips: "2 × AM29F010B" } },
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
    async disconnect() { const t = this.t; this.t = null; this.b = null; this.ident = null; this.monX8 = false; if (t) try { await t.close(); } catch (e) {} }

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
        const d = await b.read(this.B.flash.base, 16);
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

    // ---------------------------------------------------------------- K2000 flash (2 x Am29F010B, x8 + x8)
    async kf() {
      const F = this.B.flash; if (!F) throw new Error("no flash write for " + this.B.name);
      const b = this.need();
      if (!this.monX8) {
        if (!eq(await b.read(ST.ORG, ST.STAGE2_X8.length), ST.STAGE2_X8)) throw new Error("the monitor in the board is not the K2000 one: power-cycle and connect again");
        this.monX8 = true;
      }
      return F;
    }
    async kf_id() {
      const F = await this.kf(), b = this.b, base = F.base;
      let mfr, dev; const prot = [];
      try {
        await b.c(base + 0xAAA, 0xAAAA); await b.c(base + 0x554, 0x5555); await b.c(base + 0xAAA, 0x9090);
        const d = await b.read(base, 4); mfr = d[0] | d[1] << 8; dev = d[2] | d[3] << 8;
        for (let s = 0; s < F.size; s += F.sect) { const w = await b.read(base + s + 4, 2); if ((w[0] | w[1]) & 1) prot.push(hex(s)); }
      } finally { await b.c(base, 0xF0F0); }
      const r = { mfr: hex(mfr, 4), dev: hex(dev, 4), protected: prot, ok: mfr === F.mfr && dev === F.dev };
      this.log(`K2000 flash ID: ${r.mfr} / ${r.dev} · protected: ${prot.join(", ") || "none"}`);
      return r;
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
      const F = await this.kf();
      const r = await this.kf_id();
      if (!r.ok) throw new Error(`flash ID ${r.mfr}/${r.dev} is not ${F.chips}: nothing erased`);
      if (r.protected.length) throw new Error(`protected sectors ${r.protected.join(", ")}: nothing erased`);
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

  G.PCT_ENGINE = { Engine, BOARDS, parseHeader, IDS };
})(typeof window !== "undefined" ? window : globalThis);
