from functools import wraps
from datetime import timedelta
from flask import jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import (
    jwt_required,
    get_jwt,
    get_jwt_identity,
    create_access_token,
)
from database.db import db

def hash_password(password: str) -> str:
    """Securely hash a plain-text password using Werkzeug's default pbkdf2 algorithm."""
    return generate_password_hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against a stored secure password hash."""
    if not hashed_password:
        return False
    return check_password_hash(hashed_password, plain_password)

def generate_access_token_for_user(user, expires_delta: timedelta = None) -> str:
    """
    Generate a JWT access token containing the user identity (user.id as string)
    and custom claims: role, status, and email.
    Note: Token claims are informational for client UI; server-side authorization
    always checks live database records.
    """
    additional_claims = {
        "role": user.role,
        "status": user.status,
        "email": user.email,
    }
    return create_access_token(
        identity=str(user.id),
        additional_claims=additional_claims,
        expires_delta=expires_delta
    )

def _get_current_authenticated_user():
    """
    Helper to extract user ID from validated JWT and query the live User record
    from the MySQL database. Ensures fresh status and role on every protected request.
    """
    user_id = get_jwt_identity()
    if not user_id:
        return None, (jsonify({"status": "error", "message": "Invalid token identity."}), 401)

    from app.models.user import User
    try:
        user = db.session.get(User, int(user_id))
    except (ValueError, TypeError):
        return None, (jsonify({"status": "error", "message": "Invalid user identity format."}), 401)

    if not user:
        return None, (jsonify({"status": "error", "message": "User account no longer exists."}), 401)

    # Refresh user to ensure latest database state if loaded in ongoing session
    try:
        db.session.refresh(user)
    except Exception:
        pass

    return user, None

def role_required(*allowed_roles):
    """
    Decorator restricting endpoint access to users possessing specific roles.
    Checks the user's current live role in MySQL rather than trusting token claims.
    """
    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user, error_response = _get_current_authenticated_user()
            if error_response:
                return error_response

            if user.role not in allowed_roles:
                return jsonify({
                    "status": "error",
                    "message": f"Access forbidden: role '{user.role}' is not authorized for this action."
                }), 403

            return fn(*args, **kwargs)
        return wrapper
    return decorator

def verified_required(fn):
    """
    Decorator requiring the authenticated user to hold 'verified' account status.
    Retrieves the user's current live status from MySQL to ensure that suspended,
    rejected, or pending accounts cannot access verified operations even if holding
    an unexpired JWT token.
    """
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user, error_response = _get_current_authenticated_user()
        if error_response:
            return error_response

        if user.status != "verified":
            status_messages = {
                "pending": "Account is pending verification by an administrator.",
                "rejected": "Account verification was rejected. Access forbidden.",
                "suspended": "Account has been suspended. Access forbidden.",
            }
            error_message = status_messages.get(
                user.status,
                f"Account status '{user.status}' is not authorized for verified operations."
            )
            return jsonify({
                "status": "error",
                "message": error_message,
                "account_status": user.status
            }), 403

        return fn(*args, **kwargs)
    return wrapper
