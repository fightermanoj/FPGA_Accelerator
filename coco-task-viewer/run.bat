@echo off
echo ===================================================
echo   COCO-Tasks Dataset Explorer ^& Visualizer Setup
echo ===================================================
echo.

cd /d "%~dp0"

:: 1. Verify Python is installed
python --version >nul 2>&1
if errorlevel 1 goto NoPython

:: 2. Create Virtual Environment if not exists
if exist venv goto VenvExists
echo Creating virtual environment (venv)...
python -m venv venv
if errorlevel 1 goto VenvFailed
echo Virtual environment created successfully.
echo.

:VenvExists
:: 3. Install Dependencies
echo Installing python dependencies...
call .\venv\Scripts\pip install -r requirements.txt
if errorlevel 1 goto PipFailed
echo Dependencies up to date.
echo.

:: 4. Download images/annotations if not present
if exist annotations_subset.json goto DatasetExists
echo COCO-Tasks dataset subset not found. Downloading annotations and images...
call .\venv\Scripts\python download_coco_tasks.py
if errorlevel 1 goto DownloadFailed
echo Dataset download complete.
echo.

:DatasetExists
:: 5. Launch Flask Application
echo Launching Flask Web Application...
echo.
echo ===================================================
echo   Server is running!
echo   Open your browser and navigate to:
echo   http://127.0.0.1:5000/
echo ===================================================
echo.

call .\venv\Scripts\python app.py
goto End

:NoPython
echo [ERROR] Python is not installed or not in your system PATH.
echo Please install Python 3.x and ensure you check "Add Python to PATH" during installation.
echo.
pause
exit /b 1

:VenvFailed
echo [ERROR] Failed to create virtual environment.
pause
exit /b 1

:PipFailed
echo [ERROR] Failed to install dependencies inside the virtual environment.
pause
exit /b 1

:DownloadFailed
echo [ERROR] Failed to download COCO-Tasks dataset subset.
pause
exit /b 1

:End
pause
