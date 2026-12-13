from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database import Base, SessionLocal, engine
from app.models import booking, event, user
from app.models.user import User


email_adapter = TypeAdapter(EmailStr)


def create_admin_account(db: Session, name: str, email: str, password: str) -> User:
    clean_name = name.strip()
    clean_email = str(email_adapter.validate_python(email)).lower()
    if not clean_name:
        raise ValueError("Name cannot be empty")
    if len(password) < 12:
        raise ValueError("Admin password must be at least 12 characters")
    if db.scalar(select(User).where(User.email == clean_email)):
        raise ValueError("An account with this email already exists; choose a different email")

    admin = User(
        name=clean_name,
        email=clean_email,
        hashed_password=hash_password(password),
        role="admin",
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def main() -> None:
    Base.metadata.create_all(bind=engine)
    name = input("Admin name: ")
    email = input("Admin email: ")
    password = getpass("Admin password (minimum 12 characters): ")
    confirmation = getpass("Confirm admin password: ")
    if password != confirmation:
        raise SystemExit("Passwords do not match")

    with SessionLocal() as db:
        try:
            admin = create_admin_account(db, name, email, password)
        except (ValueError, ValidationError) as error:
            raise SystemExit(str(error)) from error
    print(f"Admin account created for {admin.email}")


if __name__ == "__main__":
    main()
