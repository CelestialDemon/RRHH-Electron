@echo off
setlocal

rem Always run from the folder that contains this launcher.
pushd "%~dp0" >nul 2>&1
if errorlevel 1 goto :folder_error

rem Use the application's local Electron installation.
if not exist "node_modules\.bin\electron.cmd" goto :dependencies_error

call "node_modules\.bin\electron.cmd" .
set "APP_EXIT_CODE=%errorlevel%"
popd

if not "%APP_EXIT_CODE%"=="0" (
    echo.
    echo The RRHH application closed with error code %APP_EXIT_CODE%.
    echo Please send this message to the application administrator.
    pause
)

exit /b %APP_EXIT_CODE%

:folder_error
echo Unable to access the RRHH application folder:
echo %~dp0
echo.
echo Please ask the administrator to grant Read and Execute permission.
pause
exit /b 1

:dependencies_error
popd
echo The RRHH application is not fully installed.
echo Missing file: node_modules\.bin\electron.cmd
echo.
echo Please ask the administrator to install the application dependencies.
pause
exit /b 1
