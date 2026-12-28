// Opens our font files and checks that every Tamil, Devanagari and Chinese letter on the site is really inside.
// node --test tests/fonts.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const ROOT = path.join(__dirname, "..");
const CMAP = 0; // these three are the WOFF2 format's own numbers for tables
const GLYF = 10;
const LOCA = 11;

// The characters a WOFF2 font can draw: unpack it, find its "cmap" table, read the ranges in it.
function characters(file) {
  const b = fs.readFileSync(file);
  let at = 48;
  const base128 = () => {
    let v = 0;
    for (;;) {
      const x = b[at++];
      v = v * 128 + (x & 127);
      if (!(x & 128)) return v;
    }
  };
  let offset = 0;
  let cmap = -1;
  for (let n = b.readUInt16BE(12); n > 0; n--) {
    const flags = b[at++];
    const tag = flags & 63;
    const version = flags >> 6;
    if (tag === 63) at += 4;
    let length = base128();
    const packed = tag === GLYF || tag === LOCA ? version !== 3 : version !== 0;
    if (packed) length = base128();
    if (tag === CMAP) cmap = offset;
    offset += length;
  }
  const t = zlib.brotliDecompressSync(b.subarray(at, at + b.readUInt32BE(20))).subarray(cmap);
  const out = new Set();
  for (let k = 0; k < t.readUInt16BE(2); k++) {
    const s = t.subarray(t.readUInt32BE(4 + k * 8 + 4));
    if (s.readUInt16BE(0) === 12) {
      for (let g = 0; g < s.readUInt32BE(12); g++) for (let c = s.readUInt32BE(16 + g * 12); c <= s.readUInt32BE(20 + g * 12); c++) out.add(c);
    } else if (s.readUInt16BE(0) === 4) {
      const n = s.readUInt16BE(6);
      for (let i = 0; i < n; i += 2) {
        const [end, start, delta, ro] = [14 + i, 16 + n + i, 16 + 2 * n + i, 16 + 3 * n + i].map((p) => s.readUInt16BE(p));
        for (let c = start; c <= end && c < 0xffff; c++) {
          const glyph = ro ? s.readUInt16BE(16 + 3 * n + i + ro + (c - start) * 2) : (c + delta) & 0xffff;
          if (glyph) out.add(c);
        }
      }
    }
  }
  return out;
}

function siteLetters() {
  const seen = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(html|js)$/.test(e.name)) for (const ch of fs.readFileSync(p, "utf8")) seen.add(ch.codePointAt(0));
    }
  };
  for (const d of ["home", "study/site", "games/site", "stories/site", "fun/site"]) walk(path.join(ROOT, d));
  return [...seen];
}

const letters = siteLetters();
for (const [name, ranges, least] of [
  ["tamil", [[0x0b80, 0x0bff]], 50],
  ["devanagari", [[0x0900, 0x097f]], 50],
  ["han", [[0x3000, 0x30ff], [0x4e00, 0x9fff], [0xff00, 0xffef]], 100],
]) {
  test(`${name}: every letter the site shows is in our font`, () => {
    const have = characters(path.join(ROOT, `home/fonts/${name}.woff2`));
    const used = letters.filter((c) => ranges.some(([a, b]) => c >= a && c <= b));
    assert.ok(used.length >= least, `only ${used.length} letters found on the site`);
    assert.deepEqual(used.filter((c) => !have.has(c)).map((c) => String.fromCodePoint(c)), []);
  });
}
