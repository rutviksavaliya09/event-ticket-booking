from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.schemas.bookings import BookingRequest, BookingResponse


router = APIRouter(prefix="/api", tags=["bookings"])


def aware_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


@router.post("/events/{event_id}/book", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def book_event(
    event_id: int,
    payload: BookingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if aware_utc(event.event_datetime) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Cannot book a past event")
    try:
        seat_update = db.execute(
            update(Event)
            .where(
                Event.id == event.id,
                Event.available_seats >= payload.tickets,
            )
            .values(available_seats=Event.available_seats - payload.tickets)
            .execution_options(synchronize_session=False)
        )
        if seat_update.rowcount != 1:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Not enough seats available")

        booking = Booking(
            user_id=current_user.id,
            event_id=event.id,
            tickets=payload.tickets,
            total_price=payload.tickets * event.ticket_price,
            status="confirmed",
        )
        db.add(booking)
        db.commit()
        db.refresh(booking)
        return booking
    except Exception:
        db.rollback()
        raise


@router.get("/bookings/me", response_model=list[BookingResponse])
def my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    bookings = db.scalars(
        select(Booking)
        .where(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
    ).all()
    return bookings


@router.post("/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = db.get(Booking, booking_id)
    if booking is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    if booking.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You cannot cancel another user's booking")
    if booking.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Booking is already cancelled")

    event = db.get(Event, booking.event_id)
    if event is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    if aware_utc(event.event_datetime) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Cannot cancel after the event has started")

    try:
        cancellation = db.execute(
            update(Booking)
            .where(
                Booking.id == booking.id,
                Booking.user_id == current_user.id,
                Booking.status == "confirmed",
            )
            .values(status="cancelled")
            .execution_options(synchronize_session=False)
        )
        if cancellation.rowcount != 1:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Booking is already cancelled")
        db.execute(
            update(Event)
            .where(Event.id == event.id)
            .values(available_seats=Event.available_seats + booking.tickets)
            .execution_options(synchronize_session=False)
        )
        db.commit()
        db.refresh(booking)
        return booking
    except Exception:
        db.rollback()
        raise
