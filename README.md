# Event Ticket Booking System

A full-stack event discovery and ticket booking application built with FastAPI, SQLAlchemy, React, and Tailwind CSS. SQLite is the local default; MySQL is supported through SQLAlchemy and PyMySQL.

## Features

- JWT registration and login
- Admin event management table with all events, search, details, editing, deletion, and seat additions
- Admin-only user directory with registration details and each user's booking history
- Upcoming-event listing and filtered search
- Atomic booking and seat decrement
- User booking history
- Owner-only cancellation before event start
- Exact, one-time seat restoration
- Historical ticket price snapshots
- Responsive event discovery, admin, and booking screens
- Booking status, sold-out, loading, and empty-state feedback

## Backend setup

```powershell
cd backend
python -m venv ..\.venv
..\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API documentation: http://localhost:8000/docs

### Database configuration

The local default is `sqlite:///./event_ticket.db`. To use MySQL, first create a
database (for example, `event_ticket`) on your MySQL server, then set
`DATABASE_URL` before starting the backend. In PowerShell:

```powershell
$env:DATABASE_URL = "mysql+pymysql://<username>:<password>@localhost:3306/event_ticket"
uvicorn app.main:app --reload
```

Replace the placeholders with your MySQL account details. Keep real credentials
out of source control; special characters in a username or password must be URL
encoded. The app creates missing tables at startup, but `create_all` does not
copy existing SQLite data or migrate an existing schema. Export/import existing
records separately if you need to preserve them. Leave `DATABASE_URL` unset to
continue using the SQLite local default.

## Create the first admin

From the `backend` directory, run:

```powershell
python -m app.create_admin
```

The command prompts for the admin name, email, and a password of at least 12
characters (password input is hidden). It creates a new admin account and will
not promote an existing regular account. Sign in with that account, then use
the Manage events tab to create and manage events.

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
| GET | `/api/events/manage` | Admin |
| GET | `/api/users/manage` | Admin |
| POST | `/api/events` | Admin |
| PUT | `/api/events/{id}` | Admin |
| DELETE | `/api/events/{id}` | Admin |
| POST | `/api/events/{id}/add-seats` | Admin |
| POST | `/api/events/{id}/book` | Authenticated |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/{id}/cancel` | Booking owner |

## Screenshots

Login and registration screens:

![Login screen](screenshots/login.png)

![Registration screen](screenshots/register.png)

For the submission demo, also capture the signed-in event list, Admin event
management, and My Bookings after creating your own admin account and test
booking. Avoid including real passwords or sensitive personal information.

## Test report

Run `pytest -v` and save the terminal output in `TEST_REPORT.md` before submission.

## My AI Usage

- **Tool:** GitHub Copilot using Copilot SDK in VS Code.
- **Used for:** Turning the project plan into implementation steps; generating and refining the FastAPI/SQLAlchemy backend, React/Tailwind frontend, tests, and setup documentation.
- **Human review:** I reviewed and ran the application, tested both admin and user flows, and checked the backend and frontend test results. I also reviewed and adjusted generated code when tests exposed setup or behavior issues.
- **Workflow impact:** AI sped up scaffolding and repetitive implementation. Running the tests and exercising the user flows helped me verify and correct the generated code rather than accepting it without review.
