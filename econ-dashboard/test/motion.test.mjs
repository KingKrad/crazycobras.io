import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// The repo root's package.json makes .js files ES modules, so run the browser script in a sandbox.
const ctx = { module: { exports: {} } };
vm.runInNewContext(readFileSync(new URL('../site/motion.js', import.meta.url), 'utf8'), ctx);
const M = ctx.module.exports;

test('ease ends', () => {
  assert.equal(M.ease.out(0), 0);
  assert.equal(M.ease.out(1), 1);
  assert.ok(Math.abs(M.ease.inOut(0.5) - 0.5) < 1e-9);
});

test('lerp', () => {
  assert.equal(M.lerp(2, 10, 0.25), 4);
});

test('once', () => {
  assert.equal(M.once('a'), true);
  assert.equal(M.once('a'), false);
  assert.equal(M.once('b'), true);
});

test('tween off is instant', () => {
  ctx.location = { search: '?motion=off' };
  const calls = [];
  M.tween(450, (p) => calls.push(p));
  assert.deepEqual(calls, [1]);
  delete ctx.location;
});
