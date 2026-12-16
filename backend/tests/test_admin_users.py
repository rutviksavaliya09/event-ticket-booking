from datetime import datetime, timedelta, timezone

from app.core.security import create_access_token
from app.models.event import Event
from tests.conftest import auth_header


def test_admin_can_view_users_and_their_booking_details(
    client, admin_user, regular_user, db_session
):
    event = Event(
        event_code="USER-BOOKING",
        name="Community Concert",
        venue="City Hall",
        category="Music",
        event_datetime=datetime.now(timezone.utc).replace(tzinfo=None)
        + timedelta(days=1),
        ticket_price=350,
        available_seats=8,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)

    user_token = create_access_token(regular_user.id, "user")
    booked = client.post(
        f"/api/events/{event.id}/book",
        json={"tickets": 2},
        headers=auth_header(user_token),
    )
    assert booked.status_code == 201

    admin_token = create_access_token(admin_user.id, "admin")
    response = client.get(
        "/api/users/manage",
        headers=auth_header(admin_token),
    )

    assert response.status_code == 200
    users = {user["email"]: user for user in response.json()}
    customer = users[regular_user.email]
    assert customer["name"] == regular_user.name
    assert customer["role"] == "user"
    assert "hashed_password" not in customer
    assert customer["bookings"] == [
        {
            "id": booked.json()["id"],
            "tickets": 2,
            "total_price": 700,
            "booked_at": customer["bookings"][0]["booked_at"],
            "status": "confirmed",
            "event": {
                "id": event.id,
                "event_code": event.event_code,
                "name": event.name,
                "venue": event.venue,
                "event_datetime": event.event_datetime.isoformat(),
            },
        }
    ]
    assert users[admin_user.email]["bookings"] == []


def test_user_management_is_admin_only(client, regular_user):
    user_token = create_access_token(regular_user.id, "user")

    assert client.get("/api/users/manage").status_code == 401
    assert client.get(
        "/api/users/manage",
        headers=auth_header(user_token),
    ).status_code == 403
