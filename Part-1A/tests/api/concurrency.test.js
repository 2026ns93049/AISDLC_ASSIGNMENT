'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const test = require('node:test');
const { withApp } = require('../support');

test('concurrent changes are serialized and a rejection does not poison the queue', async () => {
  await withApp(async ({ request, file }) => {
    const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 0 };
    await request('POST', '/products', product);
    const increases = await Promise.all([2, 3].map((quantity) =>
      request('POST', '/products/A/increase', { quantity })));
    assert.deepEqual(increases.map((result) => result.status), [200, 200]);
    assert.equal((await request('GET', '/products/A')).body.quantity, 10);
    await request('POST', '/products/A/decrease', { quantity: 5 });
    const decreases = await Promise.all([4, 4].map((quantity) =>
      request('POST', '/products/A/decrease', { quantity })));
    assert.deepEqual(decreases.map((result) => result.status).sort(), [200, 409]);
    assert.equal((await request('GET', '/products/A')).body.quantity, 1);
    const before = await fs.readFile(file);
    assert.equal((await request('POST', '/products/A/decrease', { quantity: 2 })).status, 409);
    assert.deepEqual(await fs.readFile(file), before);
    assert.equal((await request('POST', '/products/A/increase', { quantity: 1 })).body.quantity, 2);
  });
});

test('read overlapping an uncommitted mutation observes a complete serial state', async () => {
  let resume;
  let reached;
  const paused = new Promise((resolve) => { reached = resolve; });
  const released = new Promise((resolve) => { resume = resolve; });
  let shouldPause = false;
  const operations = { ...fs, rename: async (...args) => {
    if (shouldPause) { reached(); await released; }
    return fs.rename(...args);
  } };
  await withApp(async ({ request }) => {
    const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 0 };
    await request('POST', '/products', product);
    shouldPause = true;
    const mutation = request('POST', '/products/A/increase', { quantity: 1 });
    await paused;
    const read = request('GET', '/products/A');
    resume();
    assert.equal((await mutation).body.quantity, 6);
    const result = await read;
    assert.ok([5, 6].includes(result.body.quantity));
    assert.deepEqual(result.body, { ...product, quantity: result.body.quantity });
    assert.equal((await request('GET', '/products/A')).body.quantity, 6);
  }, operations);
});
