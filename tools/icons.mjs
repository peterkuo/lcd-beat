import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const BG = [0xb4, 0xc0, 0x96, 0xff];
const GHOST = [0x9e, 0xac, 0x82, 0xff];
const INK = [0x1e, 0x27, 0x1b, 0xff];

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function renderPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      let col = BG;
      // 3-lane LCD segments + bottom catcher bar
      if (ny > 0.20 && ny < 0.34 && nx > 0.16 && nx < 0.32) col = INK;
      if (ny > 0.42 && ny < 0.56 && nx > 0.42 && nx < 0.58) col = INK;
      if (ny > 0.20 && ny < 0.34 && nx > 0.68 && nx < 0.84) col = GHOST;
      if (ny > 0.72 && ny < 0.86 && nx > 0.36 && nx < 0.64) col = INK;
      const off = row + 1 + x * 4;
      raw[off] = col[0]; raw[off + 1] = col[1]; raw[off + 2] = col[2]; raw[off + 3] = col[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

for (const size of [180, 192, 512]) {
  writeFileSync(new URL(`../icons/app-${size}.png`, import.meta.url), renderPng(size));
}
