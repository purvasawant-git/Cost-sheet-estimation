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
from app.core.database import Base, engine
from app.api.v1 import auth, users, classifications, trips, trip_details, export, audit

# Initialize database tables
Base.metadata.create_all(bind=engine)

def auto_migrate_sqlite():
    from sqlalchemy import text
    try:
        with engine.connect() as conn:
            # Check trips table columns
            tables = [r[0] for r in conn.execute(text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()]
            if "trips" in tables:
                res = conn.execute(text("PRAGMA table_info(trips)")).fetchall()
                col_names = [r[1] for r in res]
                if "duration_nights" not in col_names:
                    conn.execute(text("ALTER TABLE trips ADD COLUMN duration_nights INTEGER DEFAULT 0"))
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
                ]:
                    if col not in a_col_names:
                        conn.execute(text(f"ALTER TABLE trip_accommodations ADD COLUMN {col} {ctype} DEFAULT {cdef}"))
                        conn.commit()
    except Exception as e:
        print(f"Migration check notice: {e}")

auto_migrate_sqlite()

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

    @app.get("/")
    def serve_frontend_root():
        index_file = os.path.join(static_dir, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
        return {"message": "V-Explore Travel Cost Sheet API is online"}

    @app.get("/{catchall:path}")
    def serve_frontend_catchall(catchall: str):
        if catchall.startswith("api/"):
            return {"error": "Not found"}
        file_path = os.path.join(static_dir, catchall)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        index_file = os.path.join(static_dir, "index.html")
        if os.path.exists(index_file):
            return FileResponse(index_file)
        return {"message": "V-Explore API Running"}
else:
    @app.get("/")
    def root():
        return {"status": "online", "system": settings.PROJECT_NAME}
