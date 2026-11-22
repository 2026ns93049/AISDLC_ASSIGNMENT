'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createFixture, removeFixture, request, startService, stopService } =
  require('../../validation/harness/support');

async function main() {
  process.env.HARNESS_PRODUCTION_AUTHORIZED = 'yes';
  process.env.HARNESS_PORT_ENV = 'PORT';
  process.env.HARNESS_INVENTORY_ENV = 'INVENTORY_FILE';
  const fixture = await createFixture();
  let service;
  try {
    service = await startService(fixture);
    const response = await request(service.port, 'POST', '/products',
      { id: 'A', name: 'Probe', quantity: 0, reorderThreshold: 0 });
    assert.equal(response.status, 201);
    const script = `
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class ConsoleInspection { [DllImport("kernel32.dll", SetLastError=true)] public static extern bool FreeConsole(); [DllImport("kernel32.dll", SetLastError=true)] public static extern bool AttachConsole(uint id); [DllImport("kernel32.dll", SetLastError=true)] public static extern uint GetConsoleProcessList(uint[] ids, uint count); }'
[ConsoleInspection]::FreeConsole() | Out-Null
if (-not [ConsoleInspection]::AttachConsole(${service.child.pid})) {
  [Console]::WriteLine("AttachConsole failed with Win32 error " + [Runtime.InteropServices.Marshal]::GetLastWin32Error())
  exit 2
}
$ids = New-Object 'uint32[]' 128
$count = [ConsoleInspection]::GetConsoleProcessList($ids, $ids.Length)
[Console]::WriteLine("Attached console process count: " + $count)
[ConsoleInspection]::FreeConsole() | Out-Null
`;
    const probe = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
      { encoding: 'utf8', windowsHide: true, timeout: 10000 });
    if (probe.error) throw probe.error;
    console.log(`Console inspection exit ${probe.status}: ${probe.stdout.trim()}`);
    if (probe.stderr.trim()) console.error(probe.stderr.trim());
    console.log('No console signal was sent; a verified normal-stop method remains unavailable.');
  } finally {
    if (service) {
      await stopService(service);
      console.log('The probe child was forcibly stopped only for cleanup, not as a normal-restart test.');
    }
    await removeFixture(fixture);
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
