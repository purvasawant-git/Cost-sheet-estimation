"""
Database Cleanup & Reset Script - 3-Tier RBAC Architecture
Maintains:
1. Super Admin (Executive Approver & Head)
2. Senior Operator (Lead Operator - can manage Operators and view audit logs)
3. Operator (Standard Operator - can create trips; cannot create users or view audit logs)
"""
import os
import sqlite3
import bcrypt

def get_password_hash(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

db_paths = ["travel_cost_sheet.db", "backend/travel_cost_sheet.db"]

for path in db_paths:
    if not os.path.exists(path):
        print(f"Skipping {path} (not found)")
        continue

    print(f"🧹 Resetting RBAC roles and database: {path}...")
    conn = sqlite3.connect(path)
    cur = conn.cursor()

    # 1. Delete all trips and related records
    tables_to_clear = [
        "trip_travel_segments",
        "trip_accommodations",
        "trip_meals",
        "trip_activities",
        "trip_visas",
        "trip_insurances",
        "trip_overheads",
        "trip_cost_summaries",
        "trip_approvals",
        "trip_participants",
        "trip_basic_info",
        "trips",
        "audit_logs"
    ]
    for table in tables_to_clear:
        try:
            cur.execute(f"DELETE FROM {table}")
        except Exception as e:
            print(f"  Note: {table} - {e}")

    # 2. Seed clean 3-role RBAC hierarchy
    cur.execute("DELETE FROM user_roles")
    cur.execute("DELETE FROM roles")
    
    clean_roles = [
        (1, "Super Admin", "Full executive administrator privileges across the entire system"),
        (2, "Senior Operator", "Lead operator with operator management, audit visibility, and cost modeling"),
        (3, "Operator", "Standard operator: can create trips; cannot create users or view audit logs"),
    ]
    for r_id, r_name, r_desc in clean_roles:
        cur.execute("INSERT INTO roles (id, name, description) VALUES (?, ?, ?)", (r_id, r_name, r_desc))

    # 3. Create or reset Super Admin account
    cur.execute("DELETE FROM users")
    admin_hash = get_password_hash("AdminPassword@123")
    cur.execute(
        "INSERT INTO users (id, email, full_name, hashed_password, is_active, created_at, updated_at) VALUES (1, ?, ?, ?, 1, datetime('now'), datetime('now'))",
        ("admin@vexplore.com", "V-Explore Super Admin", admin_hash)
    )
    admin_user_id = 1
    cur.execute("INSERT INTO user_roles (user_id, role_id) VALUES (?, 1)", (admin_user_id,))

    # 4. Standard classifications
    categories = [(1, "Domestic", 1), (2, "International", 1)]
    for c_id, c_name, c_act in categories:
        cur.execute("INSERT OR REPLACE INTO trip_categories (id, name, is_active) VALUES (?, ?, ?)", (c_id, c_name, c_act))

    types = [(1, "Institute Trip", 1), (2, "Commercial Trip", 1), (3, "FIT Trip", 1)]
    for t_id, t_name, t_act in types:
        cur.execute("INSERT OR REPLACE INTO trip_types (id, name, is_active) VALUES (?, ?, ?)", (t_id, t_name, t_act))

    modes = [(1, "Self-Planned", 1), (2, "Tour Planner", 1)]
    for m_id, m_name, m_act in modes:
        cur.execute("INSERT OR REPLACE INTO planning_modes (id, name, is_active) VALUES (?, ?, ?)", (m_id, m_name, m_act))

    conn.commit()

    # Verify counts
    cur.execute("SELECT count(*) FROM trips")
    trips_count = cur.fetchone()[0]
    cur.execute("SELECT id, name FROM roles")
    roles_list = cur.fetchall()
    cur.execute("SELECT email, full_name FROM users")
    users = cur.fetchall()

    print(f"  ✅ {path} successfully reset:")
    print(f"     - Active Roles (Clean 3): {roles_list}")
    print(f"     - Total Trips: {trips_count}")
    print(f"     - Active Users: {users}")

    conn.close()

print("\n🎉 RBAC 3-Tier reset complete! (Super Admin, Senior Operator, Operator).")
