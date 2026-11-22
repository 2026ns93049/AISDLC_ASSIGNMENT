'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..', '..');
const snapshot = path.join(project, 'evidence', 'initial-implementation.md');
const preload = path.join(__dirname, 'fault-preload.js');

function run(label, command, args) {
  console.log(`\n--- ${label} ---`);
  const result = spawnSync(command, args, {
    cwd: project,
    stdio: 'inherit',
    timeout: 300000,
    windowsHide: true,
  });
  if (result.error) {
    console.error(`${label}: unavailable (${result.error.message})`);
    return false;
  }
  if (result.status !== 0) {
    console.error(`${label}: failed (exit ${result.status}, signal ${result.signal || 'none'})`);
    return false;
  }
  console.log(`${label}: passed (exit 0)`);
  return true;
}

function npm(label, args) {
  if (process.platform === 'win32') {
    return run(label, process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `npm ${args}`]);
  }
  return run(label, 'npm', args.split(' '));
}

if (process.env.HARNESS_PRODUCTION_AUTHORIZED !== 'yes' ||
    !fs.existsSync(snapshot) || !fs.statSync(snapshot).isFile()) {
  console.error('Harness execution requires the T035 snapshot and explicit human authorization.');
  process.exitCode = 1;
} else if (process.env.HARNESS_FAULT_PRELOAD && path.resolve(process.env.HARNESS_FAULT_PRELOAD) !== preload) {
  console.error('Harness execution requires the reviewed fault preload.');
  process.exitCode = 1;
} else {
  const results = [];
  process.env.HARNESS_FAULT_PRELOAD = preload;
  results.push(run('Independent API and persistence cases', process.execPath, [
    '--test', path.join(__dirname, 'api.test.js'), path.join(__dirname, 'persistence.test.js'),
    path.join(__dirname, 'fault-preload.test.js'),
  ]));
  results.push(npm('Static check', 'run lint'));
  if (process.env.HARNESS_ALLOW_NPM_AUDIT === 'yes') {
    results.push(npm('Dependency security audit', 'audit'));
  } else {
    console.error('Dependency security audit: unavailable (registry disclosure not authorized)');
    results.push(false);
  }
  results.push(run('Secret scan', 'gitleaks', ['dir', '--redact', '.']));
  if (results.every(Boolean)) {
    console.log('\nRequired runner checks passed; human review and other acceptance gates remain required.');
  } else {
    console.error('\nRequired runner checks failed or are unavailable; automated PASS is blocked.');
    process.exitCode = 1;
  }
}
