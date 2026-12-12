# Test Report

Tests are located in `backend/tests/`.

Run:

```powershell
cd backend
..\ .venv\Scripts\Activate.ps1
pytest -v
```

Record the final pass/fail output here after executing the suite.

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
