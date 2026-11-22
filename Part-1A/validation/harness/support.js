'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const project = path.resolve(__dirname, '..', '..');
const snapshot = path.join(project, 'evidence', 'initial-implementation.md');
const preload = path.join(__dirname, 'fault-preload.js');

async function request(port, method, route, body, headers = {}) {
  const data = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
  const requestHeaders = { ...(data === undefined ? {} : { 'content-type': 'application/json' }), ...headers };
  if (requestHeaders['content-type'] === null) delete requestHeaders['content-type'];
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      method,
      path: route,
      headers: requestHeaders,
      timeout: 5000,
    }, (response) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        try {
          resolve({ status: response.statusCode, headers: response.headers, body: JSON.parse(text) });
        } catch (error) {
          reject(new Error(`Response is not JSON: ${error.message}`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error('HTTP request timed out')));
    req.on('error', reject);
    req.end(data);
  });
}

function assertResponse(response, status, body) {
  assert.equal(response.status, status);
  assert.match(response.headers['content-type'] || '', /^application\/json(?:\s*;|$)/i);
  assert.deepEqual(response.body, body);
}

function assertError(response, status, code, inventory) {
  assert.equal(response.status, status);
  assert.match(response.headers['content-type'] || '', /^application\/json(?:\s*;|$)/i);
  assert.deepEqual(Object.keys(response.body), ['error']);
  assert.deepEqual(Object.keys(response.body.error).sort(), ['code', 'message']);
  assert.equal(response.body.error.code, code);
  assert.equal(typeof response.body.error.message, 'string');
  assert.ok(response.body.error.message.length > 0);
  assert.ok(!response.body.error.message.includes(inventory));
  assert.ok(!response.body.error.message.includes(path.dirname(inventory)));
  assert.ok(!response.body.error.message.includes(path.basename(inventory)));
  assert.doesNotMatch(response.body.error.message,
    /(?:[A-Za-z]:[\\/]|\\\\|at\s+.+:\d+:\d+|\b(?:ENOENT|EACCES|EIO|errno|syscall)\b)/i);
}

async function availablePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', resolve);
  });
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function createFixture(initial) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'mini-inventory-harness-'));
  const inventory = path.join(directory, 'inventory.json');
  if (initial !== undefined) await fs.writeFile(inventory, initial);
  return { directory, inventory };
}

async function removeFixture(fixture) {
  await fs.rm(fixture.directory, { recursive: true, force: true });
}

async function fileState(file) {
  try {
    return await fs.readFile(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function startService(fixture, options = {}) {
  if (process.env.HARNESS_PRODUCTION_AUTHORIZED !== 'yes' ||
      !(await fs.stat(snapshot).then((entry) => entry.isFile(), (error) => {
        if (error.code === 'ENOENT') return false;
        throw error;
      }))) {
    throw new Error('Production harness execution requires the T035 checkpoint and explicit human authorization');
  }
  const portKey = process.env.HARNESS_PORT_ENV;
  const inventoryKey = process.env.HARNESS_INVENTORY_ENV;
  if (!portKey || !inventoryKey || portKey === inventoryKey) {
    throw new Error('Set distinct HARNESS_PORT_ENV and HARNESS_INVENTORY_ENV to the service configuration names');
  }
  const port = await availablePort();
  const args = [];
  if (options.faults) {
    if (!process.env.HARNESS_FAULT_PRELOAD || path.resolve(process.env.HARNESS_FAULT_PRELOAD) !== preload) {
      throw new Error('Fault cases require a verified harness-owned preload adapter');
    }
    args.push('--require', path.resolve(process.env.HARNESS_FAULT_PRELOAD));
  }
  args.push(path.join(project, 'src', 'server.js'));
  const child = spawn(process.execPath, args, {
    cwd: project,
    env: { ...process.env, [portKey]: String(port), [inventoryKey]: fixture.inventory },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let output = '';
  child.stdout.on('data', (data) => { output += data.toString(); });
  child.stderr.on('data', (data) => { output += data.toString(); });
  const exited = new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal })));
  const spawned = new Promise((resolve, reject) => {
    child.once('spawn', resolve);
    child.once('error', reject);
  });
  const messages = [];
  child.on('message', (message) => messages.push(message));
  await spawned;
  const service = { child, port, fixture, exited, messages, output: () => output };
  try {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(`Service exited before readiness: ${output}`);
      }
      try {
        await request(port, 'GET', '/products');
        return service;
      } catch (error) {
        if (error.code !== 'ECONNREFUSED') throw error;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    throw new Error(`Service did not become ready: ${output}`);
  } catch (error) {
    await stopService(service);
    throw error;
  }
}

async function stopService(service) {
  const { child, exited } = service;
  if (child.exitCode === null && child.signalCode === null) {
    if (!child.kill()) throw new Error('Failed to stop the harness service');
  }
  await exited;
}

async function normalStopService(service) {
  const command = process.env.HARNESS_GRACEFUL_STOP;
  if (!command) throw new Error('Normal restart verification requires a verified graceful-stop executable');
  const stopper = spawn(command, [String(service.child.pid)], {
    stdio: 'ignore', windowsHide: true, timeout: 5000,
  });
  const code = await new Promise((resolve, reject) => {
    stopper.once('error', reject);
    stopper.once('exit', resolve);
  });
  if (code !== 0) throw new Error(`Graceful-stop executable failed with exit code ${code}`);
  let timer;
  try {
    const result = await Promise.race([
      service.exited,
      new Promise((resolve) => { timer = setTimeout(() => resolve(null), 5000); }),
    ]);
    if (!result) throw new Error('Service did not exit after the graceful-stop request');
  } finally {
    clearTimeout(timer);
  }
}

async function waitForHook(service, action, hook, after = 0) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const found = service.messages.slice(after).find((message) =>
      message && message.type === 'inventory-harness' && message.action === action && message.hook === hook);
    if (found) return found;
    if (service.child.exitCode !== null || service.child.signalCode !== null) {
      throw new Error(`Service exited while waiting for ${action} ${hook}: ${service.output()}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Fault hook unavailable or unverified: ${action} ${hook}`);
}

async function armHook(service, hook) {
  if (!service.child.connected) throw new Error('Fault helper IPC is unavailable');
  const after = service.messages.length;
  await new Promise((resolve, reject) => {
    service.child.send({ type: 'inventory-harness-control', action: 'arm', hook },
      (error) => error ? reject(error) : resolve());
  });
  await waitForHook(service, 'armed', hook, after);
  return after;
}

async function releaseHook(service, hook) {
  if (!service.child.connected) throw new Error('Fault helper IPC is unavailable');
  await new Promise((resolve, reject) => {
    service.child.send({ type: 'inventory-harness-control', action: 'release', hook },
      (error) => error ? reject(error) : resolve());
  });
}

module.exports = {
  armHook, assertError, assertResponse, createFixture, fileState, removeFixture,
  normalStopService, releaseHook, request, startService, stopService, waitForHook,
};
