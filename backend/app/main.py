import os
import sys

# Ensure the backend directory is in sys.path so 'app' imports work from any working directory
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.api.v1 import auth, users, classifications, trips, trip_details, export, audit

# Initialize database tables
Base.metadata.create_all(bind=engine)

def auto_migrate_sqlite():
    from sqlalchemy import text
    try:
        with engine.connect() as conn:
            tables = [r[0] for r in conn.execute(text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()]

            # Migrate users table away from RBAC user_roles/roles -> user_type ('super_admin' | 'operator')
            if "users" in tables:
                u_cols = [r[1] for r in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
                if "user_type" not in u_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN user_type VARCHAR(30) DEFAULT 'operator'"))
                    conn.commit()

                # Before dropping legacy RBAC tables, promote any existing Super Admin user
                if "user_roles" in tables and "roles" in tables:
                    conn.execute(text(
                        "UPDATE users SET user_type = 'super_admin' "
                        "WHERE id IN ("
                        "  SELECT ur.user_id FROM user_roles ur "
                        "  JOIN roles r ON ur.role_id = r.id "
                        "  WHERE r.name = 'Super Admin'"
                        ")"
                    ))
                    conn.commit()

                # Ensure default admin email retains super_admin if no super_admin exists
                sa_count = conn.execute(text("SELECT COUNT(*) FROM users WHERE user_type = 'super_admin'")).fetchone()[0]
                if sa_count == 0:
                    admin_email = (settings.SUPER_ADMIN_EMAIL or "admin@vexplore.com").strip().lower()
                    conn.execute(
                        text("UPDATE users SET user_type = 'super_admin' WHERE LOWER(email) = :em OR LOWER(email) = 'admin@vexplore.com'"),
                        {"em": admin_email}
                    )
                    conn.commit()

            # Completely remove obsolete RBAC tables
            if "user_roles" in tables:
                conn.execute(text("DROP TABLE IF EXISTS user_roles"))
                conn.commit()
            if "roles" in tables:
                conn.execute(text("DROP TABLE IF EXISTS roles"))
                conn.commit()

            # Normalize legacy trip statuses & backfill creator editing access
            if "trips" in tables:
                res = conn.execute(text("PRAGMA table_info(trips)")).fetchall()
                col_names = [r[1] for r in res]
                if "duration_nights" not in col_names:
                    conn.execute(text("ALTER TABLE trips ADD COLUMN duration_nights INTEGER DEFAULT 0"))
                    conn.commit()
                if "is_dmc" not in col_names:
                    conn.execute(text("ALTER TABLE trips ADD COLUMN is_dmc BOOLEAN DEFAULT 0"))
                    conn.commit()

                conn.execute(text("UPDATE trips SET status = 'Pending Approval' WHERE status = 'Pending Review'"))
                conn.execute(text("UPDATE trips SET status = 'Changes Requested' WHERE status = 'Revision Required'"))
                conn.commit()

                if "trip_edit_access" in tables:
                    conn.execute(text(
                        "INSERT OR IGNORE INTO trip_edit_access (trip_id, user_id, granted_by_id, created_at) "
                        "SELECT id, created_by_id, created_by_id, COALESCE(created_at, datetime('now')) "
                        "FROM trips WHERE created_by_id IS NOT NULL "
                        "AND created_by_id IN (SELECT id FROM users)"
                    ))
                    conn.commit()

            if "trip_approvals" in tables:
                ta_cols = [r[1] for r in conn.execute(text("PRAGMA table_info(trip_approvals)")).fetchall()]
                for col, ctype, cdef in [
                    ("submitted_by_id", "INTEGER", "NULL"),
                    ("submitted_at", "DATETIME", "NULL"),
                    ("reviewed_by_id", "INTEGER", "NULL"),
                    ("reviewed_at", "DATETIME", "NULL"),
                ]:
                    if col not in ta_cols:
                        conn.execute(text(f"ALTER TABLE trip_approvals ADD COLUMN {col} {ctype} DEFAULT {cdef}"))
                        conn.commit()

                conn.execute(text("UPDATE trip_approvals SET action = 'Pending Approval' WHERE action = 'Pending Review'"))
                conn.execute(text("UPDATE trip_approvals SET action = 'Changes Requested' WHERE action = 'Revision Required'"))
                conn.execute(text(
                    "UPDATE trip_approvals SET submitted_by_id = approver_id, submitted_at = created_at "
                    "WHERE action = 'Pending Approval' AND submitted_by_id IS NULL"
                ))
                conn.execute(text(
                    "UPDATE trip_approvals SET reviewed_by_id = approver_id, reviewed_at = created_at "
                    "WHERE action IN ('Approved', 'Changes Requested') AND reviewed_by_id IS NULL"
                ))
                conn.commit()

            if "trip_participants" in tables:
                res_p = conn.execute(text("PRAGMA table_info(trip_participants)")).fetchall()
                p_col_names = [r[1] for r in res_p]
                for col, ctype, cdef in [
                    ("student_room_type", "VARCHAR(50)", "'Triple'"),
                    ("girls_room_type", "VARCHAR(50)", "'Triple'"),
                    ("boys_room_type", "VARCHAR(50)", "'Triple'"),
                    ("faculty_room_type", "VARCHAR(50)", "'Double'"),
                    ("female_faculty_room_type", "VARCHAR(50)", "'Double'"),
                    ("male_faculty_room_type", "VARCHAR(50)", "'Double'"),
                    ("staff_room_type", "VARCHAR(50)", "'Single'"),
                    ("female_staff_room_type", "VARCHAR(50)", "'Single'"),
                    ("male_staff_room_type", "VARCHAR(50)", "'Single'"),
                    ("female_staff_count", "INTEGER", "0"),
                    ("male_staff_count", "INTEGER", "0"),
                    ("allocation_details", "TEXT", "NULL"),
                    ("foc_count", "INTEGER", "0"),
                    ("foc_room_type", "VARCHAR(50)", "'Single'"),
                ]:
                    if col not in p_col_names:
                        conn.execute(text(f"ALTER TABLE trip_participants ADD COLUMN {col} {ctype} DEFAULT {cdef}"))
                        conn.commit()

            if "trip_travel_segments" in tables:
                res_t = conn.execute(text("PRAGMA table_info(trip_travel_segments)")).fetchall()
                t_col_names = [r[1] for r in res_t]
                for col, ctype, cdef in [
                    ("fare_details", "TEXT", "NULL"),
                ]:
                    if col not in t_col_names:
                        conn.execute(text(f"ALTER TABLE trip_travel_segments ADD COLUMN {col} {ctype} DEFAULT {cdef}"))
                        conn.commit()

            if "trip_accommodations" in tables:
                res_a = conn.execute(text("PRAGMA table_info(trip_accommodations)")).fetchall()
                a_col_names = [r[1] for r in res_a]
                for col, ctype, cdef in [
                    ("nights", "INTEGER", "1"),
                    ("single_room_cost", "NUMERIC(14, 2)", "0.0"),
                    ("double_room_cost", "NUMERIC(14, 2)", "0.0"),
                    ("triple_room_cost", "NUMERIC(14, 2)", "0.0"),
                    ("meal_included", "BOOLEAN", "0"),
                    ("category_details", "TEXT", "NULL"),
                ]:
                    if col not in a_col_names:
                        conn.execute(text(f"ALTER TABLE trip_accommodations ADD COLUMN {col} {ctype} DEFAULT {cdef}"))
                        conn.commit()
    except Exception as e:
        print(f"Migration check notice: {e}")

auto_migrate_sqlite()


def ensure_initial_seed():
    """Ensure essential classifications and initial Super Admin / Operator accounts exist on fresh deployments."""
    from app.models.classification import TripCategory, TripType, PlanningMode
    from app.models.user import User
    from app.core.security import get_password_hash

    db = SessionLocal()
    try:
        # 1. Trip Categories
        if db.query(TripCategory).count() == 0:
            for name in ["Domestic", "International"]:
                db.add(TripCategory(name=name, is_active=True))

        # 2. Trip Types
        if db.query(TripType).count() == 0:
            for name in ["Institute Trip", "Commercial Trip", "FIT Trip"]:
                db.add(TripType(name=name, is_active=True))

        # 3. Planning Modes
        if db.query(PlanningMode).count() == 0:
            for name in ["Self-Planned", "Tour Planner"]:
                db.add(PlanningMode(name=name, is_active=True))

        # 4. Default users ONLY when database has no users yet (preserves existing Super Admin credentials)
        if db.query(User).count() == 0:
            init_sa_email = (settings.SUPER_ADMIN_EMAIL or "admin@vexplore.com").strip().lower()
            init_sa_pwd = (settings.SUPER_ADMIN_INITIAL_PASSWORD or "AdminPassword@123").strip()
            admin_user = User(
                email=init_sa_email,
                full_name="V-Explore Super Admin",
                user_type="super_admin",
                hashed_password=get_password_hash(init_sa_pwd),
                is_active=True,
            )
            db.add(admin_user)

            operator_user = User(
                email="operator@vexplore.com",
                full_name="V-Explore Lead Operator",
                user_type="operator",
                hashed_password=get_password_hash("OperatorPassword@123"),
                is_active=True,
            )
            db.add(operator_user)

        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Initial seed check notice: {e}")
    finally:
        db.close()


def sync_super_admin_from_env():
    """
    If SUPER_ADMIN_EMAIL is configured in .env, completely replace the active Super Admin
    email in the database (for login, trip access, and approval notifications) while
    preserving the existing password hash and all trip/approval records.
    """
    target_email = (settings.SUPER_ADMIN_EMAIL or "").strip().lower()
    if not target_email:
        return

    from sqlalchemy import func
    from app.models.user import User

    db = SessionLocal()
    try:
        current_admins = db.query(User).filter(User.user_type == "super_admin").order_by(User.id.asc()).all()
        existing_target = db.query(User).filter(func.lower(User.email) == target_email).first()

        if existing_target:
            existing_target.user_type = "super_admin"
            existing_target.is_active = True
            for admin in current_admins:
                if admin.id != existing_target.id:
                    admin.user_type = "operator"
        elif current_admins:
            primary_admin = current_admins[0]
            if primary_admin.email.strip().lower() != target_email:
                primary_admin.email = target_email
                init_pwd = (settings.SUPER_ADMIN_INITIAL_PASSWORD or "").strip()
                if init_pwd:
                    from app.core.security import get_password_hash
                    primary_admin.hashed_password = get_password_hash(init_pwd)
            primary_admin.is_active = True
            for extra in current_admins[1:]:
                extra.user_type = "operator"

        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Super Admin sync notice: {e}")
    finally:
        db.close()


ensure_initial_seed()
sync_super_admin_from_env()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Enterprise Travel Cost Sheet Financial Modeling & ERP API for V-Explore",
    version="2.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/v1/users", tags=["User Management"])
app.include_router(classifications.router, prefix="/api/v1/classifications", tags=["Classifications"])
app.include_router(trips.router, prefix="/api/v1/trips", tags=["Trips Base"])
app.include_router(trip_details.router, prefix="/api/v1/trips", tags=["Trip Details"])
app.include_router(export.router, prefix="/api/v1/export", tags=["Excel Export"])
app.include_router(audit.router, prefix="/api/v1/audit", tags=["Audit Logs"])

# Serve compiled frontend static files if present
static_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "static")
if os.path.exists(static_dir):
    assets_dir = os.path.join(static_dir, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    _NO_CACHE_HEADERS = {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
    }

    @app.get("/")
    def serve_frontend_root():
        index_file = os.path.join(static_dir, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file, headers=_NO_CACHE_HEADERS)
        return {"message": "V-Explore Travel Cost Sheet API is online"}

    @app.get("/{catchall:path}")
    def serve_frontend_catchall(catchall: str):
        if catchall.startswith("api/"):
            return {"error": "Not found"}
        file_path = os.path.join(static_dir, catchall)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            headers = _NO_CACHE_HEADERS if catchall.endswith("index.html") else None
            return FileResponse(file_path, headers=headers)
        index_file = os.path.join(static_dir, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file, headers=_NO_CACHE_HEADERS)
        return {"message": "V-Explore API Running"}
else:
    @app.get("/")
    def root():
        return {"status": "online", "system": settings.PROJECT_NAME}
