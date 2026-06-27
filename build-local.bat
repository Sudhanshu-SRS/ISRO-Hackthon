@echo off
echo ==============================================================
echo UrbShield AI: Local Build & Installation Script
echo ==============================================================
echo.

echo [Step 1/3] Installing Backend gateway node modules...
cd backend
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Backend npm install failed!
    cd ..
    pause
    exit /b %errorlevel%
)
cd ..
echo.

echo [Step 2/3] Installing Frontend React node modules...
cd frontend
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] Frontend npm install failed!
    cd ..
    pause
    exit /b %errorlevel%
)
echo.
echo Building Frontend production assets...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Frontend build failed!
    cd ..
    pause
    exit /b %errorlevel%
)
cd ..
echo.

echo [Step 3/3] Checking for Python and setting up ML Service...
where python >nul 2>nul
if %errorlevel% equ 0 (
    echo Python detected. Installing ML service dependencies...
    cd ml-service
    pip install -r requirements.txt
    if %errorlevel% neq 0 (
        echo [WARNING] Python dependencies installation encountered errors.
    )
    cd ..
) else (
    echo [WARNING] Python was not found in your system's PATH.
    echo To run the ML-service locally, please install Python 3.10+ and pip, 
    echo then run: pip install -r ml-service/requirements.txt
)
echo.

echo ==============================================================
echo Build completed successfully!
echo ==============================================================
echo.
echo To run the application services locally:
echo.
echo   1. Start the FastAPI ML service:
echo      cd ml-service
echo      uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
echo.
echo   2. Start the Express Gateway:
echo      cd backend
echo      npm start
echo.
echo   3. Start the React Frontend:
echo      cd frontend
echo      npm run dev
echo.
echo   Then navigate to http://localhost:3000 in your browser.
echo ==============================================================
pause
