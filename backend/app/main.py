from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.models import booking, event, user
from app.routers import auth, bookings, events, users


Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Event Ticket Booking API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)
app.include_router(users.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
