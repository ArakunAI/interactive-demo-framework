// A small QR code encoder: bytes, error correction level M, versions 1 to 10 (up to 213
// bytes, far more than a link needs). The Worker draws the deck's codes with it, so the
// code on a slide always matches the address the demo is really served from.
// The method is the one in ISO/IEC 18004; tests/qr.test.js checks the output against it.

// Per version, at level M: all codewords, error correction codewords per block, blocks.
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const EC_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

// GF(256) with the polynomial x^8 + x^4 + x^3 + x^2 + 1.
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x; LOG[x] = i;
  x <<= 1;
  if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

// The Reed-Solomon remainder of `data` for `degree` error correction codewords.
function remainder(data, degree) {
  let gen = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= mul(gen[j], EXP[i]);
    }
    gen = next;
  }
  const rem = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    for (let j = 0; j < degree; j++) rem[j] ^= mul(gen[j + 1], factor);
  }
  return rem;
}

function codewords(bytes, version) {
  const blocks = BLOCKS[version - 1], ec = EC_PER_BLOCK[version - 1];
  const capacity = TOTAL[version - 1] - ec * blocks;
  const bits = [];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(4, 4); // byte mode
  push(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) push(byte, 8);
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, bit) => (a << 1) | bit, 0));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

  // Split into blocks (the last ones are one byte longer), then deal the bytes out in turn.
  const short = Math.floor(capacity / blocks), longBlocks = capacity % blocks;
  const dataBlocks = [], ecBlocks = [];
  for (let i = 0, at = 0; i < blocks; i++) {
    const size = short + (i >= blocks - longBlocks ? 1 : 0);
    dataBlocks.push(data.slice(at, at + size));
    ecBlocks.push(remainder(dataBlocks[i], ec));
    at += size;
  }
  const out = [];
  for (let i = 0; i <= short; i++) for (const block of dataBlocks) if (i < block.length) out.push(block[i]);
  for (let i = 0; i < ec; i++) for (const block of ecBlocks) out.push(block[i]);
  return out;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// How hard a grid is to scan: long runs, 2×2 blocks, shapes that look like a finder, and
// an uneven share of dark modules. Lower is better.
function penalty(grid) {
  const size = grid.length;
  let score = 0, dark = 0;
  const line = get => {
    let run = 1, history = '';
    for (let i = 0; i < size; i++) {
      history += get(i) ? '1' : '0';
      if (i && get(i) === get(i - 1)) { run++; if (run === 5) score += 3; else if (run > 5) score++; }
      else run = 1;
    }
    for (const shape of ['10111010000', '00001011101']) {
      for (let at = history.indexOf(shape); at !== -1; at = history.indexOf(shape, at + 1)) score += 40;
    }
  };
  for (let i = 0; i < size; i++) {
    line(x => grid[i][x]);
    line(y => grid[y][i]);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (grid[y][x]) dark++;
      if (x + 1 < size && y + 1 < size && grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) score += 3;
    }
  }
  return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
}

/**
 * The code for `text` as a grid of booleans, true for a dark module.
 * `mask` is only for the tests; left out, the grid that scans best is picked.
 */
export function qrMatrix(text, mask) {
  const bytes = new TextEncoder().encode(text);
  const version = TOTAL.findIndex((total, i) =>
    bytes.length <= Math.floor(((total - EC_PER_BLOCK[i] * BLOCKS[i]) * 8 - 4 - (i < 9 ? 8 : 16)) / 8)) + 1;
  if (!version) throw new Error('Too long for a QR code here: ' + bytes.length + ' bytes, the most is 213.');
  const size = 17 + 4 * version;
  const grid = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, dark) => { grid[y][x] = Boolean(dark); fixed[y][x] = true; };

  // Timing lines, then the three finders with their light border, then the alignment squares.
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy, ring = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, ring !== 2 && ring !== 4);
      }
    }
  }
  const align = ALIGN[version - 1], last = align.length - 1;
  align.forEach((cx, i) => align.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; // a finder is there
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));

  const bit = (value, i) => ((value >>> i) & 1) === 1;
  // 15 bits that say which mask and error correction level this code uses, written twice.
  const drawFormat = m => {
    let rem = m; // level M is 00, so the five data bits are the mask alone
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((m << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) set(8, i, bit(bits, i));
    set(8, 7, bit(bits, 6)); set(8, 8, bit(bits, 7)); set(7, 8, bit(bits, 8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(bits, i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(bits, i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(bits, i));
    set(8, size - 8, true);
  };
  drawFormat(0); // reserves the cells; the real bits come with the mask
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, bit(bits, i)); set(b, a, bit(bits, i));
    }
  }

  // The data runs up and down in two-module columns, from the bottom right corner.
  const data = codewords(bytes, version);
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!fixed[y][x] && n < data.length * 8) { grid[y][x] = bit(data[n >>> 3], 7 - (n & 7)); n++; }
      }
    }
  }

  const applyMask = m => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[m](x, y)) grid[y][x] = !grid[y][x];
  };
  let best = mask ?? 0;
  if (mask === undefined) {
    let lowest = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m); drawFormat(m);
      const score = penalty(grid);
      if (score < lowest) { lowest = score; best = m; }
      applyMask(m); // the same mask twice puts the grid back
    }
  }
  applyMask(best); drawFormat(best);
  return grid;
}

/** The code as an SVG: dark modules on white, with a quiet border of two modules. */
export function qrSvg(text, { dark = '#0b0b0b', light = '#ffffff', border = 2 } = {}) {
  const grid = qrMatrix(text), size = grid.length + border * 2;
  let path = '';
  grid.forEach((row, y) => row.forEach((on, x) => { if (on) path += 'M' + (x + border) + ' ' + (y + border) + 'h1v1h-1z'; }));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges">' +
    '<rect width="100%" height="100%" fill="' + light + '"/><path fill="' + dark + '" d="' + path + '"/></svg>';
}
