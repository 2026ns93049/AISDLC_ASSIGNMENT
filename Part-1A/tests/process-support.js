'use strict';

const { spawn } = require('node:child_process');
const path = require('node:path');

const project = path.resolve(__dirname, '..');
const script = `
  const { createApp } = require('./src/app');
  const server = createApp({ inventoryPath: process.env.TEST_INVENTORY }).listen(0, '127.0.0.1', () => {
    process.send({ port: server.address().port });
  });
  process.on('message', (message) => {
    if (message === 'stop') server.close((error) => {
      if (error) { console.error(error); process.exitCode = 1; }
      process.disconnect();
    });
  });
`;

async function start(file) {
  const child = spawn(process.execPath, ['-e', script], {
    cwd: project,
    env: { ...process.env, TEST_INVENTORY: file },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  let output = '';
  child.stdout.on('data', (data) => { output += data; });
  child.stderr.on('data', (data) => { output += data; });
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });
  const port = await new Promise((resolve, reject) => {
    child.once('message', (message) => resolve(message.port));
    child.once('error', reject);
    child.once('exit', () => reject(new Error(`Service exited before readiness: ${output}`)));
  });
  return { child, exited, base: `http://127.0.0.1:${port}` };
}

async function stop(service) {
  if (service.child.connected) service.child.send('stop');
  const result = await service.exited;
  if (result.code !== 0 || result.signal !== null) throw new Error('Normal server shutdown failed');
}

async function request(base, method, route, body) {
  const response = await fetch(base + route, {
    method,
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  return { status: response.status, body: await response.json() };
}

module.exports = { start, stop, request };
