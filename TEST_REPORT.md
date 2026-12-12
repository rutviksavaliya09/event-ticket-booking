# Test Report

Tests are located in `backend/tests/`.

Run:

```powershell
cd backend
..\.venv\Scripts\Activate.ps1
pytest -v
```

## Backend result

Executed on Python 3.14.6 with pytest 8.4.2:

```text
10 passed, 0 failed, 0 skipped
```

Coverage included registration/login, duplicate email/password, JWT rejection, admin authorization,
event creation/search, booking quantities and seat limits, price snapshots, cancellation ownership,
duplicate cancellation, and seat restoration.

Runtime probes:

- `GET /api/health` -> 200
- `GET /docs` -> 200
- `GET /api/events` -> 401 without authentication
- `GET /api/bookings/me` -> 401 without authentication
- `GET /api/events/search` -> 401 without authentication

## Frontend result

Standalone validation on Node.js v26.15.0:

- `npm run build` -> passed
- `npm test` -> 1 passed, 0 failed
- Vite home page at `http://127.0.0.1:5173/` -> HTTP 200
