'use strict';

const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const target = String.raw`
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const live = process.env.PROBE_INVENTORY;
const root = path.dirname(live);
const prefix = '.' + path.basename(live) + '.inventory-tmp-';

async function negatives() {
  const unrelated = path.join(root, 'unrelated.tmp');
  const handle = await fs.open(unrelated, 'wx');
  await handle.writeFile('unrelated');
  await handle.close();
  assert.equal(await fs.readFile(unrelated, 'utf8'), 'unrelated');
  const renamed = path.join(root, 'unrelated-renamed.tmp');
  await fs.rename(unrelated, renamed);
  assert.equal(await fs.readFile(renamed, 'utf8'), 'unrelated');
  await fs.unlink(renamed);
  const outside = path.join(root, 'outside', prefix + '99.tmp');
  const other = await fs.open(outside, 'wx');
  await other.writeFile('outside');
  await other.close();
  assert.equal(await fs.readFile(outside, 'utf8'), 'outside');
  await fs.unlink(outside);
  const otherInventory = path.join(root, '.another.json.inventory-tmp-77.tmp');
  const different = await fs.open(otherInventory, 'wx');
  await different.writeFile('other inventory');
  await different.close();
  await fs.unlink(otherInventory);
}

process.on('message', async (message) => {
  if (!message || message.type !== 'synthetic-target') return;
  if (message.action === 'stop') { process.disconnect(); return; }
  if (message.action !== 'run') return;
  const hook = message.hook;
  const temp = path.join(root, prefix + message.index + '.tmp');
  try {
    await fs.writeFile(live, 'old');
    await negatives();
    process.send({ type: 'synthetic', action: 'negative-controls-complete', hook });
    if (hook === 'temp-create') {
      await assert.rejects(fs.open(temp, 'wx'), { code: 'EIO' });
      await assert.rejects(fs.stat(temp), { code: 'ENOENT' });
    } else if (hook === 'live-read') {
      await assert.rejects(fs.readFile(live), { code: 'EIO' });
      assert.equal(await fs.readFile(live, 'utf8'), 'old');
    } else {
      const handle = await fs.open(temp, 'wx');
      if (hook === 'temp-write' || hook === 'write-and-cleanup') {
        await assert.rejects(handle.writeFile('new'), { code: 'EIO' });
        await handle.close();
        if (hook === 'write-and-cleanup') {
          await assert.rejects(fs.unlink(temp), { code: 'EIO' });
        }
        await fs.unlink(temp);
      } else {
        await handle.writeFile('new');
        await handle.close();
        if (hook === 'temp-cleanup') {
          await assert.rejects(fs.unlink(temp), { code: 'EIO' });
          assert.equal(await fs.readFile(temp, 'utf8'), 'new');
          await fs.unlink(temp);
        } else if (hook === 'pause-replacement') {
          await fs.rename(temp, live);
          assert.equal(await fs.readFile(live, 'utf8'), 'new');
        } else {
          await assert.rejects(fs.rename(temp, live), { code: 'EIO' });
          assert.equal(await fs.readFile(live, 'utf8'), hook === 'replace-after' ? 'new' : 'old');
          if (hook === 'replace-error') await fs.unlink(temp);
        }
      }
    }
    process.send({ type: 'synthetic', action: 'done', hook });
  } catch (error) {
    process.send({ type: 'synthetic', action: 'failed', hook, error: error.stack },
      () => { process.exitCode = 1; process.disconnect(); });
  }
});
process.send({ type: 'synthetic', action: 'ready' });
`;

const hooks = [
  'temp-create', 'temp-write', 'temp-cleanup', 'replace-error',
  'replace-after', 'live-read', 'pause-replacement',
];

test('preload refuses unverified namespace ownership', () => {
  const env = { ...process.env, HARNESS_INVENTORY_ENV: 'PROBE_INVENTORY',
    PROBE_INVENTORY: path.join(os.tmpdir(), 'unused-inventory.json') };
  delete env.HARNESS_NAMESPACE_VERIFIED;
  const result = spawnSync(process.execPath, ['--require', path.join(__dirname, 'fault-preload.js'),
    '-e', 'throw new Error("target unexpectedly ran")'], { env, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /verified namespace ownership/);
  assert.doesNotMatch(result.stderr, /target unexpectedly ran/);
});

test('synthetic fault hooks and unrelated-file controls', { timeout: 30000 }, async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'inventory-preload-probe-'));
  const outside = path.join(root, 'outside');
  const live = path.join(root, 'inventory.json');
  await fs.mkdir(outside);
  const child = spawn(process.execPath, ['--require', path.join(__dirname, 'fault-preload.js'), '-e', target], {
    env: { ...process.env, HARNESS_INVENTORY_ENV: 'PROBE_INVENTORY', PROBE_INVENTORY: live,
      HARNESS_NAMESPACE_VERIFIED: 'yes' },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let output = '';
  let spawnError;
  const messages = [];
  child.stdout.on('data', (data) => { output += data.toString(); });
  child.stderr.on('data', (data) => { output += data.toString(); });
  child.on('error', (error) => { spawnError = error; });
  child.on('message', (message) => messages.push(message));
  const exited = new Promise((resolve) => {
    child.once('exit', (code, signal) => resolve({ code, signal }));
    child.once('error', (error) => resolve({ error }));
  });

  async function waitFor(type, action, hook) {
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      if (spawnError) throw spawnError;
      const failed = messages.find((message) => message.type === 'synthetic' && message.action === 'failed');
      if (failed) throw new Error(failed.error);
      const match = messages.find((message) =>
        message.type === type && message.action === action && (hook === undefined || message.hook === hook));
      if (match) return match;
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(`Synthetic target exited before ${action}: ${output}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`Synthetic target timed out waiting for ${action}: ${output}`);
  }

  async function send(message) {
    await new Promise((resolve, reject) => child.send(message, (error) => error ? reject(error) : resolve()));
  }

  try {
    await waitFor('synthetic', 'ready');
    for (let index = 0; index < hooks.length; index += 1) {
      const hook = hooks[index];
      await send({ type: 'inventory-harness-control', action: 'arm', hook });
      await waitFor('inventory-harness', 'armed', hook);
      await send({ type: 'synthetic-target', action: 'run', hook, index: index + 1 });
      await waitFor('synthetic', 'negative-controls-complete', hook);
      const event = await waitFor('inventory-harness', 'fired', hook);
      const expected = hook === 'live-read' ? live :
        path.join(root, `.inventory.json.inventory-tmp-${index + 1}.tmp`);
      assert.equal(event.target, expected);
      assert.equal(event.simulated, true);
      const negative = messages.findIndex((message) =>
        message.type === 'synthetic' && message.action === 'negative-controls-complete' && message.hook === hook);
      const fired = messages.findIndex((message) =>
        message.type === 'inventory-harness' && message.action === 'fired' && message.hook === hook);
      assert.ok(negative >= 0 && fired > negative);
      if (hook === 'pause-replacement') {
        await send({ type: 'inventory-harness-control', action: 'release', hook });
      }
      await waitFor('synthetic', 'done', hook);
    }
    for (const hook of ['temp-write', 'temp-cleanup']) {
      const count = messages.filter((message) =>
        message.type === 'inventory-harness' && message.action === 'armed' && message.hook === hook).length;
      await send({ type: 'inventory-harness-control', action: 'arm', hook });
      for (let attempt = 0; attempt < 1000 && messages.filter((message) =>
        message.type === 'inventory-harness' && message.action === 'armed' && message.hook === hook).length <= count;
      attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      assert.equal(messages.filter((message) =>
        message.type === 'inventory-harness' && message.action === 'armed' && message.hook === hook).length, count + 1);
    }
    const prior = messages.length;
    await send({ type: 'synthetic-target', action: 'run', hook: 'write-and-cleanup', index: 8 });
    await waitFor('synthetic', 'done', 'write-and-cleanup');
    for (const hook of ['temp-write', 'temp-cleanup']) {
      assert.ok(messages.slice(prior).some((message) =>
        message.type === 'inventory-harness' && message.action === 'fired' &&
        message.hook === hook && message.target === path.join(root, '.inventory.json.inventory-tmp-8.tmp')));
    }
    await send({ type: 'synthetic-target', action: 'stop' });
    assert.deepEqual(await exited, { code: 0, signal: null });
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await exited;
    }
    const files = [
      live, path.join(root, 'unrelated.tmp'), path.join(root, 'unrelated-renamed.tmp'),
      path.join(root, '.another.json.inventory-tmp-77.tmp'),
      path.join(outside, '.inventory.json.inventory-tmp-99.tmp'),
      path.join(root, '.inventory.json.inventory-tmp-8.tmp'),
      ...hooks.map((_, index) => path.join(root, `.inventory.json.inventory-tmp-${index + 1}.tmp`)),
    ];
    for (const file of files) {
      try { await fs.unlink(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    await fs.rmdir(outside);
    await fs.rmdir(root);
  }
});
