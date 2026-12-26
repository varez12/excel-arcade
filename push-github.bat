@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo   EXCEL ARCADE - PUSH KE GITHUB
echo ==================================================
echo.

:: Cari git.exe di PATH atau lokasi instalasi standar Windows
set "GIT_BIN=git"
where git >nul 2>&1
if errorlevel 1 (
    if exist "%ProgramFiles%\Git\cmd\git.exe" (
        set "GIT_BIN=%ProgramFiles%\Git\cmd\git.exe"
    ) else if exist "%LocalAppData%\Programs\Git\cmd\git.exe" (
        set "GIT_BIN=%LocalAppData%\Programs\Git\cmd\git.exe"
    ) else (
        echo [PERHATIAN] Git belum terpasang di komputer ini.
        echo     Silakan download dan install "Git for Windows" terlebih dahulu:
        echo     https://git-scm.com/download/win
        echo.
        pause
        exit /b 1
    )
)

:: Inisialisasi git jika belum ada folder .git
if not exist ".git" (
    echo [*] Menginisialisasi repositori Git lokal...
    "%GIT_BIN%" init
    "%GIT_BIN%" branch -M main
)

:: Pastikan identitas Git (user.name & user.email) sudah terisi
for /f "delims=" %%i in ('"%GIT_BIN%" config user.name 2^>nul') do set "GIT_NAME=%%i"
if "%GIT_NAME%"=="" (
    set /p "INPUT_NAME=Masukkan Nama untuk commit Git (contoh: varez12): "
    if "!INPUT_NAME!"=="" set "INPUT_NAME=varez12"
    "%GIT_BIN%" config user.name "!INPUT_NAME!"
)

for /f "delims=" %%i in ('"%GIT_BIN%" config user.email 2^>nul') do set "GIT_EMAIL=%%i"
if "%GIT_EMAIL%"=="" (
    set /p "INPUT_EMAIL=Masukkan Email akun GitHub Anda: "
    if "!INPUT_EMAIL!"=="" set "INPUT_EMAIL=varez12@users.noreply.github.com"
    "%GIT_BIN%" config user.email "!INPUT_EMAIL!"
)

:: Pastikan remote origin sudah diatur
for /f "delims=" %%i in ('"%GIT_BIN%" remote get-url origin 2^>nul') do set "REMOTE_URL=%%i"
if "%REMOTE_URL%"=="" (
    echo.
    set /p "INPUT_REMOTE=URL Repo GitHub [Enter = https://github.com/varez12/excel-arcade.git]: "
    if "!INPUT_REMOTE!"=="" set "INPUT_REMOTE=https://github.com/varez12/excel-arcade.git"
    "%GIT_BIN%" remote add origin "!INPUT_REMOTE!"
    set "REMOTE_URL=!INPUT_REMOTE!"
)

echo [*] Remote target: %REMOTE_URL%
echo [*] Menambahkan file (node_modules & dist diabaikan oleh .gitignore)...
"%GIT_BIN%" add .

:: Cek apakah ada perubahan yang siap di-commit
"%GIT_BIN%" diff --cached --quiet
if errorlevel 1 (
    echo.
    set /p "COMMIT_MSG=Pesan commit [Enter = Update Excel Arcade]: "
    if "!COMMIT_MSG!"=="" set "COMMIT_MSG=Update Excel Arcade"
    "%GIT_BIN%" commit -m "!COMMIT_MSG!"
) else (
    echo [*] Tidak ada perubahan baru untuk di-commit. Melanjutkan push...
)

echo.
echo [*] Mengirim ke GitHub (branch main)...
"%GIT_BIN%" branch -M main
"%GIT_BIN%" push -u origin main

if errorlevel 1 (
    echo.
    echo [GAGAL] Push ke GitHub belum berhasil. Pastikan:
    echo     1. Repositori kosong sudah dibuat di GitHub sesuai URL di atas.
    echo     2. Anda sudah login di jendela Git Credential Manager yang muncul.
    echo     3. Jika repo di GitHub sudah berisi file README awal, tarik dulu:
    echo        git pull origin main --allow-unrelated-histories
) else (
    echo.
    echo [OK] Berhasil di-push ke GitHub!
    echo     Buka tab Actions/Settings ^> Pages di GitHub untuk melihat hasilnya.
)

echo.
pause
