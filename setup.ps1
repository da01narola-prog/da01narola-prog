Write-Host "=== Diamond Talent Intelligence — Windows Setup ===" -ForegroundColor Cyan

if (-not (Test-Path ".venv")) {
    Write-Host "Creating Python virtual environment (.venv)..."
    python -m venv .venv
}

Write-Host "Installing Python dependencies..."
.\.venv\Scripts\pip.exe install -r backend\requirements.txt

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created .env from .env.example"
}

Write-Host "Running Django migrations..."
.\.venv\Scripts\python.exe backend\manage.py migrate

Write-Host "Seeding taxonomy, RBAC users, and 10 demo candidates..."
.\.venv\Scripts\python.exe backend\manage.py seed_demo_data

Write-Host "Setup complete! Run .\start.ps1 to launch the server." -ForegroundColor Green
