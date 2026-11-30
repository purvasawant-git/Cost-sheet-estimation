import pytest
import uuid
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_login_super_admin():
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "admin@vexplore.com", "password": "AdminPassword@123"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_rbac_3_tier_hierarchy_and_operator_constraints():
    """
    Verifies 3-tier RBAC rules:
    1. Super Admin has full authority.
    2. Senior Operator can view audit logs and create Operator accounts.
    3. Senior Operator CANNOT create Super Admin or Senior Operator.
    4. Operator CAN create trips.
    5. Operator CANNOT create users (403).
    6. Operator CANNOT view audit logs (403).
    """
    # 1. Super Admin logs in
    admin_login = client.post(
        "/api/v1/auth/login",
        json={"username": "admin@vexplore.com", "password": "AdminPassword@123"}
    )
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    uid = uuid.uuid4().hex[:6]
    senior_email = f"senior_{uid}@vexplore.com"
    operator_email = f"operator_{uid}@vexplore.com"
    password = "TempPassword@123"

    # 2. Super Admin creates Senior Operator
    res_senior = client.post(
        "/api/v1/users/",
        headers=admin_headers,
        json={
            "email": senior_email,
            "full_name": "Senior Operations Lead",
            "password": password,
            "roles": ["Senior Operator"]
        }
    )
    assert res_senior.status_code in [200, 201]
    senior_user = res_senior.json()

    # 3. Senior Operator logs in
    senior_login = client.post(
        "/api/v1/auth/login",
        json={"username": senior_email, "password": password}
    )
    assert senior_login.status_code == 200
    senior_token = senior_login.json()["access_token"]
    senior_headers = {"Authorization": f"Bearer {senior_token}"}

    # 4. Senior Operator CAN view audit logs (200)
    audit_res = client.get("/api/v1/audit/", headers=senior_headers)
    assert audit_res.status_code == 200

    # 5. Senior Operator CAN create Operator (201)
    res_op = client.post(
        "/api/v1/users/",
        headers=senior_headers,
        json={
            "email": operator_email,
            "full_name": "Standard Operator",
            "password": password,
            "roles": ["Operator"]
        }
    )
    assert res_op.status_code in [200, 201]
    op_user = res_op.json()

    # 6. Senior Operator CANNOT create Super Admin (403 Forbidden)
    res_forbidden_admin = client.post(
        "/api/v1/users/",
        headers=senior_headers,
        json={
            "email": f"unauth_admin_{uid}@vexplore.com",
            "full_name": "Unauthorized Admin",
            "password": password,
            "roles": ["Super Admin"]
        }
    )
    assert res_forbidden_admin.status_code == 403

    # 7. Senior Operator CANNOT create Senior Operator (403 Forbidden)
    res_forbidden_senior = client.post(
        "/api/v1/users/",
        headers=senior_headers,
        json={
            "email": f"unauth_senior_{uid}@vexplore.com",
            "full_name": "Unauthorized Senior",
            "password": password,
            "roles": ["Senior Operator"]
        }
    )
    assert res_forbidden_senior.status_code == 403

    # 8. Operator logs in
    op_login = client.post(
        "/api/v1/auth/login",
        json={"username": operator_email, "password": password}
    )
    assert op_login.status_code == 200
    op_token = op_login.json()["access_token"]
    op_headers = {"Authorization": f"Bearer {op_token}"}

    # 9. Operator CAN create trips (201)
    trip_res = client.post(
        "/api/v1/trips/",
        headers=op_headers,
        json={
            "trip_name": "Operator Golden Triangle Tour",
            "tour_type": "Domestic",
            "trip_type": "Institute Trip",
            "currency": "INR",
            "exchange_rate": 1.0
        }
    )
    assert trip_res.status_code in [200, 201]
    trip_id = trip_res.json()["id"]

    # 10. Operator CANNOT create users (403 Forbidden)
    op_cannot_create = client.post(
        "/api/v1/users/",
        headers=op_headers,
        json={
            "email": f"fake_op_{uid}@vexplore.com",
            "full_name": "Fake Operator",
            "password": password,
            "roles": ["Operator"]
        }
    )
    assert op_cannot_create.status_code == 403

    # 11. Operator CANNOT view audit logs (403 Forbidden)
    op_cannot_audit = client.get("/api/v1/audit/", headers=op_headers)
    assert op_cannot_audit.status_code == 403

    # 12. Clean up
    client.delete(f"/api/v1/trips/{trip_id}", headers=admin_headers)
    client.delete(f"/api/v1/users/{op_user['id']}", headers=admin_headers)
    client.delete(f"/api/v1/users/{senior_user['id']}", headers=admin_headers)
