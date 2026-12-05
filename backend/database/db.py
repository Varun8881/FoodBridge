import os
from urllib.parse import quote_plus
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

def get_database_uri() -> str:
    """Build MySQL connection URI from environment variables with proper URL encoding."""
    user = os.getenv("DB_USER", "root")
    password = os.getenv("DB_PASSWORD", "")
    host = os.getenv("DB_HOST", "localhost")
    port = os.getenv("DB_PORT", "3306")
    db_name = os.getenv("DB_NAME", "foodbridge_db")

    auth_part = f"{user}:{quote_plus(password)}" if password else user
    return f"mysql+pymysql://{auth_part}@{host}:{port}/{db_name}?charset=utf8mb4"

def get_test_database_uri() -> str:
    """Build MySQL connection URI strictly for the dedicated test database."""
    user = os.getenv("DB_USER", "root")
    password = os.getenv("DB_PASSWORD", "")
    host = os.getenv("DB_HOST", "localhost")
    port = os.getenv("DB_PORT", "3306")
    test_db_name = os.getenv("TEST_DB_NAME", "foodbridge_test_db")

    auth_part = f"{user}:{quote_plus(password)}" if password else user
    return f"mysql+pymysql://{auth_part}@{host}:{port}/{test_db_name}?charset=utf8mb4"

def assert_test_database_isolation(app):
    """
    Safety guard: Prevents tests from executing against the primary application database.
    Raises RuntimeError if connected database is the primary database or not the test database.
    """
    with app.app_context():
        connected_db = db.engine.url.database
        prod_db = os.getenv("DB_NAME", "foodbridge_db")
        if connected_db == prod_db:
            raise RuntimeError(
                f"FATAL SAFETY VIOLATION: Test suite attempted to run against primary database '{prod_db}'. "
                "Tests must execute strictly against an isolated test database (e.g. 'foodbridge_test_db')."
            )
        if "test" not in connected_db.lower():
            raise RuntimeError(
                f"FATAL SAFETY VIOLATION: Connected database '{connected_db}' does not appear to be a test database."
            )
