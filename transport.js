// PiCoTextio web - byte transports. Same interface for all:
//   open(baud) · write(Uint8Array) · read(n, timeoutMs) -> Uint8Array (may be shorter on timeout) · purge() · close()
// FtdiUsb  : WebUSB + own FTDI driver (Android phone with OTG cable; FT232R / FT-X)
// WebSerial: Web Serial API (desktop Chrome on the PC's COM port, for bench tests)
(function (G) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // byte queue with waiters, shared by the transports
  class Fifo {
    constructor() { this.q = []; this.w = null; this.err = null; }
    push(u8) { for (const b of u8) this.q.push(b); if (this.w) { const w = this.w; this.w = null; w(); } }
    fail(e) { this.err = e; if (this.w) { const w = this.w; this.w = null; w(); } }
    async take(n, timeoutMs) {
      const t0 = Date.now();
      while (this.q.length < n && !this.err) {
        const left = timeoutMs - (Date.now() - t0);
        if (left <= 0) break;
        await new Promise(r => { this.w = r; setTimeout(r, Math.min(left, 50)); });
      }
      if (this.err && this.q.length < n) throw this.err;
      return Uint8Array.from(this.q.splice(0, Math.min(n, this.q.length)));
    }
    clear() { this.q.length = 0; }
  }

  // ---------------------------------------------------------------- FTDI over WebUSB
  // Vendor requests (FTDI AN232B-x / libftdi): 0 reset/purge, 1 modem ctrl, 2 flow, 3 baud, 4 data, 9 latency, 0x90 read EEPROM.
  const FRAC = [0, 3, 2, 4, 1, 5, 6, 7];           // eighths -> FTDI sub-integer code
  function ftdiDivisor(baud) {                       // FT232R / FT-X: 3 MHz base, 1/8 steps
    const d8 = Math.round(3000000 * 8 / baud);
    let div = d8 >> 3, frac = d8 & 7;
    let enc = div | (FRAC[frac] << 14);
    if (div === 1 && frac === 0) enc = 1; else if (div === 0) enc = 0;
    return { value: enc & 0xFFFF, index: (enc >> 16) & 1 };
  }

  class FtdiUsb {
    constructor(dev) { this.dev = dev; this.fifo = new Fifo(); this.closed = false; this.kind = "usb"; }
    static supported() { return !!(G.navigator && navigator.usb); }
    static async devices() { return FtdiUsb.supported() ? (await navigator.usb.getDevices()).filter(d => d.vendorId === 0x0403) : []; }
    static async request() { return navigator.usb.requestDevice({ filters: [{ vendorId: 0x0403 }] }); }
    get name() { return this.dev.productName || "FTDI USB-serial"; }
    ctrl(request, value, index = 1) {
      return this.dev.controlTransferOut({ requestType: "vendor", recipient: "device", request, value, index });
    }
    async open(baud) {
      const d = this.dev;
      if (!d.opened) await d.open();
      if (!d.configuration) await d.selectConfiguration(1);
      await d.claimInterface(0);
      const alt = d.configuration.interfaces[0].alternate;
      this.inEp = alt.endpoints.find(e => e.direction === "in");
      this.outEp = alt.endpoints.find(e => e.direction === "out");
      this.psize = this.inEp.packetSize || 64;
      await this.ctrl(0, 0);                                     // reset
      const dv = ftdiDivisor(baud);
      await this.ctrl(3, dv.value, dv.index);                    // baud (19200 -> 0x809C)
      await this.ctrl(4, 0x0008);                                // 8 data, no parity, 1 stop
      await this.ctrl(2, 0, 1);                                  // no flow control
      await this.ctrl(1, 0x0303);                                // DTR + RTS on (as pyserial does)
      await this.ctrl(9, 2);                                     // latency 2 ms
      await this.purge();
      this.pump();
    }
    async inverted() {
      // EEPROM word 5, high byte = "invert" bits (FT232R / FT-X only). null when it cannot tell.
      const major = this.dev.deviceVersionMajor;
      if (major !== 6 && major !== 16) return null;
      try {
        const r = await this.dev.controlTransferIn({ requestType: "vendor", recipient: "device", request: 0x90, value: 0, index: 5 }, 2);
        const w = r.data.getUint8(0) | (r.data.getUint8(1) << 8), inv = w >> 8;
        return ["TXD", "RXD", "RTS", "CTS", "DTR", "DSR", "DCD", "RI"].filter((_, b) => inv >> b & 1);
      } catch (e) { return null; }
    }
    async pump() {                                               // one continuous read: 2 status bytes per packet
      const ep = this.inEp.endpointNumber, ps = this.psize;
      while (!this.closed) {
        try {
          const r = await this.dev.transferIn(ep, ps * 8);
          const u = new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength);
          for (let i = 0; i < u.length; i += ps) {
            const c = u.subarray(i + 2, Math.min(i + ps, u.length));
            if (c.length) this.fifo.push(c);
          }
        } catch (e) { if (!this.closed) this.fifo.fail(new Error("USB: " + e.message)); return; }
      }
    }
    async write(u8) { await this.dev.transferOut(this.outEp.endpointNumber, u8); }
    read(n, timeoutMs = 2000) { return this.fifo.take(n, timeoutMs); }
    async purge() { this.fifo.clear(); await this.ctrl(0, 1); await this.ctrl(0, 2); }
    async close() { this.closed = true; try { await this.dev.releaseInterface(0); } catch (e) {} try { await this.dev.close(); } catch (e) {} }
  }

  // ---------------------------------------------------------------- Web Serial (desktop)
  class WebSerial {
    constructor(port) { this.port = port; this.fifo = new Fifo(); this.closed = false; this.kind = "serial"; }
    static supported() { return !!(G.navigator && navigator.serial); }
    static async request() { return navigator.serial.requestPort(); }
    get name() { const i = this.port.getInfo ? this.port.getInfo() : {}; return i.usbVendorId === 0x0403 ? "FTDI USB-serial" : "Port série"; }
    async open(baud) {
      if (!this.port.readable) await this.port.open({ baudRate: baud, bufferSize: 65536 });
      this.writer = this.port.writable.getWriter();
      this.reader = this.port.readable.getReader();
      (async () => {
        try { while (!this.closed) { const { value, done } = await this.reader.read(); if (done) break; if (value) this.fifo.push(value); } }
        catch (e) { if (!this.closed) this.fifo.fail(new Error("serial: " + e.message)); }
      })();
    }
    async inverted() { return null; }
    write(u8) { return this.writer.write(u8); }
    read(n, timeoutMs = 2000) { return this.fifo.take(n, timeoutMs); }
    async purge() { this.fifo.clear(); }
    async close() {
      this.closed = true;
      try { await this.reader.cancel(); this.reader.releaseLock(); } catch (e) {}
      try { this.writer.releaseLock(); } catch (e) {}
      try { await this.port.close(); } catch (e) {}
    }
  }

  // ---------------------------------------------------------------- MD5 (RFC 1321), for file fingerprints
  function md5(u8) {
    const K = new Uint32Array(64), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
    const n = u8.length, len = ((n + 8 >> 6) + 1) << 6, m = new Uint8Array(len);
    m.set(u8); m[n] = 0x80;
    const bits = n * 8; for (let i = 0; i < 8; i++) m[len - 8 + i] = Math.floor(bits / 2 ** (8 * i)) & 0xFF;
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const W = new Uint32Array(16), dv = new DataView(m.buffer);
    for (let off = 0; off < len; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        const s = S[(i >> 4) * 4 + (i & 3)];
        F = (F + A + K[i] + W[g]) >>> 0;
        A = D; D = C; C = B; B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    return [a0, b0, c0, d0].map(x => [0, 1, 2, 3].map(i => ((x >>> (8 * i)) & 0xFF).toString(16).padStart(2, "0")).join("")).join("");
  }

  G.PCT_T = { Fifo, FtdiUsb, WebSerial, ftdiDivisor, md5, sleep };
})(typeof window !== "undefined" ? window : globalThis);
