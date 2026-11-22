'use strict';

const fs = require('node:fs');
const path = require('node:path');

const inventoryKey = process.env.HARNESS_INVENTORY_ENV;
const inventory = inventoryKey && process.env[inventoryKey];
if (!inventory || !path.isAbsolute(inventory) || process.env.HARNESS_NAMESPACE_VERIFIED !== 'yes') {
  throw new Error('Fault preload requires an isolated absolute inventory path and verified namespace ownership');
}
if (typeof process.send !== 'function') {
  throw new Error('Fault preload requires the independent harness IPC channel');
}

const live = path.resolve(inventory);
const directory = path.dirname(live);
const prefix = `.${path.basename(live)}.inventory-tmp-`;
const owned = new Set();
const handles = new WeakMap();
const promises = fs.promises;
const original = {
  open: promises.open,
  readFile: promises.readFile,
  rename: promises.rename,
  unlink: promises.unlink,
  writeFile: promises.writeFile,
};
const supported = new Set([
  'temp-create', 'temp-write', 'temp-cleanup', 'replace-error',
  'replace-after', 'live-read', 'pause-replacement',
]);
const armed = new Set();
let release = null;

function resolved(file) {
  return typeof file === 'string' ? path.resolve(file) : null;
}

function isTemporary(file) {
  const target = resolved(file);
  if (!target || path.dirname(target) !== directory) return false;
  const name = path.basename(target);
  return name.startsWith(prefix) && /^[0-9]+\.tmp$/.test(name.slice(prefix.length));
}

function isExclusive(flags) {
  if (typeof flags === 'number') {
    return (flags & fs.constants.O_CREAT) !== 0 && (flags & fs.constants.O_EXCL) !== 0;
  }
  return ['wx', 'wx+', 'ax', 'ax+'].includes(flags);
}

function send(action, hook, target) {
  process.send({ type: 'inventory-harness', action, hook, target, simulated: true }, (error) => {
    if (error) throw error;
  });
}

function fail(hook, target) {
  if (!armed.has(hook)) return;
  armed.delete(hook);
  send('fired', hook, target);
  const error = new Error(`Simulated ${hook} filesystem fault`);
  error.code = 'EIO';
  throw error;
}

function trackHandle(handle, target) {
  handles.set(handle, target);
  for (const method of ['write', 'writeFile']) {
    const write = handle[method];
    handle[method] = async function (...args) {
      fail('temp-write', target);
      return write.apply(this, args);
    };
  }
  return handle;
}

promises.open = function (file, flags, ...args) {
  const target = resolved(file);
  const creating = isTemporary(file) && isExclusive(flags);
  const readingLive = target === live && (flags === undefined || flags === 'r') && armed.has('live-read');
  if (!creating && !owned.has(target) && !readingLive) {
    return original.open.call(this, file, flags, ...args);
  }
  return (async () => {
    if (creating) fail('temp-create', target);
    if (readingLive) fail('live-read', live);
    const handle = await original.open.call(this, file, flags, ...args);
    if (creating) owned.add(target);
    return owned.has(target) ? trackHandle(handle, target) : handle;
  })();
};

promises.writeFile = function (file, ...args) {
  const target = handles.get(file) || resolved(file);
  if (!target || !owned.has(target)) return original.writeFile.call(this, file, ...args);
  return (async () => {
    fail('temp-write', target);
    return original.writeFile.call(this, file, ...args);
  })();
};

promises.unlink = function (file, ...args) {
  const target = resolved(file);
  if (!target || !owned.has(target)) return original.unlink.call(this, file, ...args);
  return (async () => {
    fail('temp-cleanup', target);
    const result = await original.unlink.call(this, file, ...args);
    owned.delete(target);
    return result;
  })();
};

promises.readFile = function (file, ...args) {
  if (resolved(file) !== live || !armed.has('live-read')) {
    return original.readFile.call(this, file, ...args);
  }
  return (async () => {
    fail('live-read', live);
    return original.readFile.call(this, file, ...args);
  })();
};

promises.rename = function (source, destination, ...args) {
  const from = resolved(source);
  const to = resolved(destination);
  const associated = from && owned.has(from) && to === live;
  if (!associated) return original.rename.call(this, source, destination, ...args);
  return (async () => {
    fail('replace-error', from);
    if (armed.has('pause-replacement')) {
      armed.delete('pause-replacement');
      const resumed = new Promise((resolve) => { release = resolve; });
      send('fired', 'pause-replacement', from);
      await resumed;
    }
    const result = await original.rename.call(this, source, destination, ...args);
    owned.delete(from);
    fail('replace-after', from);
    return result;
  })();
};

process.on('message', (message) => {
  if (!message || message.type !== 'inventory-harness-control') return;
  if (message.action === 'arm') {
    if (!supported.has(message.hook) || armed.has(message.hook) || release) {
      send('rejected', message.hook, null);
      return;
    }
    armed.add(message.hook);
    send('armed', message.hook, null);
  } else if (message.action === 'release' && message.hook === 'pause-replacement' && release) {
    const resume = release;
    release = null;
    resume();
  }
});
