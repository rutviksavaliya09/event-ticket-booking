from datetime import datetime

from pydantic import BaseModel, StrictInt, Field

from app.schemas.events import EventResponse


class BookingRequest(BaseModel):
    tickets: StrictInt = Field(ge=1)


class BookingResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: EventResponse

    model_config = {"from_attributes": True}
