# Event Ticket Booking System

A full-stack event discovery and ticket booking application built with **FastAPI, SQLAlchemy, React, Tailwind CSS, and MySQL**. The application allows users to discover events, search for events, book tickets, and manage their bookings, while administrators manage events and users.

## Features

- JWT-based user registration and login.
- Secure password hashing and authentication.
- Role-based access control for users and administrators.
- Admin event management with all events, search, details, editing, deletion, and seat additions.
- Admin-only user directory with registration details and each user's booking history.
- Upcoming event listing and filtered search.
- Atomic ticket booking and seat decrement.
- User booking history.
- Owner-only cancellation before event start.
- Exact, one-time seat restoration after cancellation.
- Historical ticket price snapshots.
- Responsive event discovery, admin, and booking screens.
- Booking status, sold-out, loading, and empty-state feedback.

## Technology Stack

- **Frontend:** React 18, JavaScript, Vite, Tailwind CSS, Axios.
- **Backend:** Python, FastAPI.
- **Database:** MySQL.
- **ORM:** SQLAlchemy.
- **Database Driver:** PyMySQL.
- **Validation:** Pydantic.
- **Authentication:** JWT, PBKDF2-HMAC-SHA256.
- **Backend Testing:** Pytest.
- **Frontend Testing:** Vitest, Testing Library.

## Project Architecture

The application follows a client-server architecture.

React Frontend → Axios HTTP Client → FastAPI REST API → Authentication and Authorization → SQLAlchemy ORM → MySQL Database.

The frontend communicates with the backend through REST APIs. FastAPI handles business logic, authentication, request validation, and database operations.

## Backend Setup

### 1. Navigate to the backend directory

```powershell
cd backend
```

### 2. Create a virtual environment

```powershell
python -m venv ..\.venv
```

### 3. Activate the virtual environment

```powershell
..\.venv\Scripts\Activate.ps1
```

### 4. Install dependencies

```powershell
pip install -r requirements.txt
```

## Database Configuration (MySQL)

This project uses **MySQL** for storing and managing users, events, bookings, and ticket availability.

### 1. Create the database

Open MySQL Workbench or MySQL Command Line and execute:

```sql
CREATE DATABASE event_ticket;
```

### 2. Configure the database URL

Set the MySQL connection URL in PowerShell before starting the backend.

```powershell
$env:DATABASE_URL = "mysql+pymysql://<username>:<encoded_password>@localhost:3306/event_ticket"
```

Replace the placeholders with your MySQL username and password.

Example:

```powershell
$env:DATABASE_URL = "mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/event_ticket"
```

**Note:**
- Default MySQL port: `3306`.
- Database name: `event_ticket`.
- Special characters in passwords must be URL-encoded. For example, `@` becomes `%40`.
- Keep database credentials out of source control.
- The application uses SQLAlchemy ORM and PyMySQL for database connectivity.
- Missing database tables are created automatically at application startup using SQLAlchemy.

**Important:** If `DATABASE_URL` is not configured, the existing local SQLite fallback (`sqlite:///./event_ticket.db`) is used. Setting the MySQL connection URL ensures the backend connects to MySQL.

### 3. Start the backend server

```powershell
uvicorn app.main:app --reload
```

API documentation:

http://localhost:8000/docs

## Create the First Admin

From the `backend` directory, run:

```powershell
python -m app.create_admin
```

The command prompts for:

- Admin name.
- Admin email.
- Admin password (minimum 12 characters).

The command creates a new administrator account and does not promote an existing regular user.

Sign in with the admin account to access the Manage Events and user management features.

## Frontend Setup

### 1. Navigate to the frontend directory

Open another terminal:

```powershell
cd frontend
```

### 2. Install dependencies

```powershell
npm install
```

### 3. Start the frontend server

```powershell
npm run dev
```

Open the application:

http://localhost:5173

The frontend communicates with the backend at:

http://localhost:8000

## Testing

### Backend Tests

From the backend directory:

```powershell
..\.venv\Scripts\Activate.ps1
pytest -v
```

### Frontend Tests

From the frontend directory:

```powershell
npm test
```

### Production Build

```powershell
npm run build
```

## API Overview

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
| POST | `/api/bookings/{id}/cancel` | Booking Owner |

## Database Models

The application uses three main database entities:

**1. User**
- User ID
- Name
- Email
- Hashed Password
- Role (Admin/User)

**2. Event**
- Event ID
- Event Code
- Event Name
- Venue
- Category
- Event Date and Time
- Ticket Price
- Available Seats

**3. Booking**
- Booking ID
- User ID
- Event ID
- Number of Tickets
- Total Price
- Booking Date
- Booking Status

## Important Booking Logic

### Ticket Booking

- Checks whether the event exists and has not started.
- Validates available ticket quantity.
- Uses conditional database updates to decrease available seats.
- Creates the booking record within the same database transaction.
- Prevents overselling when multiple users attempt to book the remaining tickets.

### Ticket Cancellation

- Verifies booking ownership.
- Checks booking status and event date.
- Changes the booking status from confirmed to cancelled.
- Restores seats exactly once.
- Maintains the original booking price for historical records.

## Security

- Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes.
- JWT-based authentication protects private API endpoints.
- Role-based authorization restricts administrator operations.
- Booking ownership is verified before cancellation.
- Pydantic validates incoming API requests.
- Database transactions maintain booking consistency.

## Screenshots

### Login Screen

![Login Screen](screenshots/login.png)

### Registration Screen

![Registration Screen](screenshots/register.png)

Additional screenshots:

- Event listing screen.
- Admin event management screen.
- User management screen.
- My Bookings screen.
- Ticket booking and cancellation screens.

## Test Report

Backend tests can be executed using:

```powershell
pytest -v
```

Frontend tests can be executed using:

```powershell
npm test
```

Production build:

```powershell
npm run build
```

Save the actual test results in `TEST_REPORT.md`.

## My AI Usage

- **Tool:** GitHub Copilot using Copilot SDK in VS Code.
- **Used For:** Turning the project plan into implementation steps; generating and refining the FastAPI/SQLAlchemy backend, React/Tailwind frontend, tests, and setup documentation.
- **Human Review:** I reviewed and ran the application, tested both admin and user flows, and checked the backend and frontend test results. I also reviewed and adjusted generated code when tests exposed setup or behavior issues.
- **Workflow Impact:** AI accelerated scaffolding and repetitive implementation. Running tests and exercising user flows helped me verify and correct generated code rather than accepting it without review.

## Future Improvements

- Online payment gateway integration.
- Email notifications for booking confirmation.
- Advanced event analytics and reporting.
- Production deployment and monitoring.
- AI-powered event discovery and assistance.

---

**Developed as a Full-Stack Event Ticket Booking System Project.**
