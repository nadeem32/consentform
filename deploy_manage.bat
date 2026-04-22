@echo off
SETLOCAL

REM ==============================
REM BACKEND PROJECT
REM ==============================
echo --------------------------------
echo Pushing BACKEND project...
echo --------------------------------

cd /d "D:\ReactJS_Project\my-app"

IF NOT EXIST ".git" (
    echo Initializing git for backend...
    git init
)

git branch -M main
git remote remove origin 2>nul
git remote add origin https://github.com/nadeem32/consentform.git

git add .
git commit -m "Initial backend commit"
git push -u origin main

REM ==============================
REM FRONTEND PROJECT
REM ==============================
echo.
echo --------------------------------
echo Pushing FRONTEND project...
echo --------------------------------


echo.
echo =================================
echo ✅ All projects pushed successfully
echo =================================
pause
