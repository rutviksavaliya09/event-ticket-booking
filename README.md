# Event Ticket Booking System

A full-stack event discovery and ticket booking application built with FastAPI, SQLite, SQLAlchemy, React, and Tailwind CSS.

## Features

- JWT registration and login
- Admin-only event creation, update, deletion, and seat additions
- Upcoming-event listing and filtered search
- Atomic booking and seat decrement
- User booking history
- Owner-only cancellation before event start
- Exact, one-time seat restoration
- Historical ticket price snapshots

## Backend setup

```powershell
cd backend
python -m venv ..\.venv
..\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API documentation: http://localhost:8000/docs

Set `DATABASE_URL` to use another SQLAlchemy database. The default is `sqlite:///./event_ticket.db`.

## Create the first admin

From the `backend` directory, run:

```powershell
python -m app.create_admin
```

The command prompts for the admin name, email, and a password of at least 12
characters (password input is hidden). It creates a new admin account and will
not promote an existing regular account. Sign in with that account, then use
the Admin tab to create and manage events.

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend expects the backend at http://localhost:8000.

## Tests

```powershell
cd backend
..\.venv\Scripts\Activate.ps1
pytest -v
```

Frontend tests:

```powershell
cd frontend
npm test
npm run build
```

## API overview

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/events` | Authenticated |
| GET | `/api/events/search` | Authenticated |
| POST | `/api/events` | Admin |
| PUT | `/api/events/{id}` | Admin |
| DELETE | `/api/events/{id}` | Admin |
| POST | `/api/events/{id}/add-seats` | Admin |
| POST | `/api/events/{id}/book` | Authenticated |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/{id}/cancel` | Booking owner |

## Screenshots

Add screenshots under `screenshots/` after running the application.

## Test report

Run `pytest -v` and save the terminal output in `TEST_REPORT.md` before submission.

## My AI Usage

- **Tool:** GitHub Copilot using Copilot SDK in VS Code
- **Used for:** Project planning, FastAPI and SQLAlchemy implementation, React/Tailwind UI generation, test creation, and documentation structure.
- **Human review:** The generated files should be read and run locally. Review authentication and database behavior, verify all test results, add real screenshots, and adjust configuration where needed.
- **Workflow impact:** AI accelerated repetitive setup and implementation while the project structure remained traceable through test cases and focused commits.
