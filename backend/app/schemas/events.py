from datetime import datetime

from pydantic import BaseModel, Field, StrictInt


class EventCreate(BaseModel):
    event_code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=255)
    venue: str = Field(min_length=1, max_length=255)
    category: str = Field(min_length=1, max_length=100)
    event_datetime: datetime
    ticket_price: float = Field(gt=0)
    available_seats: StrictInt = Field(ge=0)


class EventUpdate(BaseModel):
    event_code: str | None = Field(default=None, min_length=1, max_length=50)
    name: str | None = Field(default=None, min_length=1, max_length=255)
    venue: str | None = Field(default=None, min_length=1, max_length=255)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    event_datetime: datetime | None = None
    ticket_price: float | None = Field(default=None, gt=0)
    available_seats: StrictInt | None = Field(default=None, ge=0)


class EventResponse(BaseModel):
    id: int
    event_code: str
    name: str
    venue: str
    category: str
    event_datetime: datetime
    ticket_price: float
    available_seats: int

    model_config = {"from_attributes": True}


class AddSeatsRequest(BaseModel):
    seats: StrictInt = Field(gt=0)
