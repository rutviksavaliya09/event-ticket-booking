from datetime import datetime, timedelta, timezone

from app.core.security import create_access_token
from app.models.booking import Booking
from app.models.event import Event
from tests.conftest import auth_header


def future_iso(hours=24):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


def test_admin_create_and_regular_user_forbidden(client, admin_user, regular_user):
    admin_token = create_access_token(admin_user.id, "admin")
    payload = {
        "event_code": "EVT-001",
        "name": "Python Meetup",
        "venue": "Main Hall",
        "category": "Technology",
        "event_datetime": future_iso(),
        "ticket_price": 500,
        "available_seats": 100,
    }
    created = client.post("/api/events", json=payload, headers=auth_header(admin_token))
    assert created.status_code == 201
    assert created.json()["event_code"] == "EVT-001"

    user_token = create_access_token(regular_user.id, "user")
    assert client.post("/api/events", json=payload, headers=auth_header(user_token)).status_code == 403


def test_duplicate_event_code_rejected(client, admin_user):
    token = create_access_token(admin_user.id, "admin")
    payload = {
        "event_code": "EVT-DUP",
        "name": "Event",
        "venue": "Venue",
        "category": "Music",
        "event_datetime": future_iso(),
        "ticket_price": 100,
        "available_seats": 10,
    }
    assert client.post("/api/events", json=payload, headers=auth_header(token)).status_code == 201
    assert client.post("/api/events", json=payload, headers=auth_header(token)).status_code == 409


def test_update_event_and_reject_duplicate_code(client, admin_user):
    token = create_access_token(admin_user.id, "admin")
    headers = auth_header(token)
    event_ids = []
    for code in ["UPDATE-1", "UPDATE-2"]:
        response = client.post(
            "/api/events",
            json={
                "event_code": code,
                "name": "Original",
                "venue": "Main Hall",
                "category": "Music",
                "event_datetime": future_iso(),
                "ticket_price": 100,
                "available_seats": 10,
            },
            headers=headers,
        )
        event_ids.append(response.json()["id"])

    updated = client.put(
        f"/api/events/{event_ids[0]}",
        json={"name": "Updated Event", "ticket_price": 125},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Updated Event"
    assert updated.json()["ticket_price"] == 125

    duplicate = client.put(
        f"/api/events/{event_ids[0]}",
        json={"event_code": "UPDATE-2"},
        headers=headers,
    )
    assert duplicate.status_code == 409
    assert client.get("/api/events", headers=headers).json()[0]["event_code"] == "UPDATE-1"


def test_search_filters(client, admin_user):
    token = create_access_token(admin_user.id, "admin")
    for code, name, venue, category, price in [
        ("A1", "Tech Expo", "Bangalore", "Technology", 300),
        ("A2", "Rock Night", "Mumbai", "Music", 800),
    ]:
        client.post(
            "/api/events",
            json={
                "event_code": code,
                "name": name,
                "venue": venue,
                "category": category,
                "event_datetime": future_iso(),
                "ticket_price": price,
                "available_seats": 20,
            },
            headers=auth_header(token),
        )

    result = client.get(
        "/api/events/search",
        params={"name": "Tech", "venue": "Bangalore", "category": "Technology", "min_price": 200, "max_price": 400},
        headers=auth_header(token),
    )
    assert result.status_code == 200
    assert len(result.json()) == 1
    assert result.json()[0]["event_code"] == "A1"


def test_admin_manage_events_includes_past_events_and_is_admin_only(
    client, admin_user, regular_user, db_session
):
    db_session.add(
        Event(
            event_code="PAST-1",
            name="Past Event",
            venue="Main Hall",
            category="Music",
            event_datetime=datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=1),
            ticket_price=100,
            available_seats=0,
        )
    )
    db_session.commit()
    admin_headers = auth_header(create_access_token(admin_user.id, "admin"))
    user_headers = auth_header(create_access_token(regular_user.id, "user"))

    response = client.get("/api/events/manage", headers=admin_headers)

    assert response.status_code == 200
    assert [event["event_code"] for event in response.json()] == ["PAST-1"]
    assert client.get("/api/events/manage", headers=user_headers).status_code == 403


def test_admin_can_delete_event_without_bookings(client, admin_user):
    headers = auth_header(create_access_token(admin_user.id, "admin"))
    created = client.post(
        "/api/events",
        json={
            "event_code": "DELETE-1",
            "name": "Temporary Event",
            "venue": "Main Hall",
            "category": "Music",
            "event_datetime": future_iso(),
            "ticket_price": 100,
            "available_seats": 10,
        },
        headers=headers,
    )

    deleted = client.delete(f"/api/events/{created.json()['id']}", headers=headers)

    assert deleted.status_code == 204
    assert client.get("/api/events", headers=headers).json() == []


def test_admin_cannot_delete_event_with_booking(client, admin_user, regular_user, db_session):
    headers = auth_header(create_access_token(admin_user.id, "admin"))
    created = client.post(
        "/api/events",
        json={
            "event_code": "DELETE-BOOKED",
            "name": "Booked Event",
            "venue": "Main Hall",
            "category": "Music",
            "event_datetime": future_iso(),
            "ticket_price": 100,
            "available_seats": 10,
        },
        headers=headers,
    )
    db_session.add(
        Booking(
            user_id=regular_user.id,
            event_id=created.json()["id"],
            tickets=1,
            total_price=100,
        )
    )
    db_session.commit()

    deleted = client.delete(f"/api/events/{created.json()['id']}", headers=headers)

    assert deleted.status_code == 409
    assert deleted.json()["detail"] == "Cannot delete an event with existing bookings"
    assert len(client.get("/api/events", headers=headers).json()) == 1
