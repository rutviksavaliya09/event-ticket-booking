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


def test_complete_admin_user_booking_and_cancellation_flow(
    client,
    admin_user,
    regular_user,
):
    admin_token = create_access_token(admin_user.id, "admin")
    user_token = create_access_token(regular_user.id, "user")
    created = client.post(
        "/api/events",
        json={
            "event_code": "FLOW-1",
            "name": "End-to-End Concert",
            "venue": "City Arena",
            "category": "Music",
            "event_datetime": future_datetime().isoformat(),
            "ticket_price": 400,
            "available_seats": 5,
        },
        headers=auth_header(admin_token),
    )
    assert created.status_code == 201
    event_id = created.json()["id"]

    booked = client.post(
        f"/api/events/{event_id}/book",
        json={"tickets": 2},
        headers=auth_header(user_token),
    )
    assert booked.status_code == 201
    booking_id = booked.json()["id"]
    assert booked.json()["total_price"] == 800

    updated = client.put(
        f"/api/events/{event_id}",
        json={"ticket_price": 500},
        headers=auth_header(admin_token),
    )
    assert updated.status_code == 200
    assert client.get("/api/bookings/me", headers=auth_header(user_token)).json()[0]["total_price"] == 800

    cancelled = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=auth_header(user_token),
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert client.get("/api/events", headers=auth_header(user_token)).json()[0]["available_seats"] == 5

    repeated = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=auth_header(user_token),
    )
    assert repeated.status_code == 409
