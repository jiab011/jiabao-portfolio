@echo off
setlocal
cd /d "%~dp0"
node scripts\deploy.mjs --deploy
if errorlevel 1 (
 echo Deployment failed. See the error above.
 pause
 exit /b 1
)
echo Deployment complete.
pause
