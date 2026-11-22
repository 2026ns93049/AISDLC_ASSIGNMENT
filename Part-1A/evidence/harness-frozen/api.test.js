'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {
  assertError, assertResponse, createFixture, fileState, removeFixture,
  request, startService, stopService,
} = require('./support');

async function withService(run) {
  const fixture = await createFixture();
  let service;
  try {
    service = await startService(fixture);
    await run(service.port, fixture);
  } finally {
    if (service) await stopService(service);
    await removeFixture(fixture);
  }
}

test('FR-001-008, FR-015: registration, retrieval, stock and ordered low stock', async () => {
  await withService(async (port, fixture) => {
    assertResponse(await request(port, 'GET', '/products'), 200, []);
    assertResponse(await request(port, 'GET', '/low-stock'), 200, []);
    const products = [
      { id: 'b', name: 'Bean', quantity: 3, reorderThreshold: 2 },
      { id: 'A', name: 'Tea', quantity: 0, reorderThreshold: 0 },
      { id: 'a', name: 'Rice', quantity: 2, reorderThreshold: 2 },
      { id: 'C', name: 'Corn', quantity: 1, reorderThreshold: 2 },
    ];
    for (const product of products) {
      assertResponse(await request(port, 'POST', '/products', product), 201, product);
    }
    assertResponse(await request(port, 'GET', '/products'),
      200, [products[1], products[3], products[2], products[0]]);
    assertResponse(await request(port, 'GET', '/low-stock'), 200, [products[1], products[3], products[2]]);
    assertResponse(await request(port, 'GET', '/products/A'), 200, products[1]);
    assertError(await request(port, 'GET', '/products/MISSING'), 404, 'PRODUCT_NOT_FOUND', fixture.inventory);

    const beforeDuplicate = await fileState(fixture.inventory);
    assertError(await request(port, 'POST', '/products', products[1]), 409, 'DUPLICATE_PRODUCT', fixture.inventory);
    assert.deepEqual(await fileState(fixture.inventory), beforeDuplicate);
    const increased = { ...products[1], quantity: 3 };
    assertResponse(await request(port, 'POST', '/products/A/increase', { quantity: 3 }), 200, increased);
    assertResponse(await request(port, 'POST', '/products/A/decrease', { quantity: 3 }), 200, products[1]);
    const beforeUnderflow = await fileState(fixture.inventory);
    assertError(await request(port, 'POST', '/products/A/decrease', { quantity: 1 }),
      409, 'INSUFFICIENT_STOCK', fixture.inventory);
    assert.deepEqual(await fileState(fixture.inventory), beforeUnderflow);
  });
});

test('FR-002-004, FR-007, FR-009, FR-014: boundaries and invalid requests', async () => {
  await withService(async (port, fixture) => {
    const name = ` ${'x'.repeat(198)} `;
    const product = { id: 'X'.repeat(64), name, quantity: 1000000, reorderThreshold: 1000000 };
    assertResponse(await request(port, 'POST', '/products', product), 201, product);
    const before = await fileState(fixture.inventory);
    const invalidProducts = [
      { id: '', name: 'Tea', quantity: 0, reorderThreshold: 0 },
      { id: 'X'.repeat(65), name: 'Tea', quantity: 0, reorderThreshold: 0 },
      { id: 'bad.id', name: 'Tea', quantity: 0, reorderThreshold: 0 },
      { id: 'n1', name: '', quantity: 0, reorderThreshold: 0 },
      { id: 'n2', name: ' \t\u00a0', quantity: 0, reorderThreshold: 0 },
      { id: 'n3', name: 'x'.repeat(201), quantity: 0, reorderThreshold: 0 },
      { id: 'n4', name: '\ud800', quantity: 0, reorderThreshold: 0 },
      { id: 'q1', name: 'Tea', quantity: -1, reorderThreshold: 0 },
      { id: 'q2', name: 'Tea', quantity: 1.5, reorderThreshold: 0 },
      { id: 'q3', name: 'Tea', quantity: 1000001, reorderThreshold: 0 },
      { id: 'q4', name: 'Tea', quantity: 0, reorderThreshold: -1 },
      { id: 'q5', name: 'Tea', quantity: 0, reorderThreshold: 1000001 },
      { id: 'q6', name: 'Tea', quantity: '0', reorderThreshold: 0 },
      { id: 'q7', name: 'Tea', quantity: 0 },
      { id: 'q8', name: 'Tea', quantity: 0, reorderThreshold: 0, extra: true },
    ];
    for (const body of invalidProducts) {
      assertError(await request(port, 'POST', '/products', body), 400, 'INVALID_INPUT', fixture.inventory);
      assert.deepEqual(await fileState(fixture.inventory), before);
    }
    for (const body of [{ quantity: 0 }, { quantity: -1 }, { quantity: 1.5 },
      { quantity: 1000001 }, {}, { quantity: 1, extra: true }]) {
      assertError(await request(port, 'POST', `/products/${product.id}/decrease`, body),
        400, 'INVALID_INPUT', fixture.inventory);
      assert.deepEqual(await fileState(fixture.inventory), before);
    }
    assertError(await request(port, 'POST', `/products/${product.id}/increase`, { quantity: 1 }),
      400, 'INVALID_INPUT', fixture.inventory);
    assert.deepEqual(await fileState(fixture.inventory), before);
    const zero = { id: 'zero', name: 'Z', quantity: 0, reorderThreshold: 0 };
    assertResponse(await request(port, 'POST', '/products', zero,
      { 'content-type': 'application/json; charset=utf-8' }), 201, zero);
    assertResponse(await request(port, 'POST', '/products/zero/increase', { quantity: 1000000 }),
      200, { ...zero, quantity: 1000000 });
    const unicode = { id: 'unicode', name: '\u{1f600}'.repeat(200), quantity: 0, reorderThreshold: 0 };
    assertResponse(await request(port, 'POST', '/products', unicode), 201, unicode);
  });
});

test('FR-009, FR-013-015: error contract, precedence and equivalent outcomes', async () => {
  await withService(async (port, fixture) => {
    const first = await request(port, 'POST', '/products', '{', { 'content-type': 'text/plain' });
    assertError(first, 415, 'UNSUPPORTED_MEDIA_TYPE', fixture.inventory);
    assertError(await request(port, 'POST', '/products', '{}', { 'content-type': null }),
      415, 'UNSUPPORTED_MEDIA_TYPE', fixture.inventory);
    assertError(await request(port, 'POST', '/products', '{'), 400, 'INVALID_INPUT', fixture.inventory);
    const invalid = { id: 'id', name: '', quantity: 0, reorderThreshold: 0 };
    const a = await request(port, 'POST', '/products', invalid);
    const b = await request(port, 'POST', '/products', invalid);
    assertError(a, 400, 'INVALID_INPUT', fixture.inventory);
    assert.equal(b.status, a.status);
    assert.deepEqual(b.body, a.body);
    assert.equal(await fileState(fixture.inventory), null);
    assertError(await request(port, 'GET', '/products/bad.id'), 400, 'INVALID_INPUT', fixture.inventory);
    assertError(await request(port, 'POST', '/products/missing/increase', { quantity: 0 }),
      400, 'INVALID_INPUT', fixture.inventory);
    assertError(await request(port, 'POST', '/products/missing/increase', { quantity: 1 }),
      404, 'PRODUCT_NOT_FOUND', fixture.inventory);
    assert.equal(await fileState(fixture.inventory), null);
  });
});
