@echo off
echo ============================================================
echo   Smart Disaster Evacuation Route Planner
echo   CSA0624 - Design and Analysis of Algorithms
echo   SIMATS Engineering
echo ============================================================
echo.
echo Starting Flask server...
echo Open your browser and go to: http://127.0.0.1:5000
echo Press CTRL+C to stop the server.
echo.
cd /d %~dp0
python app.py
pause
