@echo off
rem The full installer updates the native helper, Chrome scripts and proof reader together.
call "%~dp0..\StartJob\Install.cmd"
exit /b %errorlevel%
