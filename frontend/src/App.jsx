import { useEffect, useState } from "react";
import api from "./api";

function readRole() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.role;
  } catch {
    return null;
  }
}

function toLocalDateTime(value) {
  const timestamp = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  const date = new Date(new Date(timestamp).getTime() - new Date(timestamp).getTimezoneOffset() * 60000);
  return date.toISOString().slice(0, 16);
}

function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input
        className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        {...props}
      />
    </label>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [role, setRole] = useState(readRole());
  const [view, setView] = useState("events");
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [message, setMessage] = useState("");
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [editingEvent, setEditingEvent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    name: "",
    venue: "",
    category: "",
    date_from: "",
    date_to: "",
    min_price: "",
    max_price: "",
  });

  useEffect(() => {
    if (token) {
      loadEvents();
      if (view === "bookings") loadBookings();
    }
  }, [token, view]);

  async function loadEvents() {
    setLoading(true);
    try {
      const params = Object.fromEntries(
        Object.entries(filters)
          .filter(([, value]) => value)
          .map(([field, value]) => [
            field,
            field === "date_from" || field === "date_to"
              ? new Date(value).toISOString()
              : value,
          ]),
      );
      const path = Object.keys(params).length ? "/api/events/search" : "/api/events";
      const response = await api.get(path, { params });
      setEvents(response.data);
    } catch (error) {
      setMessage(error.response?.data?.detail || "Unable to load events");
    } finally {
      setLoading(false);
    }
  }

  async function loadBookings() {
    setLoading(true);
    try {
      const response = await api.get("/api/bookings/me");
      setBookings(response.data);
    } catch (error) {
      setMessage(error.response?.data?.detail || "Unable to load bookings");
    } finally {
      setLoading(false);
    }
  }

  async function submitAuth(event) {
    event.preventDefault();
    setAuthError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
    };
    try {
      if (authMode === "register") {
        await api.post("/api/auth/register", payload);
      }
      const response = await api.post("/api/auth/login", {
        email: payload.email,
        password: payload.password,
      });
      localStorage.setItem("token", response.data.access_token);
      setToken(response.data.access_token);
      setRole(readRole());
    } catch (error) {
      setAuthError(error.response?.data?.detail || "Authentication failed");
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setToken(null);
    setRole(null);
  }

  async function book(eventId) {
    const quantity = Number(document.getElementById(`quantity-${eventId}`)?.value || 1);
    try {
      await api.post(`/api/events/${eventId}/book`, { tickets: quantity });
      setMessage("Booking confirmed");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Booking failed");
    }
  }

  async function cancel(bookingId) {
    try {
      await api.post(`/api/bookings/${bookingId}/cancel`);
      setMessage("Booking cancelled");
      await loadBookings();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Cancellation failed");
    }
  }

  async function deleteEvent(eventId) {
    if (!window.confirm("Delete this event?")) return;
    try {
      await api.delete(`/api/events/${eventId}`);
      setMessage("Event deleted");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Delete failed");
    }
  }

  async function saveEvent(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const data = {
      event_code: form.get("event_code"),
      name: form.get("name"),
      venue: form.get("venue"),
      category: form.get("category"),
      event_datetime: new Date(form.get("event_datetime")).toISOString(),
      ticket_price: Number(form.get("ticket_price")),
      available_seats: Number(form.get("available_seats")),
    };
    try {
      if (editingEvent) {
        await api.put(`/api/events/${editingEvent.id}`, data);
        setMessage("Event updated");
      } else {
        await api.post("/api/events", data);
        setMessage("Event created");
      }
      formElement.reset();
      setEditingEvent(null);
      setView("events");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Could not save event");
    }
  }

  function startEditingEvent(event) {
    setEditingEvent({
      ...event,
      localDateTime: toLocalDateTime(event.event_datetime),
    });
    setView("admin");
  }

  async function addSeats(eventId) {
    const seats = Number(window.prompt("Number of seats to add", "10"));
    if (!seats || seats < 1) return;
    try {
      await api.post(`/api/events/${eventId}/add-seats`, { seats });
      setMessage("Seats added");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Could not add seats");
    }
  }

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <section className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
          <h1 className="mb-1 text-2xl font-bold">{authMode === "login" ? "Welcome back" : "Create account"}</h1>
          <p className="mb-6 text-sm text-slate-500">Event Ticket Booking</p>
          <form onSubmit={submitAuth} className="space-y-4">
            {authMode === "register" && <Field label="Name" name="name" required />}
            <Field label="Email" name="email" type="email" required />
            <Field label="Password" name="password" type="password" minLength="6" required />
            {authError && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{authError}</p>}
            <button className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">
              {authMode === "login" ? "Login" : "Register"}
            </button>
          </form>
          <button
            className="mt-4 text-sm font-medium text-indigo-600"
            onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
          >
            {authMode === "login" ? "New user? Register" : "Already registered? Login"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <button className="text-xl font-bold text-indigo-700" onClick={() => setView("events")}>
            TicketHub
          </button>
          <nav className="flex gap-2 text-sm">
            <button className="rounded px-3 py-2 hover:bg-slate-100" onClick={() => setView("events")}>Events</button>
            <button className="rounded px-3 py-2 hover:bg-slate-100" onClick={() => setView("bookings")}>My Bookings</button>
            {role === "admin" && <button className="rounded px-3 py-2 hover:bg-slate-100" onClick={() => setView("admin")}>Admin</button>}
            <button className="rounded px-3 py-2 text-red-600 hover:bg-red-50" onClick={logout}>Logout</button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {message && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm">
            <span>{message}</span>
            <button onClick={() => setMessage("")}>x</button>
          </div>
        )}

        {view === "events" && (
          <>
            <div className="mb-6 grid gap-3 rounded-xl bg-white p-4 shadow-sm md:grid-cols-4">
              {["name", "venue", "category"].map((field) => (
                <Field
                  key={field}
                  label={field[0].toUpperCase() + field.slice(1)}
                  value={filters[field]}
                  onChange={(event) => setFilters({ ...filters, [field]: event.target.value })}
                />
              ))}
              <Field
                label="From date"
                type="datetime-local"
                value={filters.date_from}
                onChange={(event) => setFilters({ ...filters, date_from: event.target.value })}
              />
              <Field
                label="To date"
                type="datetime-local"
                value={filters.date_to}
                onChange={(event) => setFilters({ ...filters, date_to: event.target.value })}
              />
              <Field
                label="Minimum price"
                type="number"
                min="0"
                value={filters.min_price}
                onChange={(event) => setFilters({ ...filters, min_price: event.target.value })}
              />
              <Field
                label="Maximum price"
                type="number"
                min="0"
                value={filters.max_price}
                onChange={(event) => setFilters({ ...filters, max_price: event.target.value })}
              />
              <button className="h-10 self-end rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white" onClick={loadEvents}>
                Search
              </button>
            </div>
            {loading ? <p>Loading events...</p> : events.length === 0 ? <p className="text-slate-500">No upcoming events found.</p> : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {events.map((event) => (
                  <article key={event.id} className="rounded-xl bg-white p-5 shadow-sm">
                    <div className="mb-3 flex items-start justify-between">
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{event.category}</span>
                      <span className="font-bold text-indigo-700">₹{event.ticket_price}</span>
                    </div>
                    <h2 className="text-lg font-bold">{event.name}</h2>
                    <p className="mt-1 text-sm text-slate-500">{event.venue}</p>
                    <p className="mt-2 text-sm">{new Date(event.event_datetime).toLocaleString()}</p>
                    <p className="mt-3 text-sm font-medium">{event.available_seats} seats available</p>
                    <div className="mt-4 flex gap-2">
                      <input id={`quantity-${event.id}`} type="number" min="1" defaultValue="1" className="w-20 rounded border px-2" />
                      <button
                        disabled={event.available_seats === 0}
                        onClick={() => book(event.id)}
                        className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        Book
                      </button>
                    </div>
                    {role === "admin" && (
                      <div className="mt-3 flex gap-2 border-t pt-3 text-sm">
                        <button className="text-indigo-600" onClick={() => startEditingEvent(event)}>Edit</button>
                        <button className="text-indigo-600" onClick={() => addSeats(event.id)}>Add seats</button>
                        <button className="ml-auto text-red-600" onClick={() => deleteEvent(event.id)}>Delete</button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {view === "bookings" && (
          <>
            <h1 className="mb-5 text-2xl font-bold">My Bookings</h1>
            {loading ? <p>Loading bookings...</p> : bookings.length === 0 ? <p className="text-slate-500">No bookings yet.</p> : (
              <div className="space-y-3">
                {bookings.map((booking) => (
                  <article key={booking.id} className="flex flex-col justify-between gap-3 rounded-xl bg-white p-5 shadow-sm md:flex-row md:items-center">
                    <div>
                      <h2 className="font-bold">{booking.event.name}</h2>
                      <p className="text-sm text-slate-500">{booking.tickets} ticket(s) · ₹{booking.total_price}</p>
                      <p className="mt-1 text-xs capitalize text-slate-600">Status: {booking.status}</p>
                    </div>
                    {booking.status === "confirmed" && (
                      <button onClick={() => cancel(booking.id)} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                        Cancel
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {view === "admin" && role === "admin" && (
          <>
            <h1 className="mb-5 text-2xl font-bold">{editingEvent ? "Edit Event" : "Create Event"}</h1>
            <form key={editingEvent?.id || "create"} onSubmit={saveEvent} className="grid gap-4 rounded-xl bg-white p-5 shadow-sm md:grid-cols-2">
              <Field label="Event code" name="event_code" defaultValue={editingEvent?.event_code} required />
              <Field label="Name" name="name" defaultValue={editingEvent?.name} required />
              <Field label="Venue" name="venue" defaultValue={editingEvent?.venue} required />
              <Field label="Category" name="category" defaultValue={editingEvent?.category} required />
              <Field label="Date and time" name="event_datetime" type="datetime-local" defaultValue={editingEvent?.localDateTime} required />
              <Field label="Ticket price" name="ticket_price" type="number" min="0.01" step="0.01" defaultValue={editingEvent?.ticket_price} required />
              <Field label="Available seats" name="available_seats" type="number" min="0" step="1" defaultValue={editingEvent?.available_seats} required />
              <div className="mt-6 flex gap-3">
                <button className="h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white">
                  {editingEvent ? "Save changes" : "Create event"}
                </button>
                {editingEvent && (
                  <button
                    type="button"
                    className="h-10 rounded-lg border px-4 text-sm"
                    onClick={() => {
                      setEditingEvent(null);
                      setView("events");
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
