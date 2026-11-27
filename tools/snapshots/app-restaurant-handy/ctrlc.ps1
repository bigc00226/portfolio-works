# Sends Ctrl+C to a console process (as pressing Ctrl+C in its terminal does): attaches to the process's console and
# raises CTRL_C_EVENT there, ignoring it itself. Used by capture.js to stop `dotnet run` the way the video shows.
#   powershell -NoProfile -ExecutionPolicy Bypass -File ctrlc.ps1 <pid>
param([int]$ProcessId)
Add-Type -Name Kernel -Namespace CtrlC -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool FreeConsole();
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint processId);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleCtrlHandler(System.IntPtr handler, bool add);
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool GenerateConsoleCtrlEvent(uint ctrlEvent, uint processGroupId);
'@
[CtrlC.Kernel]::FreeConsole() | Out-Null
if (-not [CtrlC.Kernel]::AttachConsole([uint32]$ProcessId)) { Write-Error "AttachConsole failed"; exit 2 }
[CtrlC.Kernel]::SetConsoleCtrlHandler([IntPtr]::Zero, $true) | Out-Null
[CtrlC.Kernel]::GenerateConsoleCtrlEvent(0, 0) | Out-Null
Start-Sleep -Milliseconds 800
[CtrlC.Kernel]::FreeConsole() | Out-Null
exit 0
