import uuid
from datetime import datetime, timedelta
from unittest.mock import patch
from fastapi.testclient import TestClient
from sqlalchemy import text
from app.main import app
from app.core.database import engine, SessionLocal
from app.models.user import User, PasswordResetCode

client = TestClient(app)


def test_rbac_tables_removed_and_super_admin_login_preserved():
    """
    Verify obsolete RBAC tables ('roles', 'user_roles') are removed and the
    preserved Super Admin credentials authenticate cleanly with user_type='super_admin'.
    """
    with engine.connect() as conn:
        tables = [r[0] for r in conn.execute(text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()]
        assert "roles" not in tables
        assert "user_roles" not in tables
        assert "trip_edit_access" in tables
        assert "password_reset_codes" in tables

    res = client.post(
        "/api/v1/auth/login",
        json={"username": "admin@vexplore.com", "password": "AdminPassword@123"}
    )
    assert res.status_code == 200
    tok = res.json()["access_token"]
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert me.status_code == 200
    assert me.json()["user_type"] == "super_admin"


def test_universal_trip_visibility_per_trip_edit_access_and_approval_emails():
    """
    Tests all new access control rules:
    - Existing Operators & Super Admin can create Operator accounts.
    - All Operators can view ALL trips, while only explicitly assigned operators + Super Admin can edit.
    - Email-based edit access validation & management restricted to Super Admin / current editors.
    - Only editors can Request Approval; only Super Admin can Approve or Request Changes (mandatory comments).
    - Approval notifications & deep links are sent cleanly via email_service.
    - Modifying an Approved trip invalidates prior approval back to Draft.
    """
    admin_tok = client.post(
        "/api/v1/auth/login",
        json={"username": "admin@vexplore.com", "password": "AdminPassword@123"}
    ).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    uid = uuid.uuid4().hex[:6]
    op_a_email = f"op_a_{uid}@reexplore.com"
    op_b_email = f"op_b_{uid}@reexplore.com"
    op_c_email = f"op_c_{uid}@reexplore.com"
    pwd = "OperatorTest@123"

    sent_emails = []

    def capture_email(recipient_email, subject, message_body, html_content=None):
        sent_emails.append({
            "to": recipient_email,
            "subject": subject,
            "text": message_body,
            "html": html_content or ""
        })
        return {"sent": True, "mode": "captured", "error": None}

    created_user_ids = []
    trip_id = None
    trip2_id = None

    try:
        with patch("app.services.email_service.send_notification_email", side_effect=capture_email):
            # 1. Super Admin creates Operator A
            r_a = client.post(
                "/api/v1/users/",
                headers=admin_headers,
                json={"email": op_a_email, "full_name": "Operator Alpha", "password": pwd}
            )
            assert r_a.status_code == 201, r_a.text
            op_a_id = r_a.json()["id"]
            created_user_ids.append(op_a_id)
            assert r_a.json()["user_type"] == "operator"

            tok_a = client.post("/api/v1/auth/login", json={"username": op_a_email, "password": pwd}).json()["access_token"]
            hdr_a = {"Authorization": f"Bearer {tok_a}"}

            # 2. Existing Operator A creates Operator B & Operator C (allowed!)
            r_b = client.post(
                "/api/v1/users/",
                headers=hdr_a,
                json={"email": op_b_email, "full_name": "Operator Beta", "password": pwd}
            )
            assert r_b.status_code == 201, r_b.text
            op_b_id = r_b.json()["id"]
            created_user_ids.append(op_b_id)

            r_c = client.post(
                "/api/v1/users/",
                headers=hdr_a,
                json={"email": op_c_email, "full_name": "Operator Gamma", "password": pwd}
            )
            assert r_c.status_code == 201, r_c.text
            op_c_id = r_c.json()["id"]
            created_user_ids.append(op_c_id)

            tok_b = client.post("/api/v1/auth/login", json={"username": op_b_email, "password": pwd}).json()["access_token"]
            hdr_b = {"Authorization": f"Bearer {tok_b}"}
            tok_c = client.post("/api/v1/auth/login", json={"username": op_c_email, "password": pwd}).json()["access_token"]
            hdr_c = {"Authorization": f"Bearer {tok_c}"}

            # Operators cannot deactivate/delete accounts or view global audit log
            assert client.put(f"/api/v1/users/{op_b_id}", headers=hdr_a, json={"is_active": False}).status_code == 403
            assert client.delete(f"/api/v1/users/{op_b_id}", headers=hdr_a).status_code == 403
            assert client.get("/api/v1/audit/", headers=hdr_a).status_code == 403

            # 3. Operator A creates Trip 101 -> auto edit access
            t_res = client.post(
                "/api/v1/trips/",
                headers=hdr_a,
                json={"trip_name": f"Corporate Tour {uid}", "category_id": 1, "type_id": 2}
            )
            assert t_res.status_code == 201, t_res.text
            trip_id = t_res.json()["id"]
            assert any(acc["user_id"] == op_a_id for acc in t_res.json()["edit_accesses"])

            # 4. Universal View: Operator B and Operator C can BOTH view Trip 101
            assert any(t["id"] == trip_id for t in client.get("/api/v1/trips/", headers=hdr_b).json())
            assert client.get(f"/api/v1/trips/{trip_id}", headers=hdr_b).status_code == 200
            assert client.get(f"/api/v1/trips/{trip_id}", headers=hdr_c).status_code == 200

            # But neither B nor C can edit, manage access, or submit approval yet
            assert client.put(f"/api/v1/trips/{trip_id}", headers=hdr_c, json={"client_name": "Hack"}).status_code == 403
            assert client.put(f"/api/v1/trips/{trip_id}/overheads", headers=hdr_c, json=[]).status_code == 403
            assert client.post(f"/api/v1/trips/{trip_id}/access", headers=hdr_c, json={"email": op_c_email}).status_code == 403
            assert client.post(f"/api/v1/trips/{trip_id}/approvals", headers=hdr_c, json={"action": "Pending Approval"}).status_code == 403

            # 5. Validate invalid/unregistered email in Grant Access
            assert client.post(f"/api/v1/trips/{trip_id}/access", headers=hdr_a, json={"email": "nonexistent@reexplore.com"}).status_code == 404
            assert client.post(f"/api/v1/trips/{trip_id}/access", headers=hdr_a, json={"email": "admin@vexplore.com"}).status_code == 400

            # Operator A grants edit access to Operator B
            acc_res = client.post(f"/api/v1/trips/{trip_id}/access", headers=hdr_a, json={"email": op_b_email})
            assert acc_res.status_code == 200
            assert len(acc_res.json()) == 2

            # Now Operator B CAN edit Trip 101, while C remains view-only
            assert client.put(f"/api/v1/trips/{trip_id}", headers=hdr_b, json={"client_name": "Updated by B"}).status_code == 200
            assert client.put(f"/api/v1/trips/{trip_id}", headers=hdr_c, json={"client_name": "Blocked C"}).status_code == 403

            # 6. Operator B requests approval -> Super Admin receives email with deep link
            sent_emails.clear()
            sub_res = client.post(f"/api/v1/trips/{trip_id}/approvals", headers=hdr_b, json={"action": "Pending Approval"})
            assert sub_res.status_code == 200, sub_res.text
            assert any(e["to"] == "admin@vexplore.com" and f"?trip_id={trip_id}&view=approval" in e["text"] for e in sent_emails)

            # Operators cannot approve or request changes
            assert client.post(f"/api/v1/trips/{trip_id}/approvals", headers=hdr_a, json={"action": "Approved"}).status_code == 403
            assert client.post(f"/api/v1/trips/{trip_id}/approvals", headers=hdr_b, json={"action": "Changes Requested", "comment": "No"}).status_code == 403

            # Super Admin Request Changes requires mandatory comment
            assert client.post(f"/api/v1/trips/{trip_id}/approvals", headers=admin_headers, json={"action": "Changes Requested", "comment": "   "}).status_code == 400

            # Super Admin requests changes with comment -> Operator B (who submitted) receives email
            sent_emails.clear()
            chg_res = client.post(
                f"/api/v1/trips/{trip_id}/approvals",
                headers=admin_headers,
                json={"action": "Changes Requested", "comment": "Please adjust hotel margin to 12%."}
            )
            assert chg_res.status_code == 200
            assert any(e["to"] == op_b_email and "adjust hotel margin to 12%" in e["text"] and f"?trip_id={trip_id}" in e["text"] for e in sent_emails)

            # Operator B edits, resubmits, and Super Admin approves
            assert client.put(f"/api/v1/trips/{trip_id}/overheads", headers=hdr_b, json=[{"category": "Misc", "total_cost": 5000.0}]).status_code == 200
            assert client.post(f"/api/v1/trips/{trip_id}/approvals", headers=hdr_b, json={"action": "Pending Approval"}).status_code == 200

            sent_emails.clear()
            app_res = client.post(
                f"/api/v1/trips/{trip_id}/approvals",
                headers=admin_headers,
                json={"action": "Approved", "comment": "Approved for quote."}
            )
            assert app_res.status_code == 200
            assert any(e["to"] == op_b_email and "APPROVED" in e["text"] and f"?trip_id={trip_id}" in e["text"] for e in sent_emails)

            trip_after_app = client.get(f"/api/v1/trips/{trip_id}", headers=hdr_a).json()
            assert trip_after_app["status"] == "Approved"
            assert len(trip_after_app["approvals"]) >= 2

            # 7. Modifying Approved trip invalidates prior approval back to Draft
            mod_res = client.put(
                f"/api/v1/trips/{trip_id}/overheads",
                headers=hdr_b,
                json=[{"category": "Misc Revised", "total_cost": 6500.0}]
            )
            assert mod_res.status_code == 200
            assert mod_res.json()["status"] == "Draft"

            # 8. Super Admin creates a trip -> Operator B requests approval -> Super Admin approves/requests changes
            # Pending Approval email must show Operator B's email (requester), not creator;
            # Post-review emails must go to Operator B, never back to Super Admin.
            t2_res = client.post(
                "/api/v1/trips/",
                headers=admin_headers,
                json={"trip_name": f"Admin Created {uid}", "category_id": 1, "type_id": 1}
            )
            assert t2_res.status_code == 201, t2_res.text
            trip2_id = t2_res.json()["id"]
            assert client.post(f"/api/v1/trips/{trip2_id}/access", headers=admin_headers, json={"email": op_b_email}).status_code == 200

            sent_emails.clear()
            assert client.post(f"/api/v1/trips/{trip2_id}/approvals", headers=hdr_b, json={"action": "Pending Approval"}).status_code == 200
            assert any(
                e["to"] == "admin@vexplore.com" and op_b_email in e["text"] and "admin@vexplore.com" not in e["text"]
                for e in sent_emails
            )

            sent_emails.clear()
            assert client.post(
                f"/api/v1/trips/{trip2_id}/approvals",
                headers=admin_headers,
                json={"action": "Changes Requested", "comment": "Recheck hotel rate"}
            ).status_code == 200
            assert any(e["to"] == op_b_email for e in sent_emails)
            assert not any(e["to"] == "admin@vexplore.com" for e in sent_emails)

            # Direct Approve without re-submission must still email Operator B and NOT Super Admin
            sent_emails.clear()
            assert client.post(
                f"/api/v1/trips/{trip2_id}/approvals",
                headers=admin_headers,
                json={"action": "Approved"}
            ).status_code == 200
            assert any(e["to"] == op_b_email for e in sent_emails)
            assert not any(e["to"] == "admin@vexplore.com" for e in sent_emails)
    finally:
        if trip_id:
            client.delete(f"/api/v1/trips/{trip_id}", headers=admin_headers)
        if trip2_id:
            client.delete(f"/api/v1/trips/{trip2_id}", headers=admin_headers)
        for uid_del in created_user_ids:
            client.delete(f"/api/v1/users/{uid_del}", headers=admin_headers)


def test_password_recovery_single_use_expiry_and_no_enumeration():
    """
    Tests automated password recovery:
    - Unknown email returns generic 200 response (no user enumeration)
    - Single-use 6-digit verification code allows password reset
    - Reusing the same code fails
    - Expired code fails
    """
    admin_tok = client.post(
        "/api/v1/auth/login",
        json={"username": "admin@vexplore.com", "password": "AdminPassword@123"}
    ).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    uid = uuid.uuid4().hex[:6]
    temp_email = f"recover_{uid}@reexplore.com"
    old_pass = "InitialPass@123"
    new_pass = "UpdatedPass@456"
    temp_user_id = None
    captured_codes = []

    def capture_reset_mail(recipient_email, subject, message_body, html_content=None):
        import re
        m = re.search(r"verification code is:\s*(\d{6})", message_body)
        if m:
            captured_codes.append((recipient_email, m.group(1)))
        return {"sent": True, "mode": "captured", "error": None}

    try:
        u_res = client.post(
            "/api/v1/users/",
            headers=admin_headers,
            json={"email": temp_email, "full_name": "Recovery User", "password": old_pass}
        )
        assert u_res.status_code == 201
        temp_user_id = u_res.json()["id"]

        with patch("app.services.email_service.send_notification_email", side_effect=capture_reset_mail):
            # Non-existent email -> identical 200 response
            r_unknown = client.post("/api/v1/auth/forgot-password", json={"email": f"nobody_{uid}@reexplore.com"})
            r_known = client.post("/api/v1/auth/forgot-password", json={"email": temp_email})
            assert r_unknown.status_code == 200
            assert r_known.status_code == 200
            assert r_unknown.json()["message"] == r_known.json()["message"]

            assert len(captured_codes) == 1
            _, code = captured_codes[0]

            # Wrong code rejected
            assert client.post("/api/v1/auth/verify-reset-code", json={"email": temp_email, "code": "000000"}).status_code == 400
            # Valid code confirmed
            assert client.post("/api/v1/auth/verify-reset-code", json={"email": temp_email, "code": code}).status_code == 200

            # Reset password succeeds
            r_reset = client.post(
                "/api/v1/auth/reset-password",
                json={"email": temp_email, "code": code, "new_password": new_pass}
            )
            assert r_reset.status_code == 200

            # Single-use enforced: reusing same code fails
            assert client.post(
                "/api/v1/auth/reset-password",
                json={"email": temp_email, "code": code, "new_password": "AnotherPassword@1"}
            ).status_code == 400

            # Old password fails, new password succeeds
            assert client.post("/api/v1/auth/login", json={"username": temp_email, "password": old_pass}).status_code == 401
            assert client.post("/api/v1/auth/login", json={"username": temp_email, "password": new_pass}).status_code == 200

            # Test 10-minute expiration
            r_known2 = client.post("/api/v1/auth/forgot-password", json={"email": temp_email})
            assert r_known2.status_code == 200
            _, code2 = captured_codes[-1]

            db = SessionLocal()
            try:
                rec = db.query(PasswordResetCode).filter(PasswordResetCode.user_id == temp_user_id).order_by(PasswordResetCode.id.desc()).first()
                rec.expires_at = datetime.utcnow() - timedelta(minutes=1)
                db.commit()
            finally:
                db.close()

            assert client.post(
                "/api/v1/auth/reset-password",
                json={"email": temp_email, "code": code2, "new_password": "ExpiredTry@999"}
            ).status_code == 400
    finally:
        if temp_user_id:
            client.delete(f"/api/v1/users/{temp_user_id}", headers=admin_headers)


def test_super_admin_email_replacement_from_env():
    """
    Verifies sync_super_admin_from_env() completely replaces the active Super Admin
    email when SUPER_ADMIN_EMAIL is configured, preserving password & records.
    """
    from app.core.config import settings
    from app.main import sync_super_admin_from_env

    orig_sa_email = settings.SUPER_ADMIN_EMAIL
    orig_sa_pwd = settings.SUPER_ADMIN_INITIAL_PASSWORD
    custom_email = f"chief_{uuid.uuid4().hex[:6]}@reexplore.com"

    try:
        settings.SUPER_ADMIN_EMAIL = custom_email
        settings.SUPER_ADMIN_INITIAL_PASSWORD = ""
        sync_super_admin_from_env()

        # Old email must no longer authenticate; new email authenticates with preserved password
        assert client.post("/api/v1/auth/login", json={"username": "admin@vexplore.com", "password": "AdminPassword@123"}).status_code == 401
        r_new = client.post("/api/v1/auth/login", json={"username": custom_email, "password": "AdminPassword@123"})
        assert r_new.status_code == 200
        tok = r_new.json()["access_token"]
        me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok}"}).json()
        assert me["user_type"] == "super_admin"
    finally:
        settings.SUPER_ADMIN_EMAIL = "admin@vexplore.com"
        settings.SUPER_ADMIN_INITIAL_PASSWORD = ""
        sync_super_admin_from_env()
        settings.SUPER_ADMIN_EMAIL = orig_sa_email
        settings.SUPER_ADMIN_INITIAL_PASSWORD = orig_sa_pwd

