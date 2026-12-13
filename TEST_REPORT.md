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
18 passed, 0 failed, 0 skipped
```

Coverage included registration/login, duplicate email/password, JWT rejection, admin authorization,
admin bootstrap protections, event creation/update/search, the admin all-events listing and deletion,
booking quantities and seat limits, price snapshots, cancellation ownership, duplicate cancellation,
and seat restoration.

Runtime probes:

- `GET /api/health` -> 200
- `GET /docs` -> 200
- `GET /api/events` -> 401 without authentication
- `GET /api/bookings/me` -> 401 without authentication
- `GET /api/events/search` -> 401 without authentication
- First-admin creation is covered by tests. Run `python -m app.create_admin` from `backend` to set up
  the initial admin using hidden password input.

## Frontend result

Standalone validation on Node.js v26.15.0:

- `npm run build` -> passed
- `npm test` -> 4 passed, 0 failed
- Vite home page at `http://127.0.0.1:5173/` -> HTTP 200
