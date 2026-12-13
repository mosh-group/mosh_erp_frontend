@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Start-MOSH-Desktop.ps1" %*
if errorlevel 1 pause
