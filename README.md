# LifeBridge AI — Fresh Hackathon Build

A fresh React + FastAPI humanitarian assistance prototype.

## Included
- Responsive React dashboard
- Account registration and login with hashed passwords and JWT sessions
- Roles: `user`, `volunteer`, `admin` (public registration creates user accounts only)
- SOS request creation and status tracking
- Admin-only SOS status updates and audit log
- AI emergency guidance endpoint: uses Gemini when `GEMINI_API_KEY` is configured; otherwise returns clearly labelled built-in demo guidance
- Interactive OpenStreetMap view using Leaflet with demo incident markers
- Hospital/shelter directory starts empty; admin can add verified entries
- Consent-based location sharing (location is only submitted when the user chooses to share it)

## Important safety note
This is a hackathon prototype, not an emergency dispatch service or certified source of emergency information. Demo map markers are fictional. Do not rely on it for rescue coordination. In India, call **112** for immediate emergencies. AI guidance is informational and must not replace emergency services or trained responders.

## Requirements
- Python 3.10+
- Node.js 20+

## Run on Windows (CMD)

### 1. Backend
```cmd
cd LIFEBRIDGE-AI-NEW\backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```
Backend: http://127.0.0.1:8000  
API docs: http://127.0.0.1:8000/docs

### 2. Frontend (open a second CMD window)
```cmd
cd LIFEBRIDGE-AI-NEW\frontend
npm install
copy .env.example .env
npm run dev
```
Open the URL shown by Vite (normally http://localhost:5173).

## First admin account
For safety, admin access is not available through public sign-up. Register normally, then promote a trusted account directly in SQLite after stopping the backend:

```cmd
cd LIFEBRIDGE-AI-NEW\backend
py
```
```python
import sqlite3
db = sqlite3.connect("lifebridge.db")
db.execute("UPDATE users SET role='admin' WHERE email=?", ("your-email@example.com",))
db.commit()
db.close()
exit()
```
Restart the backend and sign in again.

## Gemini setup (optional)
Open `backend/.env` and set:
```env
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.0-flash
```
Keep `.env` private. Never commit API keys. If no key is set, the app explicitly labels its built-in response as demo guidance.

## Notes
- SQLite database is created automatically as `backend/lifebridge.db`.
- The map uses OpenStreetMap tiles and fictional demo markers. It is not a live disaster feed.
- Hospital/shelter entries are not fabricated; an admin must add and verify them.
- Configure a long random `JWT_SECRET` in `.env` before deployment.
- For public deployment, add HTTPS, stronger rate limiting, email verification, backups, privacy/legal review, and professional security testing.
