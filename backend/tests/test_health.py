import pytest
from app import create_app
from database.db import get_test_database_uri, assert_test_database_isolation

@pytest.fixture
def client():
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": get_test_database_uri()
    })
    assert_test_database_isolation(app)
    with app.test_client() as client:
        yield client

def test_health_check(client):
    """Test that the /api/health endpoint returns 200 and expected payload."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.get_json()
    assert data["status"] == "success"
    assert "FoodBridge" in data["message"]
