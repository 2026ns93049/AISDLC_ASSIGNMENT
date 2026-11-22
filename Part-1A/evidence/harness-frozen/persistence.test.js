'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const test = require('node:test');
const {
  armHook, assertError, assertResponse, createFixture, fileState, normalStopService,
  releaseHook, removeFixture, request, startService, stopService, waitForHook,
} = require('./support');

const product = { id: 'A', name: 'Tea', quantity: 5, reorderThreshold: 2 };
const original = JSON.stringify({ products: [product] });
const registration = { id: 'B', name: 'Beans', quantity: 0, reorderThreshold: 0 };

async function withService(initial, options, run) {
  const fixture = await createFixture(initial);
  let service;
  try {
    service = await startService(fixture, options);
    await run(service, fixture);
  } finally {
    if (service) await stopService(service);
    await removeFixture(fixture);
  }
}

test('FR-010-011: qualified restart and first-use absence', async () => {
  const fixture = await createFixture();
  let service;
  try {
    service = await startService(fixture);
    assertResponse(await request(service.port, 'GET', '/products'), 200, []);
    assertResponse(await request(service.port, 'POST', '/products', product), 201, product);
    assert.deepEqual(JSON.parse((await fileState(fixture.inventory)).toString()), { products: [product] });
    await normalStopService(service);
    service = await startService(fixture);
    assertResponse(await request(service.port, 'GET', '/products/A'), 200, product);
    await normalStopService(service);
    await fs.unlink(fixture.inventory);
    service = await startService(fixture);
    assertResponse(await request(service.port, 'GET', '/products'), 200, []);
  } finally {
    if (service) await stopService(service);
    await removeFixture(fixture);
  }
});

test('FR-010-011: known-unexpected absence and invalid persisted fixtures', async () => {
  await withService(original, {}, async (service, fixture) => {
    assertResponse(await request(service.port, 'GET', '/products/A'), 200, product);
    await fs.unlink(fixture.inventory);
    assertError(await request(service.port, 'GET', '/products'), 500, 'STORAGE_ERROR', fixture.inventory);
  });
  const invalid = [
    '{',
    JSON.stringify({}),
    JSON.stringify({ products: [], extra: true }),
    ...Object.keys(product).map((field) => {
      const partial = { ...product };
      delete partial[field];
      return JSON.stringify({ products: [partial] });
    }),
    JSON.stringify({ products: [{ ...product, extra: true }] }),
    JSON.stringify({ products: [product, product] }),
    JSON.stringify({ products: [{ ...product, quantity: -1 }] }),
  ];
  for (const contents of invalid) {
    await withService(contents, {}, async (service, fixture) => {
      assertError(await request(service.port, 'GET', '/products'), 500, 'STORAGE_ERROR', fixture.inventory);
      assertError(await request(service.port, 'GET', '/products/bad.id'),
        400, 'INVALID_INPUT', fixture.inventory);
      assertError(await request(service.port, 'POST', '/products', '{', { 'content-type': 'text/plain' }),
        415, 'UNSUPPORTED_MEDIA_TYPE', fixture.inventory);
      assertError(await request(service.port, 'POST', '/products', '{'),
        400, 'INVALID_INPUT', fixture.inventory);
      assertError(await request(service.port, 'POST', '/products', { ...registration, name: '' }),
        400, 'INVALID_INPUT', fixture.inventory);
      assert.equal((await fileState(fixture.inventory)).toString(), contents);
    });
  }
});

test('FR-009, FR-012: overlapping increases, decreases and competing registrations', async () => {
  await withService(original, {}, async (service, fixture) => {
    const increases = await Promise.all([
      request(service.port, 'POST', '/products/A/increase', { quantity: 2 }),
      request(service.port, 'POST', '/products/A/increase', { quantity: 3 }),
    ]);
    assert.ok(increases.every((response) => response.status === 200));
    const quantities = increases.map((response) => response.body.quantity).sort((a, b) => a - b);
    assert.ok((quantities[0] === 7 || quantities[0] === 8) && quantities[1] === 10);
    for (const response of increases) {
      assertResponse(response, 200, { ...product, quantity: response.body.quantity });
    }
    assertResponse(await request(service.port, 'GET', '/products/A'), 200, { ...product, quantity: 10 });
    const decreases = await Promise.all([
      request(service.port, 'POST', '/products/A/decrease', { quantity: 9 }),
      request(service.port, 'POST', '/products/A/decrease', { quantity: 9 }),
    ]);
    assert.deepEqual(decreases.map((response) => response.status).sort(), [200, 409]);
    assertResponse(decreases.find((response) => response.status === 200), 200, { ...product, quantity: 1 });
    const rejected = decreases.find((response) => response.status === 409);
    assertError(rejected, 409, 'INSUFFICIENT_STOCK', fixture.inventory);
    assertResponse(await request(service.port, 'GET', '/products/A'), 200, { ...product, quantity: 1 });
    const candidates = [
      { ...registration, name: 'First' },
      { ...registration, name: 'Second', quantity: 1 },
    ];
    const responses = await Promise.all(candidates.map((candidate) =>
      request(service.port, 'POST', '/products', candidate)));
    assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
    const winner = candidates[responses.findIndex((response) => response.status === 201)];
    assertResponse(responses.find((response) => response.status === 201), 201, winner);
    assertError(responses.find((response) => response.status === 409),
      409, 'DUPLICATE_PRODUCT', fixture.inventory);
    assertResponse(await request(service.port, 'GET', '/products'),
      200, [{ ...product, quantity: 1 }, winner]);
    const persisted = JSON.parse((await fileState(fixture.inventory)).toString());
    assert.deepEqual(Object.keys(persisted), ['products']);
    assert.deepEqual(persisted.products.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      [{ ...product, quantity: 1 }, winner]);
  });
});

test('FR-009, FR-013: rejected writes and equivalent state comparisons', async () => {
  await withService(undefined, {}, async (service, fixture) => {
    assertError(await request(service.port, 'POST', '/products/A/decrease', { quantity: 0 }),
      400, 'INVALID_INPUT', fixture.inventory);
    assert.equal(await fileState(fixture.inventory), null);
  });
  const observed = [];
  for (let iteration = 0; iteration < 2; iteration += 1) {
    await withService(original, {}, async (service, fixture) => {
      const before = await fileState(fixture.inventory);
      assertError(await request(service.port, 'POST', '/products/A/decrease', { quantity: 6 }),
        409, 'INSUFFICIENT_STOCK', fixture.inventory);
      assert.deepEqual(await fileState(fixture.inventory), before);
      const response = await request(service.port, 'POST', '/products', registration);
      assertResponse(response, 201, registration);
      observed.push({ status: response.status, body: response.body,
        state: JSON.parse((await fileState(fixture.inventory)).toString()) });
    });
  }
  assert.deepEqual(observed[0], observed[1]);
});

for (const hook of ['temp-create', 'temp-write']) {
  for (const initial of [undefined, original]) {
    test(`FR-011: ${hook} failure before replacement preserves ${initial === undefined ? 'absence' : 'bytes'}`, async () => {
      await withService(initial, { faults: true }, async (service, fixture) => {
        const before = await fileState(fixture.inventory);
        const after = await armHook(service, hook);
        const response = await request(service.port, 'POST', '/products', registration);
        await waitForHook(service, 'fired', hook, after);
        assertError(response, 500, 'STORAGE_ERROR', fixture.inventory);
        assert.deepEqual(await fileState(fixture.inventory), before);
      });
    });
  }
}

test('FR-011: cleanup failure following a write failure preserves live bytes', async () => {
  await withService(original, { faults: true }, async (service, fixture) => {
    const before = await fileState(fixture.inventory);
    const writeAfter = await armHook(service, 'temp-write');
    const cleanupAfter = await armHook(service, 'temp-cleanup');
    const response = await request(service.port, 'POST', '/products', registration);
    await waitForHook(service, 'fired', 'temp-write', writeAfter);
    await waitForHook(service, 'fired', 'temp-cleanup', cleanupAfter);
    assertError(response, 500, 'STORAGE_ERROR', fixture.inventory);
    assert.deepEqual(await fileState(fixture.inventory), before);
  });
});

test('FR-010: unreadable existing inventory is a storage error', async () => {
  await withService(original, { faults: true }, async (service, fixture) => {
    const after = await armHook(service, 'live-read');
    assertError(await request(service.port, 'GET', '/products'), 500, 'STORAGE_ERROR', fixture.inventory);
    await waitForHook(service, 'fired', 'live-read', after);
    assert.deepEqual(await fileState(fixture.inventory), Buffer.from(original));
  });
});

test('FR-011: replacement error and after-replacement error are reported', async () => {
  for (const hook of ['replace-error', 'replace-after']) {
    await withService(original, { faults: true }, async (service, fixture) => {
      const after = await armHook(service, hook);
      const response = await request(service.port, 'POST', '/products', registration);
      await waitForHook(service, 'fired', hook, after);
      assertError(response, 500, 'STORAGE_ERROR', fixture.inventory);
      if (hook === 'replace-after') {
        assertResponse(await request(service.port, 'GET', '/products/B'), 200, registration);
      }
    });
  }
});

test('FR-010-011: reopen and validate each post-uncertainty fixture', async () => {
  const fixtures = [
    null,
    '{',
    JSON.stringify({}),
    JSON.stringify({ products: [], extra: true }),
    ...Object.keys(product).map((field) => {
      const partial = { ...product };
      delete partial[field];
      return JSON.stringify({ products: [partial] });
    }),
    JSON.stringify({ products: [{ ...product, extra: true }] }),
  ];
  for (const contents of fixtures) {
    await withService(original, { faults: true }, async (service, fixture) => {
      const after = await armHook(service, 'replace-after');
      const response = await request(service.port, 'POST', '/products', registration);
      await waitForHook(service, 'fired', 'replace-after', after);
      assertError(response, 500, 'STORAGE_ERROR', fixture.inventory);
      if (contents === null) await fs.unlink(fixture.inventory);
      else await fs.writeFile(fixture.inventory, contents);
      assertError(await request(service.port, 'GET', '/products'), 500, 'STORAGE_ERROR', fixture.inventory);
    });
  }
  await withService(original, { faults: true }, async (service, fixture) => {
    const after = await armHook(service, 'replace-error');
    assertError(await request(service.port, 'POST', '/products', registration),
      500, 'STORAGE_ERROR', fixture.inventory);
    await waitForHook(service, 'fired', 'replace-error', after);
    await fs.writeFile(fixture.inventory, original);
    assertResponse(await request(service.port, 'GET', '/products/A'), 200, product);
  });
  await withService(original, { faults: true }, async (service, fixture) => {
    const after = await armHook(service, 'replace-after');
    assertError(await request(service.port, 'POST', '/products', registration),
      500, 'STORAGE_ERROR', fixture.inventory);
    await waitForHook(service, 'fired', 'replace-after', after);
    await fs.writeFile(fixture.inventory, JSON.stringify({ products: [] }));
    assertResponse(await request(service.port, 'GET', '/products'), 200, []);
  });
});

test('FR-011: unreadable inventory after uncertainty is a storage error', async () => {
  await withService(original, { faults: true }, async (service, fixture) => {
    const after = await armHook(service, 'replace-after');
    assertError(await request(service.port, 'POST', '/products', registration),
      500, 'STORAGE_ERROR', fixture.inventory);
    await waitForHook(service, 'fired', 'replace-after', after);
    const readAfter = await armHook(service, 'live-read');
    assertError(await request(service.port, 'GET', '/products'), 500, 'STORAGE_ERROR', fixture.inventory);
    await waitForHook(service, 'fired', 'live-read', readAfter);
  });
});

test('FR-012: read overlapping an in-progress mutation follows a valid serial order', async () => {
  await withService(original, { faults: true }, async (service, fixture) => {
    const after = await armHook(service, 'pause-replacement');
    const mutation = request(service.port, 'POST', '/products/A/increase', { quantity: 1 });
    await waitForHook(service, 'fired', 'pause-replacement', after);
    const overlappingRead = request(service.port, 'GET', '/products/A');
    await releaseHook(service, 'pause-replacement');
    assertResponse(await mutation, 200, { ...product, quantity: 6 });
    const read = await overlappingRead;
    assert.equal(read.status, 200);
    assert.ok(read.body.quantity === 5 || read.body.quantity === 6);
    assertResponse(read, 200, { ...product, quantity: read.body.quantity });
    assertResponse(await request(service.port, 'GET', '/products/A'), 200, { ...product, quantity: 6 });
    assert.deepEqual(JSON.parse((await fileState(fixture.inventory)).toString()),
      { products: [{ ...product, quantity: 6 }] });
  });
});
