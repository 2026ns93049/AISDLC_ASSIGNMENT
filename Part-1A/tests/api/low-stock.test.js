'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { withApp } = require('../support');

test('low-stock API returns exact products in list order', async () => {
  await withApp(async ({ request }) => {
    assert.deepEqual(await request('GET', '/low-stock'), { status: 200, body: [] });
    const products = [
      { id: 'b', name: 'Bean', quantity: 3, reorderThreshold: 2 },
      { id: 'a', name: 'Rice', quantity: 2, reorderThreshold: 2 },
      { id: 'A', name: 'Tea', quantity: 0, reorderThreshold: 0 },
      { id: 'C', name: 'Corn', quantity: 1, reorderThreshold: 2 },
    ];
    for (const product of products) await request('POST', '/products', product);
    assert.deepEqual(await request('GET', '/low-stock'),
      { status: 200, body: [products[2], products[3], products[1]] });
    assert.deepEqual((await request('GET', '/products')).body,
      [products[2], products[3], products[1], products[0]]);
  });
});
