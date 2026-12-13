import { useEffect, useState } from "react";
import api from "./api";

function readRole() {
  const token = window.localStorage.getItem("token");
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

function formatEventDate(value) {
  const timestamp = /[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="field-label mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input
        className="field-input w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        {...props}
      />
    </label>
  );
}

export default function App() {
  const [token, setToken] = useState(window.localStorage.getItem("token"));
  const [role, setRole] = useState(readRole());
  const [view, setView] = useState("events");
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [authPending, setAuthPending] = useState(false);
  const [message, setMessage] = useState("");
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [editingEvent, setEditingEvent] = useState(null);
  const [bookingQuantities, setBookingQuantities] = useState({});
  const [pendingAction, setPendingAction] = useState("");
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

  async function loadEvents(filtersToUse = filters) {
    setLoading(true);
    try {
      const params = Object.fromEntries(
        Object.entries(filtersToUse)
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
      setBookingQuantities({});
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
    setAuthPending(true);
    try {
      if (authMode === "register") {
        await api.post("/api/auth/register", payload);
      }
      const response = await api.post("/api/auth/login", {
        email: payload.email,
        password: payload.password,
      });
      window.localStorage.setItem("token", response.data.access_token);
      setToken(response.data.access_token);
      setRole(readRole());
    } catch (error) {
      setAuthError(error.response?.data?.detail || "Authentication failed");
    } finally {
      setAuthPending(false);
    }
  }

  function logout() {
    window.localStorage.removeItem("token");
    setToken(null);
    setRole(null);
  }

  async function book(eventId) {
    const quantity = Number(bookingQuantities[eventId] || 1);
    setPendingAction(`book-${eventId}`);
    try {
      await api.post(`/api/events/${eventId}/book`, { tickets: quantity });
      setMessage("Booking confirmed");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Booking failed");
    } finally {
      setPendingAction("");
    }
  }

  async function cancel(bookingId) {
    setPendingAction(`cancel-${bookingId}`);
    try {
      await api.post(`/api/bookings/${bookingId}/cancel`);
      setMessage("Booking cancelled");
      await loadBookings();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Cancellation failed");
    } finally {
      setPendingAction("");
    }
  }

  async function deleteEvent(eventId) {
    if (!window.confirm("Delete this event?")) return;
    setPendingAction(`delete-${eventId}`);
    try {
      await api.delete(`/api/events/${eventId}`);
      setMessage("Event deleted");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Delete failed");
    } finally {
      setPendingAction("");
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
    setPendingAction("save-event");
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
    } finally {
      setPendingAction("");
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
    setPendingAction(`seats-${eventId}`);
    try {
      await api.post(`/api/events/${eventId}/add-seats`, { seats });
      setMessage("Seats added");
      await loadEvents();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Could not add seats");
    } finally {
      setPendingAction("");
    }
  }

  if (!token) {
    return (
      <main className="auth-page">
        <div className="auth-layout">
          <section className="auth-story">
            <a className="brand brand-light" href="/" aria-label="TicketHub home">
              <span className="brand-mark">T</span><span>tickethub</span>
            </a>
            <div className="auth-story-copy">
              <span className="eyebrow eyebrow-light">Make room for a good time</span>
              <h1>Make plans.<br />Make memories.</h1>
              <p>Find your next favorite night out, then make it official in a few clicks.</p>
            </div>
            <div className="story-ticket" aria-hidden="true">
              <span className="ticket-spark">✦</span>
              <span className="ticket-label">YOUR NEXT<br />GREAT NIGHT</span>
              <span className="ticket-line" />
              <span className="ticket-date">LIVE · MUSIC · CULTURE</span>
            </div>
            <span className="auth-story-foot">Good things happen when you go.</span>
          </section>
          <section className="auth-panel">
            <div className="auth-mobile-brand brand">
              <span className="brand-mark">T</span><span>tickethub</span>
            </div>
            <div className="auth-form-wrap">
              <span className="eyebrow">{authMode === "login" ? "YOUR NEXT NIGHT STARTS HERE" : "JOIN THE GUEST LIST"}</span>
              <h2>{authMode === "login" ? "Welcome back" : "Create your account"}</h2>
              <p className="auth-intro">
                {authMode === "login"
                  ? "Sign in to find events and keep your plans in one place."
                  : "A few details and you’re ready to discover something great."}
              </p>
              <form onSubmit={submitAuth} className="auth-form">
                {authMode === "register" && <Field label="Full name" name="name" autoComplete="name" placeholder="How should we call you?" required />}
                <Field label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
                <Field label="Password" name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength="6" placeholder="At least 6 characters" required />
                {authError && <p className="form-error" role="alert">{authError}</p>}
                <button disabled={authPending} className="button button-primary auth-submit">
                  {authPending ? "Please wait..." : authMode === "login" ? "Sign in" : "Create account"}
                  {!authPending && <span aria-hidden="true">→</span>}
                </button>
              </form>
              <p className="auth-switch">
                {authMode === "login" ? "New to TicketHub?" : "Already have an account?"}
                <button
                  onClick={() => {
                    setAuthError("");
                    setAuthMode(authMode === "login" ? "register" : "login");
                  }}
                >
                  {authMode === "login" ? "Create an account" : "Sign in"}
                </button>
              </p>
              <p className="auth-privacy">Your details stay private and secure.</p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <button className="brand" onClick={() => { setView("events"); setEditingEvent(null); }}>
            <span className="brand-mark">T</span><span>tickethub</span>
          </button>
          <nav className="main-nav" aria-label="Main navigation">
            <button className={view === "events" ? "nav-link active" : "nav-link"} onClick={() => { setView("events"); setEditingEvent(null); }}>Explore events</button>
            <button className={view === "bookings" ? "nav-link active" : "nav-link"} onClick={() => setView("bookings")}>My bookings</button>
            {role === "admin" && <button className={view === "admin" ? "nav-link active" : "nav-link"} onClick={() => setView("admin")}>Manage events</button>}
          </nav>
          <div className="header-account">
            <span className="account-avatar" aria-hidden="true">{role === "admin" ? "A" : "G"}</span>
            <span className="account-role">{role === "admin" ? "Admin" : "Guest"}</span>
            <button className="signout-button" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>

      <main className="page-content">
        {message && (
          <div className="notice" role="status" aria-live="polite">
            <span>{message}</span>
            <button aria-label="Dismiss message" onClick={() => setMessage("")}>×</button>
          </div>
        )}

        {view === "events" && (
          <>
            <section className="events-hero">
              <div className="hero-copy">
                <span className="eyebrow eyebrow-light">LIFE IS BETTER OUT THERE</span>
                <h1>Find your<br />kind of <em>fun.</em></h1>
                <p>Concerts, culture, and the moments you’ll talk about tomorrow.</p>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="hero-orbit orbit-one" />
                <div className="hero-orbit orbit-two" />
                <div className="hero-sun">✦</div>
                <span className="hero-word hero-word-top">GOOD</span>
                <span className="hero-word hero-word-bottom">TIMES</span>
                <span className="hero-ticket">ADMIT ONE</span>
              </div>
            </section>
            <div className="section-heading">
              <div>
                <span className="eyebrow">THE GOOD STUFF</span>
                <h2>Events worth going out for</h2>
                <p>Find a date, pick a vibe, make it a night.</p>
              </div>
              {role === "admin" && (
                <button className="button button-outline" onClick={() => { setEditingEvent(null); setView("admin"); }}>
                  <span aria-hidden="true">＋</span> Add an event
                </button>
              )}
            </div>
            <div className="filter-panel">
              <div className="filter-topline">
                <div><h3>Find your next event</h3><p>Mix and match filters to find your perfect plan.</p></div>
                <button className="text-button" onClick={() => {
                  const clearedFilters = { name: "", venue: "", category: "", date_from: "", date_to: "", min_price: "", max_price: "" };
                  setFilters(clearedFilters);
                  loadEvents(clearedFilters);
                }}>Clear filters</button>
              </div>
              <div className="filter-grid">
              {["name", "venue", "category"].map((field) => (
                <Field
                  key={field}
                  label={field === "name" ? "Event name" : field[0].toUpperCase() + field.slice(1)}
                  placeholder={field === "name" ? "Try ‘jazz’ or ‘comedy’" : field === "venue" ? "Any location" : "Any category"}
                  value={filters[field]}
                  onChange={(event) => setFilters({ ...filters, [field]: event.target.value })}
                />
              ))}
              <Field
                label="From"
                type="datetime-local"
                value={filters.date_from}
                onChange={(event) => setFilters({ ...filters, date_from: event.target.value })}
              />
              <Field
                label="To"
                type="datetime-local"
                value={filters.date_to}
                onChange={(event) => setFilters({ ...filters, date_to: event.target.value })}
              />
              <Field
                label="Min price (₹)"
                type="number"
                min="0"
                placeholder="No minimum"
                value={filters.min_price}
                onChange={(event) => setFilters({ ...filters, min_price: event.target.value })}
              />
              <Field
                label="Max price (₹)"
                type="number"
                min="0"
                placeholder="No maximum"
                value={filters.max_price}
                onChange={(event) => setFilters({ ...filters, max_price: event.target.value })}
              />
              <button className="button button-primary search-button" onClick={() => loadEvents()} disabled={loading}>
                {loading ? "Searching..." : "Search events"}
                {!loading && <span aria-hidden="true">→</span>}
              </button>
            </div>
            </div>
            <div className="results-caption">
              <span>{loading ? "Looking for events..." : `${events.length} ${events.length === 1 ? "event" : "events"} to explore`}</span>
              <span className="results-caption-note">All times shown in your local timezone</span>
            </div>
            {loading ? (
              <div className="event-grid" aria-label="Loading events">
                {[1, 2, 3].map((item) => <div className="event-skeleton" key={item}><span /><span /><span /></div>)}
              </div>
            ) : events.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">✦</span>
                <h3>No events found just yet</h3>
                <p>Try broadening your search, or check back soon for something new.</p>
                <button className="button button-outline" onClick={() => {
                  const clearedFilters = { name: "", venue: "", category: "", date_from: "", date_to: "", min_price: "", max_price: "" };
                  setFilters(clearedFilters);
                  loadEvents(clearedFilters);
                }}>Show all events</button>
              </div>
            ) : (
              <div className="event-grid">
                {events.map((event) => (
                  <article key={event.id} className="event-card">
                    <div className={`event-card-art art-${event.id % 4}`}>
                      <span className="event-category">{event.category}</span>
                      <span className="event-card-glyph" aria-hidden="true">{["✦", "◒", "♫", "✳"][event.id % 4]}</span>
                      <span className="event-code">{event.event_code}</span>
                    </div>
                    <div className="event-card-body">
                      <div className="event-date">{formatEventDate(event.event_datetime)}</div>
                      <h3>{event.name}</h3>
                      <p className="event-venue"><span aria-hidden="true">⌖</span> {event.venue}</p>
                      <div className="event-card-meta">
                        <span className={event.available_seats === 0 ? "seat-count sold-out" : "seat-count"}>
                          {event.available_seats === 0 ? "Sold out" : `${event.available_seats} seats left`}
                        </span>
                        <span className="event-price">₹{Number(event.ticket_price).toLocaleString("en-IN")}<small> / ticket</small></span>
                      </div>
                      <div className="booking-controls">
                        <label className="sr-only" htmlFor={`quantity-${event.id}`}>Tickets for {event.name}</label>
                        <input
                          id={`quantity-${event.id}`}
                          type="number"
                          min="1"
                          max={event.available_seats}
                          value={bookingQuantities[event.id] || 1}
                          onChange={(change) => setBookingQuantities({ ...bookingQuantities, [event.id]: change.target.value })}
                          disabled={event.available_seats === 0}
                        />
                      <button
                        disabled={event.available_seats === 0 || pendingAction === `book-${event.id}`}
                        onClick={() => book(event.id)}
                        className="button button-primary book-button"
                      >
                        {pendingAction === `book-${event.id}` ? "Booking..." : event.available_seats === 0 ? "Sold out" : "Get tickets"}
                      </button>
                    </div>
                    {role === "admin" && (
                      <div className="admin-actions">
                        <button onClick={() => startEditingEvent(event)}>Edit</button>
                        <button onClick={() => addSeats(event.id)} disabled={pendingAction === `seats-${event.id}`}>Add seats</button>
                        <button className="danger-action" onClick={() => deleteEvent(event.id)} disabled={pendingAction === `delete-${event.id}`}>Delete</button>
                      </div>
                    )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {view === "bookings" && (
          <>
            <section className="page-heading">
              <span className="eyebrow">YOUR PLANS</span>
              <h1>My bookings</h1>
              <p>All your tickets and upcoming plans, together in one place.</p>
            </section>
            {loading ? (
              <div className="empty-state"><span className="loading-spinner" /> Loading your bookings...</div>
            ) : bookings.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon" aria-hidden="true">✦</span>
                <h3>Your next story starts here</h3>
                <p>You haven’t booked any events yet. There’s plenty to discover.</p>
                <button className="button button-primary" onClick={() => setView("events")}>Explore events <span aria-hidden="true">→</span></button>
              </div>
            ) : (
              <div className="booking-list">
                {bookings.map((booking) => (
                  <article key={booking.id} className="booking-card">
                    <div className="booking-icon" aria-hidden="true">T</div>
                    <div className="booking-details">
                      <span className="eyebrow">BOOKING #{String(booking.id).padStart(4, "0")}</span>
                      <h3>{booking.event.name}</h3>
                      <p>{booking.event.venue} <span>·</span> {formatEventDate(booking.event.event_datetime)}</p>
                    </div>
                    <div className="booking-summary">
                      <strong>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</strong>
                      <span>₹{Number(booking.total_price).toLocaleString("en-IN")}</span>
                    </div>
                    <span className={`status-pill status-${booking.status}`}>{booking.status}</span>
                    {booking.status === "confirmed" && (
                      <button disabled={pendingAction === `cancel-${booking.id}`} onClick={() => cancel(booking.id)} className="button button-cancel">
                        {pendingAction === `cancel-${booking.id}` ? "Cancelling..." : "Cancel"}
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
            <section className="page-heading">
              <span className="eyebrow">{editingEvent ? "EVENT DETAILS" : "HOST TO THE GOOD TIMES"}</span>
              <h1>{editingEvent ? "Edit event" : "Create an event"}</h1>
              <p>{editingEvent ? "Update the details for this event." : "Put something wonderful on the calendar."}</p>
            </section>
            <form key={editingEvent?.id || "create"} onSubmit={saveEvent} className="admin-form">
              <div className="admin-form-heading">
                <span className="form-icon">✦</span>
                <div><h2>{editingEvent ? "Event information" : "The details"}</h2><p>Fields marked with * are required.</p></div>
              </div>
              <div className="admin-form-grid">
                <Field label="Event code *" name="event_code" defaultValue={editingEvent?.event_code} required />
                <Field label="Event name *" name="name" defaultValue={editingEvent?.name} placeholder="Give your event a name" required />
                <Field label="Venue *" name="venue" defaultValue={editingEvent?.venue} placeholder="Where is it happening?" required />
                <Field label="Category *" name="category" defaultValue={editingEvent?.category} placeholder="Music, arts, food..." required />
                <Field label="Date and time *" name="event_datetime" type="datetime-local" defaultValue={editingEvent?.localDateTime} required />
                <Field label="Ticket price (₹) *" name="ticket_price" type="number" min="0.01" step="0.01" defaultValue={editingEvent?.ticket_price} required />
                <Field label="Available seats *" name="available_seats" type="number" min="0" step="1" defaultValue={editingEvent?.available_seats} required />
              </div>
              <div className="admin-form-footer">
                <button disabled={pendingAction === "save-event"} className="button button-primary">
                  {pendingAction === "save-event" ? "Saving..." : editingEvent ? "Save changes" : "Create event"}
                  {pendingAction !== "save-event" && <span aria-hidden="true">→</span>}
                </button>
                {editingEvent && (
                  <button
                    type="button"
                    className="button button-outline"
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
      <footer className="app-footer">
        <span className="brand-mark footer-mark">T</span>
        <span>Making room for good times.</span>
        <span className="footer-copy">TicketHub · Your plans, in one place</span>
      </footer>
    </div>
  );
}
