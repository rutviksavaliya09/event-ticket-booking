from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin
from app.database import get_db
from app.models.booking import Booking
from app.models.event import Event
from app.schemas.events import (
    AddSeatsRequest,
    EventCreate,
    EventResponse,
    EventUpdate,
)


router = APIRouter(prefix="/api/events", tags=["events"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def event_datetime_value(value: datetime) -> datetime:
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    if db.scalar(select(Event).where(Event.event_code == payload.event_code)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event code already exists")

    event_time = event_datetime_value(payload.event_datetime)
    if event_time <= utc_now():
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Event date/time must be in the future")

    event = Event(
        event_code=payload.event_code.strip(),
        name=payload.name.strip(),
        venue=payload.venue.strip(),
        category=payload.category.strip(),
        event_datetime=event_time,
        ticket_price=payload.ticket_price,
        available_seats=payload.available_seats,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.get("", response_model=list[EventResponse])
def list_events(
    db: Session = Depends(get_db),
    _: object = Depends(get_current_user),
):
    now = utc_now()
    events = db.scalars(select(Event).where(Event.event_datetime >= now).order_by(Event.event_datetime)).all()
    return events


@router.get("/search", response_model=list[EventResponse])
def search_events(
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
    _: object = Depends(get_current_user),
):
    statement = select(Event).where(Event.event_datetime >= utc_now())
    if name:
        statement = statement.where(Event.name.ilike(f"%{name}%"))
    if venue:
        statement = statement.where(Event.venue.ilike(f"%{venue}%"))
    if category:
        statement = statement.where(Event.category.ilike(f"%{category}%"))
    if date_from:
        statement = statement.where(Event.event_datetime >= event_datetime_value(date_from))
    if date_to:
        statement = statement.where(Event.event_datetime <= event_datetime_value(date_to))
    if min_price is not None:
        statement = statement.where(Event.ticket_price >= min_price)
    if max_price is not None:
        statement = statement.where(Event.ticket_price <= max_price)
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="min_price cannot exceed max_price")
    return db.scalars(statement.order_by(Event.event_datetime)).all()


@router.get("/manage", response_model=list[EventResponse])
def manage_events(
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    return db.scalars(select(Event).order_by(Event.event_datetime)).all()


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    if payload.event_code is not None:
        duplicate = db.scalar(
            select(Event).where(Event.event_code == payload.event_code, Event.id != event_id)
        )
        if duplicate:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event code already exists")

    changes = payload.model_dump(exclude_unset=True)
    if "event_datetime" in changes:
        changes["event_datetime"] = event_datetime_value(changes["event_datetime"])
        if changes["event_datetime"] <= utc_now():
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Event date/time must be in the future")
    for field, value in changes.items():
        setattr(event, field, value.strip() if isinstance(value, str) else value)
    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if db.scalar(select(Booking.id).where(Booking.event_id == event_id).limit(1)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete an event with existing bookings",
        )
    db.delete(event)
    db.commit()
    return None


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _: object = Depends(require_admin),
):
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    event.available_seats += payload.seats
    db.commit()
    db.refresh(event)
    return event
