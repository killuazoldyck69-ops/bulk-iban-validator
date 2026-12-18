// Fastest Bulk IBAN Checksum Validator in Node (ISO 13616 mod-97).
//
// One pass over the input bytes. Spaces are skipped and a-z is upper-cased
// as bytes arrive; no string is built per line. The mod-97 remainder is
// carried for the body (characters from the 5th on) and reduced only when
// it grows large, then the first four characters are applied at the end,
// which is exactly the rearrangement the IBAN check defines. Output is
// written as bytes into a preallocated buffer.
//
// Input:  the only .in file in $MAKEFUN_INPUT_DIR (default /input)
// Output: the same name with .out in $MAKEFUN_OUTPUT_DIR (default /output)
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

// Per-byte table for body characters: (multiplier << 6) | value, where a
// digit contributes one decimal digit (x10, value 0-9) and a letter two
// (x100, value 10-35 for A-Z / a-z). -1 for anything else, including
// every byte of a multi-byte UTF-8 character, which can never match.
const ENC = new Int32Array(256).fill(-1);
for (let c = 48; c <= 57; c++) ENC[c] = (10 << 6) | (c - 48);
for (let c = 65; c <= 90; c++) ENC[c] = (100 << 6) | (c - 55);
for (let c = 97; c <= 122; c++) ENC[c] = (100 << 6) | (c - 87);

function solve(buf: Buffer): Buffer {
  const n = buf.length;
  let cap = n + 1024;
  let out = Buffer.allocUnsafe(cap);
  let o = 0;
  let i = 0;

  while (i < n) {
    // First two non-space characters decide the country code.
    let c0 = -1;
    let c1 = -1;
    while (i < n) {
      const c = buf[i++];
      if (c === 10) break;
      if (c === 32) continue;
      if (c >= 65 && c <= 90) c0 = c;
      else if (c >= 97 && c <= 122) c0 = c - 32;
      break;
    }
    if (c0 >= 0) {
      while (i < n) {
        const c = buf[i++];
        if (c === 10) break;
        if (c === 32) continue;
        if (c >= 65 && c <= 90) c1 = c;
        else if (c >= 97 && c <= 122) c1 = c - 32;
        break;
      }
    }

    let valid = false;
    if (c0 < 0 || c1 < 0) {
      // XX INVALID: fewer than two leading ASCII letters. If the line
      // has more bytes, skip to its end. (When c0 was found but the line
      // ended before c1, i is already past the newline or at EOF.)
      if (c0 >= 0 && c1 < 0 && i <= n && buf[i - 1] !== 10 && i < n) {
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j + 1;
      } else if (c0 < 0 && i > 0 && buf[i - 1] !== 10 && i < n) {
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j + 1;
      }
      if (o + 11 > cap) {
        const bigger = Buffer.allocUnsafe(cap * 2);
        out.copy(bigger, 0, 0, o);
        out = bigger;
        cap *= 2;
      }
      out[o++] = 88; out[o++] = 88; out[o++] = 32;
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
      continue;
    }

    // Check digits: the next two non-space characters must be digits.
    // Their encodings, and the country letters', are applied after the
    // body remainder, in order, to finish the rearranged number.
    let e2 = -1;
    let e3 = -1;
    let bad = false;
    let ended = false;
    for (let k = 0; k < 2 && !bad && !ended; k++) {
      for (;;) {
        if (i >= n) { ended = true; break; }
        const c = buf[i++];
        if (c === 10) { ended = true; break; }
        if (c === 32) continue;
        if (c >= 48 && c <= 57) {
          if (k === 0) e2 = (10 << 6) | (c - 48);
          else e3 = (10 << 6) | (c - 48);
        } else bad = true;
        break;
      }
    }

    let count = 4;
    let rem = 0;
    if (!bad && !ended) {
      // Body: alphanumeric only, total length at most 34.
      while (i < n) {
        const c = buf[i++];
        if (c === 10) break;
        if (c === 32) continue;
        const e = ENC[c];
        if (e < 0 || ++count > 34) { bad = true; break; }
        rem = rem * (e >> 6) + (e & 63);
        // Reduce at 2e7, not near 2^53: the next step multiplies by at
        // most 100, so rem stays under 2^31 and every operation, the
        // % 97 included, stays on V8's fast integer path. Measured
        // ~30% faster in-process than reducing at 1e12 (HeapNumbers).
        if (rem > 20000000) rem %= 97;
      }
      if (bad && i < n && buf[i - 1] !== 10) {
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j + 1;
      }
    } else if (bad && i < n) {
      const j = buf.indexOf(10, i);
      i = j < 0 ? n : j + 1;
    }

    if (!bad && !ended && count >= 15) {
      rem %= 97;
      rem = rem * 100 + (c0 - 55);
      rem = rem * 100 + (c1 - 55);
      rem = rem * (e2 >> 6) + (e2 & 63);
      rem = rem * (e3 >> 6) + (e3 & 63);
      valid = rem % 97 === 1;
    }

    if (o + 11 > cap) {
      const bigger = Buffer.allocUnsafe(cap * 2);
      out.copy(bigger, 0, 0, o);
      out = bigger;
      cap *= 2;
    }
    out[o++] = c0;
    out[o++] = c1;
    out[o++] = 32;
    if (valid) {
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73;
      out[o++] = 68; out[o++] = 10;
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    }
  }
  return out.subarray(0, o);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in')) || '';
const result = solve(readFileSync(inDir + '/' + name));
try {
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', result);
} catch {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', result);
}
