import os
from datetime import timedelta
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from dotenv import load_dotenv

# Load environment variables from backend/.env reliably
basedir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(basedir, ".env"))
load_dotenv()

jwt = JWTManager()

def create_app(test_config=None) -> Flask:
    """
    Application factory for the FoodBridge Flask backend.
    """
    app = Flask(__name__, instance_relative_config=True)

    # Determine environment mode
    flask_env = (test_config or {}).get("FLASK_ENV") or os.getenv("FLASK_ENV", "development")

    # Secure JWT secret resolution without hardcoded fallback strings
    jwt_secret = None
    if test_config and "JWT_SECRET_KEY" in test_config:
        jwt_secret = test_config["JWT_SECRET_KEY"]
    else:
        jwt_secret = os.getenv("JWT_SECRET_KEY")

    if flask_env == "production":
        if not jwt_secret:
            raise RuntimeError(
                "CRITICAL CONFIGURATION ERROR: 'JWT_SECRET_KEY' must be explicitly configured in environment variables for production."
            )
    else:
        # Fall back to SECRET_KEY from .env if JWT_SECRET_KEY is omitted in development
        if not jwt_secret:
            jwt_secret = (test_config or {}).get("SECRET_KEY") or os.getenv("SECRET_KEY")
            if not jwt_secret:
                raise RuntimeError(
                    "CRITICAL CONFIGURATION ERROR: Neither 'JWT_SECRET_KEY' nor 'SECRET_KEY' is set in the environment."
                )

    # Base configuration
    app.config.from_mapping(
        SECRET_KEY=(test_config or {}).get("SECRET_KEY") or os.getenv("SECRET_KEY", "dev-secret-key"),
        JWT_SECRET_KEY=jwt_secret,
        JWT_ACCESS_TOKEN_EXPIRES=timedelta(hours=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES_HOURS", 24))),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
    )

    # MySQL database configuration
    from database.db import db, get_database_uri
    app.config["SQLALCHEMY_DATABASE_URI"] = get_database_uri()

    if test_config is not None:
        app.config.update(test_config)

    # Initialize extensions
    db.init_app(app)
    jwt.init_app(app)

    # Configure custom JWT error handlers
    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({
            "status": "error",
            "message": "The token has expired. Please log in again."
        }), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error_string):
        return jsonify({
            "status": "error",
            "message": "Signature verification failed or token is malformed."
        }), 401

    @jwt.unauthorized_loader
    def missing_token_callback(error_string):
        return jsonify({
            "status": "error",
            "message": "Authorization header missing or invalid format (Bearer token required)."
        }), 401

    # Register SQLAlchemy models with application context
    with app.app_context():
        from app import models as _models  # noqa: F401

    # Configure CORS
    client_origin = os.getenv("CLIENT_ORIGIN", "http://localhost:3000")
    dev_origins = [
        client_origin,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]
    dev_origins = list(dict.fromkeys(dev_origins))

    if flask_env == "production":
        cors_env = os.getenv("CORS_ORIGINS")
        prod_origins = [o.strip() for o in cors_env.split(",") if o.strip()] if cors_env else [client_origin]
        CORS(app, resources={r"/api/*": {"origins": prod_origins}})
    else:
        CORS(
            app,
            resources={
                r"/api/*": {
                    "origins": dev_origins,
                    "allow_headers": ["Content-Type", "Authorization", "Accept"],
                    "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                }
            },
        )

    # Register blueprints
    from app.routes.health import health_bp
    from app.routes.auth import auth_bp
    from app.routes.donor import donor_bp
    from app.routes.food_listings import food_listings_bp
    from app.routes.ngo import ngo_bp
    from app.routes.ngo_food_listings import ngo_food_listings_bp
    from app.routes.ngo_donation_requests import ngo_donation_requests_bp
    from app.routes.donor_donation_requests import donor_donation_requests_bp
    from app.routes.donor_pickups import donor_pickups_bp
    from app.routes.ngo_pickups import ngo_pickups_bp
    from app.routes.notifications import notifications_bp
    from app.routes.admin import admin_bp
    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(donor_bp, url_prefix="/api/donor")
    app.register_blueprint(food_listings_bp, url_prefix="/api/food-listings")
    app.register_blueprint(ngo_bp, url_prefix="/api/ngo")
    app.register_blueprint(ngo_food_listings_bp, url_prefix="/api/ngo/food-listings")
    app.register_blueprint(ngo_donation_requests_bp, url_prefix="/api/ngo/donation-requests")
    app.register_blueprint(donor_donation_requests_bp, url_prefix="/api/donor/donation-requests")
    app.register_blueprint(donor_pickups_bp, url_prefix="/api/donor/pickups")
    app.register_blueprint(ngo_pickups_bp, url_prefix="/api/ngo/pickups")
    app.register_blueprint(notifications_bp, url_prefix="/api/notifications")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")

    # Root route providing helpful navigation
    @app.route("/", methods=["GET"])
    def root_info():
        return jsonify({
            "status": "success",
            "service": "FoodBridge Backend API",
            "frontend_url": "http://localhost:3000",
            "health_check": "/api/health",
            "message": "FoodBridge Backend API is online. To access the web application, open http://localhost:3000 in your browser."
        }), 200

    return app
