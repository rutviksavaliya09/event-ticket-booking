from app.main import app


def test_register_and_login(client):
    registered = client.post(
        "/api/auth/register",
        json={"name": "Test User", "email": "test@example.com", "password": "secret123"},
    )
    assert registered.status_code == 201
    assert registered.json()["email"] == "test@example.com"

    login = client.post(
        "/api/auth/login",
        json={"email": "test@example.com", "password": "secret123"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]


def test_duplicate_email_and_wrong_password(client):
    payload = {"name": "Test", "email": "test@example.com", "password": "secret123"}
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 409

    result = client.post(
        "/api/auth/login",
        json={"email": "test@example.com", "password": "wrong"},
    )
    assert result.status_code == 401


def test_invalid_token_is_rejected(client):
    result = client.get("/api/events", headers={"Authorization": "Bearer invalid"})
    assert result.status_code == 401
