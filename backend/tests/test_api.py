import io
from fastapi.testclient import TestClient
from PIL import Image

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, get_required_user
from app.main import app


def test_health_endpoint():
    with TestClient(app) as client:
        resp = client.get("/api/health")
        root_h = client.get("/health")
        ready = client.get("/ready")
    assert resp.status_code == 200
    assert root_h.status_code == 200
    assert root_h.json()["status"] == "ok"
    assert ready.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert "models" in body
    assert "integrations" in body


def test_cors_allows_production_vercel_origin():
    with TestClient(app) as client:
        preflight = client.options(
            "/api/crop/predict",
            headers={
                "Origin": "https://agrisenseai-red.vercel.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type, Authorization",
            },
        )
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "https://agrisenseai-red.vercel.app"


def test_crop_predict_honest_503_when_missing_or_200_when_trained():
    payload = {
        "nitrogen": 90,
        "phosphorus": 42,
        "potassium": 43,
        "temperature": 24.5,
        "humidity": 78.0,
        "ph": 6.5,
        "rainfall": 210.0,
    }
    screenshot_payload = {
        "nitrogen": 0.2,
        "phosphorus": 0.2,
        "potassium": 45,
        "temperature": 34,
        "humidity": 34,
        "ph": 2.5,
        "rainfall": 300,
    }
    with TestClient(app) as client:
        resp = client.post("/api/crop/predict", json=payload)
        resp_dec = client.post("/api/crop/predict", json=screenshot_payload)

    assert resp.status_code in (200, 503)
    assert resp_dec.status_code in (200, 503)
    body = resp.json()
    if resp.status_code == 503:
        assert body["error"]["code"] == "CROP_MODEL_UNAVAILABLE"
        assert "crop_recommendation_model.joblib" in str(body["error"]["details"])
    else:
        assert body["model_available"] is True
        assert body["recommended_crop"]
        assert body["input_summary"]["nitrogen_kg_ha"] == 90
        dec_body = resp_dec.json()
        assert dec_body["model_available"] is True
        assert dec_body["recommended_crop"]
        assert dec_body["input_summary"]["nitrogen_kg_ha"] == 0.2


def test_crop_predict_validation_rejects_invalid_ph():
    payload = {
        "nitrogen": 90,
        "phosphorus": 42,
        "potassium": 43,
        "temperature": 21.5,
        "humidity": 82.0,
        "ph": 14.8,
        "rainfall": 202.9,
    }
    with TestClient(app) as client:
        resp = client.post("/api/crop/predict", json=payload)
    assert resp.status_code == 422


def test_disease_predict_rejects_non_image_file():
    with TestClient(app) as client:
        resp = client.post(
            "/api/disease/predict",
            files={"file": ("notes.txt", b"not an image", "text/plain")},
        )
    assert resp.status_code == 415


def test_disease_predict_valid_png_flags_non_leaf_and_handles_missing_model():
    img = Image.new("RGB", (128, 128), color=(240, 240, 240))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)

    with TestClient(app) as client:
        resp = client.post(
            "/api/disease/predict",
            files={"file": ("blank.png", buf.read(), "image/png")},
        )
    assert resp.status_code in (200, 503)
    body = resp.json()
    if resp.status_code == 503:
        assert body["error"]["code"] == "DISEASE_MODEL_UNAVAILABLE"
        assert body["error"]["details"]["leaf_check"]["passed"] is False
        assert "Screening assistance only" in body["error"]["details"]["disclaimer"]
    else:
        assert body["leaf_check"]["passed"] is False
        assert len(body["warnings"]) >= 1
        assert "Screening assistance only" in body["disclaimer"]


def test_soil_analyze_returns_reference_classification():
    payload = {
        "nitrogen": 220,
        "phosphorus": 15,
        "potassium": 310,
        "ph": 6.8,
        "crop_type": "Rice",
        "soil_type": "Alluvial",
        "organic_carbon": 0.42,
    }
    with TestClient(app) as client:
        resp = client.post("/api/soil/analyze", json=payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["ph_classification"] == "Neutral"
    assert body["organic_carbon_status"] == "Low"
    statuses = {item["nutrient"]: item["status"] for item in body["nutrient_evaluations"]}
    assert statuses["Nitrogen (N)"] == "Low"
    assert statuses["Phosphorus (P)"] == "Medium"
    assert statuses["Potassium (K)"] == "High"
    assert len(body["references"]) >= 2


def test_chat_unconfigured_is_honest():
    with TestClient(app) as client:
        resp = client.post(
            "/api/chat",
            json={"message": "How should I manage soil moisture for maize?", "language": "en"},
        )
    assert resp.status_code == 200
    body = resp.json()
    if not body["configured"]:
        assert "GEMINI_API_KEY" in body["reply"]


def test_history_requires_authentication():
    with TestClient(app) as client:
        resp = client.get("/api/history")
    assert resp.status_code == 401


def test_history_handles_missing_supabase_credentials_gracefully():
    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_url="", supabase_key="", supabase_anon_key=""
    )
    try:
        with TestClient(app) as client:
            resp = client.get(
                "/api/history",
                headers={"Authorization": "Bearer dummy-token"},
            )
        assert resp.status_code == 503
        assert resp.json()["error"]["code"] == "SUPABASE_NOT_CONFIGURED"
    finally:
        app.dependency_overrides.clear()


def test_history_does_not_fabricate_empty_data_on_supabase_error():
    app.dependency_overrides[get_required_user] = lambda: AuthenticatedUser(
        user_id="00000000-0000-0000-0000-000000000001",
        email="test@example.com",
        access_token="not-a-valid-jwt",
    )
    try:
        with TestClient(app) as client:
            resp = client.get("/api/history")
        assert resp.status_code == 502
        assert resp.json()["error"]["code"] == "SUPABASE_QUERY_FAILED"
    finally:
        app.dependency_overrides.clear()

