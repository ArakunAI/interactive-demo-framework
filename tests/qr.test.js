import assert from 'node:assert/strict';
import { test } from 'node:test';
import { qrMatrix, qrSvg } from '../src/qr.js';

// Rows of a code another encoder made for the same text, at level M with mask 5.
// It is the code that was on the slides of the first talk, and phones scanned it.
const REFERENCE = [
  '11111110011101110010001111111',
  '10000010111000010110101000001',
  '10111010110010101000001011101',
];

const row = (grid, y) => grid[y].map(on => (on ? 1 : 0)).join('');

test('matches a known code', () => {
  const grid = qrMatrix('https://arakun-demo.rikvisser.dev', 5);
  assert.equal(grid.length, 29);
  REFERENCE.forEach((expected, y) => assert.equal(row(grid, y), expected, 'row ' + y));
});

test('the size grows with the text', () => {
  assert.equal(qrMatrix('a').length, 21);
  assert.equal(qrMatrix('https://demo.arakun.dev').length, 25);
  assert.equal(qrMatrix('x'.repeat(213)).length, 57);
  assert.throws(() => qrMatrix('x'.repeat(214)), /Too long/);
});

test('every code has its three finders and the dark module', () => {
  for (const text of ['a', 'https://demo.arakun.dev', 'x'.repeat(100), 'x'.repeat(213)]) {
    const grid = qrMatrix(text), size = grid.length;
    for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      assert.equal(row(grid, y).slice(x, x + 7), '1111111');
      assert.equal(row(grid, y + 1).slice(x, x + 7), '1000001');
      assert.equal(row(grid, y + 3).slice(x, x + 7), '1011101');
    }
    assert.equal(grid[size - 8][8], true);
  }
});

test('the svg is a square with a quiet border', () => {
  const svg = qrSvg('https://demo.arakun.dev');
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 29 29"/);
  assert.ok(!svg.includes('<script'));
});
