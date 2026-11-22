'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { withApp } = require('../support');

test('stock adjustment API returns results and specified errors', async () => {
  await withApp(async ({ request }) => {
    const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 0 };
    assert.equal((await request('POST', '/products', product)).status, 201);
    assert.deepEqual(await request('POST', '/products/A/increase', { quantity: 3 }),
      { status: 200, body: { ...product, quantity: 8 } });
    assert.deepEqual(await request('POST', '/products/A/decrease', { quantity: 8 }),
      { status: 200, body: { ...product, quantity: 0 } });
    const underflow = await request('POST', '/products/A/decrease', { quantity: 1 });
    assert.equal(underflow.status, 409);
    assert.equal(underflow.body.error.code, 'INSUFFICIENT_STOCK');
    assert.equal((await request('POST', '/products/A/increase', { quantity: 0 })).body.error.code, 'INVALID_INPUT');
    assert.equal((await request('POST', '/products/missing/increase', { quantity: 1 })).body.error.code, 'PRODUCT_NOT_FOUND');
    assert.equal((await request('POST', '/products/missing/increase', { quantity: 0 })).body.error.code, 'INVALID_INPUT');
  });
});
