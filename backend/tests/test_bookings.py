from datetime import datetime, timedelta, timezone

from app.core.security import create_access_token
from app.models.event import Event
from tests.conftest import auth_header


def future_datetime(hours=24):
    return datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=hours)


def create_event(db_session, code="BOOK-1", seats=10, price=250):
    event = Event(
        event_code=code,
        name="Test Event",
        venue="Test Venue",
        category="Test",
        event_datetime=future_datetime(),
        ticket_price=price,
        available_seats=seats,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


def test_booking_decreases_seats_and_snapshot_is_preserved(client, db_session, regular_user):
    event = create_event(db_session)
    token = create_access_token(regular_user.id, "user")
    result = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=auth_header(token),
    )
    assert result.status_code == 201
    assert result.json()["total_price"] == 750

    db_session.refresh(event)
    assert event.available_seats == 7

    event.ticket_price = 999
    db_session.commit()
    db_session.refresh(event)
    booking = client.get("/api/bookings/me", headers=auth_header(token)).json()[0]
    assert booking["total_price"] == 750


def test_invalid_quantities_and_insufficient_seats(client, db_session, regular_user):
    event = create_event(db_session, seats=2)
    token = create_access_token(regular_user.id, "user")
    for quantity in [0, -1, 1.5, "two"]:
        result = client.post(
            f"/api/events/{event.id}/book",
            json={"tickets": quantity},
            headers=auth_header(token),
        )
        assert result.status_code == 422

    result = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 3},
        headers=auth_header(token),
    )
    assert result.status_code == 409
    db_session.refresh(event)
    assert event.available_seats == 2


def test_owner_cancel_restores_seats_once(client, db_session, regular_user):
    event = create_event(db_session)
    token = create_access_token(regular_user.id, "user")
    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 4},
        headers=auth_header(token),
    ).json()

    cancelled = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_header(token),
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    db_session.refresh(event)
    assert event.available_seats == 10

    second = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_header(token),
    )
    assert second.status_code == 409
    db_session.refresh(event)
    assert event.available_seats == 10


def test_another_user_cannot_cancel(client, db_session, regular_user):
    event = create_event(db_session)
    owner_token = create_access_token(regular_user.id, "user")
    booking = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 1},
        headers=auth_header(owner_token),
    ).json()

    from app.models.user import User
    from app.core.security import hash_password
    other = User(name="Other", email="other@example.com", hashed_password=hash_password("password123"), role="user")
    db_session.add(other)
    db_session.commit()
    db_session.refresh(other)
    other_token = create_access_token(other.id, "user")

    result = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=auth_header(other_token),
    )
    assert result.status_code == 403
