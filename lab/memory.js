/* All the memory the test browser is using: the private memory of every one of its processes (page, workers, graphics
   process), and apart from that the graphics memory. From Windows' own counters; null elsewhere. Only the browser
   that Playwright started is counted. */
const { execFile } = require('child_process');
const QUERY = `$p = Get-CimInstance Win32_Process -Filter "name='chrome.exe' or name='headless_shell.exe'" | Where-Object { $_.CommandLine -match 'playwright' }
$ids = @{}; foreach ($x in $p) { $ids[[int]$x.ProcessId] = $x.CommandLine }
$ram = 0; Get-CimInstance Win32_PerfRawData_PerfProc_Process | Where-Object { $ids.ContainsKey([int]$_.IDProcess) } | ForEach-Object { $ram += $_.WorkingSetPrivate }
$gpu = 0; foreach ($i in $ids.Keys) { if ($ids[$i] -match 'type=gpu-process') { (Get-Counter "\\GPU Process Memory(pid_$($i)_*)\\Dedicated Usage", "\\GPU Process Memory(pid_$($i)_*)\\Shared Usage" -ErrorAction SilentlyContinue).CounterSamples | ForEach-Object { $gpu += $_.CookedValue } } }
"$([int]($ram / 1MB)) $([int]($gpu / 1MB))"`;
const measure = () => new Promise((ok) => execFile('powershell', ['-NoProfile', '-EncodedCommand', Buffer.from(QUERY, 'utf16le').toString('base64')], (error, out) => {
  const [ram, gpu] = String(out).trim().split(' ').map(Number);
  ok(error || !ram ? null : { ram, gpu });
}));
module.exports = measure;
