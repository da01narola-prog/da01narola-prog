#!/usr/bin/env bash
set -o errexit

pip install --upgrade pip
pip install -r backend/requirements.txt

cd backend
python manage.py collectstatic --noinput
python manage.py migrate
python manage.py seed_demo_data --no-demo-candidates
