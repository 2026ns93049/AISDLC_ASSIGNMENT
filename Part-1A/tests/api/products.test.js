'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { withApp } = require('../support');

test('register, retrieve, list and reject duplicate products', async () => {
  await withApp(async ({ request }) => {
    assert.deepEqual(await request('GET', '/products'), { status: 200, body: [] });
    const products = ['b', 'A', 'a'].map((id) => ({ id, name: ' Tea ', quantity: 0, reorderThreshold: 0 }));
    for (const product of products) {
      assert.deepEqual(await request('POST', '/products', product), { status: 201, body: product });
    }
    assert.deepEqual(await request('GET', '/products'), { status: 200, body: [products[1], products[2], products[0]] });
    assert.deepEqual(await request('GET', '/products/A'), { status: 200, body: products[1] });
    assert.equal((await request('GET', '/products/missing')).body.error.code, 'PRODUCT_NOT_FOUND');
    const duplicate = await request('POST', '/products', products[1]);
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.error.code, 'DUPLICATE_PRODUCT');
  });
});
