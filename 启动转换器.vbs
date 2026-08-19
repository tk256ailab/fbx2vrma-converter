Option Explicit

Dim shell, projectDir, command
Set shell = CreateObject("WScript.Shell")
projectDir = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
command = "cmd /c cd /d """ & projectDir & """ && npm run serve"

shell.Run command, 0, False
WScript.Sleep 1000
shell.Run "http://127.0.0.1:3000", 1, False
