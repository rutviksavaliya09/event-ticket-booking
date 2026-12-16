from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import require_admin
from app.database import get_db
from app.models.booking import Booking
from app.models.user import User
from app.schemas.admin_users import AdminBookingSummary, AdminEventSummary, AdminUserSummary


router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/manage", response_model=list[AdminUserSummary])
def manage_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    users = db.scalars(
        select(User).order_by(User.created_at.desc(), User.id.desc())
    ).all()
    bookings = db.scalars(
        select(Booking)
        .options(joinedload(Booking.event))
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    ).all()

    bookings_by_user: dict[int, list[AdminBookingSummary]] = {
        user.id: [] for user in users
    }
    for booking in bookings:
        if booking.user_id in bookings_by_user:
            bookings_by_user[booking.user_id].append(
                AdminBookingSummary(
                    id=booking.id,
                    tickets=booking.tickets,
                    total_price=booking.total_price,
                    booked_at=booking.booked_at,
                    status=booking.status,
                    event=AdminEventSummary.model_validate(booking.event),
                )
            )

    return [
        AdminUserSummary(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            created_at=user.created_at,
            bookings=bookings_by_user[user.id],
        )
        for user in users
    ]
