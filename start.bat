@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

where java >nul 2>nul
if errorlevel 1 (
    echo Error: Java 21+ is required but 'java' was not found in PATH.
    exit /b 1
)

set "JAR_FILE="
for %%F in (mockalatte-*.jar) do (
    if exist "%%F" (
        set "JAR_FILE=%%F"
        goto :run
    )
)
for %%F in (target\mockalatte-*.jar) do (
    if exist "%%F" (
        set "JAR_FILE=%%F"
        goto :run
    )
)

echo Error: No mockalatte-*.jar found in current directory or target\.
echo Build it first with: mvn package -DskipTests
exit /b 1

:run
echo Starting Mockalatte from %JAR_FILE% ...
java %JAVA_OPTS% -jar "%JAR_FILE%" %*
