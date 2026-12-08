"""
Database Schema Reset Utility (Two User Types: Super Admin & Operator).
For development/testing only — do NOT run against production databases containing live trips.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text
from app.core.database import Base, engine, SessionLocal
from app.core.security import get_password_hash
from app.models.user import User
from app.models.classification import TripCategory, TripType, PlanningMode


def reset_dev_database():
    with engine.connect() as conn:
        for table in ["user_roles", "roles"]:
            conn.execute(text(f"DROP TABLE IF EXISTS {table}"))
        conn.commit()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        db.add(User(
            email="admin@vexplore.com",
            full_name="V-Explore Super Admin",
            user_type="super_admin",
            hashed_password=get_password_hash("AdminPassword@123"),
            is_active=True,
        ))
        db.add(User(
            email="operator@vexplore.com",
            full_name="V-Explore Lead Operator",
            user_type="operator",
            hashed_password=get_password_hash("OperatorPassword@123"),
            is_active=True,
        ))
        for name in ["Domestic", "International"]:
            db.add(TripCategory(name=name, is_active=True))
        for name in ["Institute Trip", "Commercial Trip", "FIT Trip"]:
            db.add(TripType(name=name, is_active=True))
        for name in ["Self-Planned", "Tour Planner"]:
            db.add(PlanningMode(name=name, is_active=True))
        db.commit()
        print("Development database reset cleanly with Super Admin & Operator types.")
    finally:
        db.close()


if __name__ == "__main__":
    reset_dev_database()
