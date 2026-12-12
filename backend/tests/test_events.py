from datetime import datetime, timedelta, timezone

from app.core.security import create_access_token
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
