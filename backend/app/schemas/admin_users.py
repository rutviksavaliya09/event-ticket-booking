from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AdminEventSummary(BaseModel):
    id: int
    event_code: str
    name: str
    venue: str
    event_datetime: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminBookingSummary(BaseModel):
    id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: AdminEventSummary

    model_config = ConfigDict(from_attributes=True)


class AdminUserSummary(BaseModel):
    id: int
    name: str
    email: str
    role: str
    created_at: datetime
    bookings: list[AdminBookingSummary]

    model_config = ConfigDict(from_attributes=True)
