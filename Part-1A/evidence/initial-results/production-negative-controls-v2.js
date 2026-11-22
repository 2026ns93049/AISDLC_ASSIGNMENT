'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {
  armHook, createFixture, removeFixture, releaseHook, request,
  startService, stopService, waitForHook,
} = require('../../validation/harness/support');

const hooks = ['temp-create', 'temp-write', 'temp-cleanup', 'replace-error',
  'replace-after', 'live-read', 'pause-replacement'];

async function main() {
  const project = path.resolve(__dirname, '..', '..');
  process.env.HARNESS_PRODUCTION_AUTHORIZED = 'yes';
  process.env.HARNESS_PORT_ENV = 'PORT';
  process.env.HARNESS_INVENTORY_ENV = 'INVENTORY_FILE';
  process.env.HARNESS_NAMESPACE_VERIFIED = 'yes';
  process.env.HARNESS_FAULT_PRELOAD = path.join(project, 'validation', 'harness', 'fault-preload.js');
  process.env.NODE_OPTIONS = `--require="${path.join(__dirname, 'unrelated-preload.js').replace(/\\/g, '\\\\')}"`;
  const fixture = await createFixture();
  await fs.mkdir(path.join(fixture.directory, 'outside'));
  let service;
  try {
    service = await startService(fixture, { faults: true });
    for (let index = 0; index < hooks.length; index += 1) {
      const hook = hooks[index];
      const after = await armHook(service, hook);
      if (hook === 'temp-cleanup') await armHook(service, 'temp-write');
      const beforeNegative = service.messages.length;
      await new Promise((resolve, reject) => service.child.send(
        { type: 'unrelated-negative-control', hook }, (error) => error ? reject(error) : resolve()));
      let negative;
      for (let attempt = 0; attempt < 100; attempt += 1) {
        negative = service.messages.slice(beforeNegative).find((message) =>
          message.type === 'unrelated-negative-control-result' && message.hook === hook);
        if (negative) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      assert.ok(negative, `unrelated control timed out for ${hook}`);
      assert.equal(negative.ok, true, negative.error);
      assert.equal(service.messages.slice(beforeNegative).filter((message) =>
        message.type === 'inventory-harness' && message.action === 'fired').length, 0,
      `unrelated operation fired ${hook}`);
      const product = { id: `N${index}`, name: 'Probe', quantity: 0, reorderThreshold: 0 };
      const operation = hook === 'live-read'
        ? request(service.port, 'GET', '/products')
        : request(service.port, 'POST', '/products', product);
      const event = await waitForHook(service, 'fired', hook, after);
      assert.equal(event.simulated, true);
      if (hook === 'live-read') assert.equal(event.target, fixture.inventory);
      else {
        assert.equal(path.dirname(event.target), fixture.directory);
        assert.match(path.basename(event.target), /^\.inventory\.json\.inventory-tmp-[0-9]+\.tmp$/);
      }
      if (hook === 'temp-cleanup') await waitForHook(service, 'fired', 'temp-write', after);
      if (hook === 'pause-replacement') await releaseHook(service, hook);
      const response = await operation;
      assert.equal(response.status, hook === 'pause-replacement' ? 201 : 500);
      if (response.status === 500) assert.equal(response.body.error.code, 'STORAGE_ERROR');
      console.log(`PASS ${hook}: unrelated operations unaffected; production hook fired on ${event.target}`);
    }
  } finally {
    if (service) await stopService(service);
    await removeFixture(fixture);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
