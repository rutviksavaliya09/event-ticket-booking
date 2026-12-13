import pytest

from app.create_admin import create_admin_account
from app.core.security import verify_password
from app.models.user import User


def test_create_admin_account_hashes_password(db_session):
    admin = create_admin_account(
        db_session,
        "  Event Admin ",
        "ADMIN@example.com",
        "a-long-admin-password",
    )

    assert admin.name == "Event Admin"
    assert admin.email == "admin@example.com"
    assert admin.role == "admin"
    assert admin.hashed_password != "a-long-admin-password"
    assert verify_password("a-long-admin-password", admin.hashed_password)


def test_admin_bootstrap_rejects_existing_account_without_escalating(db_session, regular_user):
    with pytest.raises(ValueError, match="already exists"):
        create_admin_account(
            db_session,
            "Admin",
            regular_user.email,
            "a-long-admin-password",
        )

    db_session.refresh(regular_user)
    assert regular_user.role == "user"


def test_admin_bootstrap_requires_a_long_password(db_session):
    with pytest.raises(ValueError, match="at least 12"):
        create_admin_account(db_session, "Admin", "new-admin@example.com", "short")
    assert db_session.query(User).count() == 0
