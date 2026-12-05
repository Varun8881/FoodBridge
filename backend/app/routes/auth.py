import logging
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models import User, DonorProfile, NgoProfile
from app.schemas import DonorRegisterSchema, NgoRegisterSchema, LoginSchema
from app.utils.auth import (
    hash_password,
    verify_password,
    generate_access_token_for_user,
    jwt_required,
    get_jwt_identity,
    role_required,
    verified_required,
    _get_current_authenticated_user,
)

logger = logging.getLogger(__name__)

auth_bp = Blueprint("auth", __name__)

donor_register_schema = DonorRegisterSchema()
ngo_register_schema = NgoRegisterSchema()
login_schema = LoginSchema()


@auth_bp.route("/register/donor", methods=["POST"])
def register_donor():
    """
    Public registration endpoint for Food Donors.
    Creates User and DonorProfile atomically within a transaction.
    """
    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({"status": "error", "message": "Request body must be valid JSON."}), 400

    try:
        data = donor_register_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    email = data["email"].strip().lower()

    # Prevent duplicate registration
    existing_user = db.session.scalar(db.select(User).where(User.email == email))
    if existing_user:
        return jsonify({
            "status": "error",
            "message": "An account with this email address already exists."
        }), 409

    try:
        new_user = User(
            email=email,
            full_name=data.get("full_name") or data.get("contact_person"),
            phone=data.get("phone"),
            password_hash=hash_password(data["password"]),
            role="donor",
            status="pending"
        )
        db.session.add(new_user)
        db.session.flush()  # Populates new_user.id for profile foreign key

        donor_profile = DonorProfile(
            user_id=new_user.id,
            organization_name=data["organization_name"].strip(),
            org_type=data["org_type"],
            contact_person=data["contact_person"].strip(),
            phone=data["phone"].strip(),
            address=data["address"].strip(),
            city=data["city"].strip(),
            pincode=data["pincode"].strip(),
            fssai_license_no=data.get("fssai_license_no")
        )
        db.session.add(donor_profile)
        db.session.commit()

        token = generate_access_token_for_user(new_user)

        return jsonify({
            "status": "success",
            "message": "Donor registered successfully. Your account is currently pending verification.",
            "access_token": token,
            "user": new_user.to_dict(),
            "profile": donor_profile.to_dict()
        }), 201

    except Exception as e:
        db.session.rollback()
        logger.error("Donor registration failed: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Registration failed due to an internal server error. Please try again later."
        }), 500


@auth_bp.route("/register/ngo", methods=["POST"])
def register_ngo():
    """
    Public registration endpoint for NGOs.
    Creates User and NgoProfile atomically within a transaction.
    """
    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({"status": "error", "message": "Request body must be valid JSON."}), 400

    try:
        data = ngo_register_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    email = data["email"].strip().lower()

    # Prevent duplicate registration
    existing_user = db.session.scalar(db.select(User).where(User.email == email))
    if existing_user:
        return jsonify({
            "status": "error",
            "message": "An account with this email address already exists."
        }), 409

    try:
        new_user = User(
            email=email,
            full_name=data.get("full_name") or data.get("contact_person"),
            phone=data.get("phone"),
            password_hash=hash_password(data["password"]),
            role="ngo",
            status="pending"
        )
        db.session.add(new_user)
        db.session.flush()

        ngo_profile = NgoProfile(
            user_id=new_user.id,
            ngo_name=data["ngo_name"].strip(),
            registration_number=data["registration_number"].strip(),
            contact_person=data["contact_person"].strip(),
            phone=data["phone"].strip(),
            operational_address=data["operational_address"].strip(),
            city=data["city"].strip(),
            pincode=data["pincode"].strip(),
            beneficiary_capacity=data.get("beneficiary_capacity", 0)
        )
        db.session.add(ngo_profile)
        db.session.commit()

        token = generate_access_token_for_user(new_user)

        return jsonify({
            "status": "success",
            "message": "NGO registered successfully. Your account is currently pending verification.",
            "access_token": token,
            "user": new_user.to_dict(),
            "profile": ngo_profile.to_dict()
        }), 201

    except Exception as e:
        db.session.rollback()
        logger.error("NGO registration failed: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Registration failed due to an internal server error. Please try again later."
        }), 500


@auth_bp.route("/login", methods=["POST"])
def login():
    """
    User authentication endpoint.
    Validates credentials and returns JWT access token with role and status claims.
    """
    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({"status": "error", "message": "Request body must be valid JSON."}), 400

    try:
        data = login_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    email = data["email"].strip().lower()
    password = data["password"]

    user = db.session.scalar(db.select(User).where(User.email == email))

    # Generic error message to prevent user enumeration
    if not user or not verify_password(password, user.password_hash):
        return jsonify({
            "status": "error",
            "message": "Invalid email or password."
        }), 401

    token = generate_access_token_for_user(user)

    # Attach profile data if applicable
    profile_data = None
    if user.role == "donor" and user.donor_profile:
        profile_data = user.donor_profile.to_dict()
    elif user.role == "ngo" and user.ngo_profile:
        profile_data = user.ngo_profile.to_dict()

    return jsonify({
        "status": "success",
        "message": "Login successful.",
        "access_token": token,
        "user": user.to_dict(),
        "profile": profile_data
    }), 200


@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def get_current_user_profile():
    """
    Returns the profile and account details of the currently authenticated user.
    Always retrieves the live record from the database.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    profile_data = None
    if user.role == "donor" and user.donor_profile:
        profile_data = user.donor_profile.to_dict()
    elif user.role == "ngo" and user.ngo_profile:
        profile_data = user.ngo_profile.to_dict()

    return jsonify({
        "status": "success",
        "user": user.to_dict(),
        "profile": profile_data
    }), 200


# ==============================================================================
# Protected Test Endpoints (Used for testing live authorization & role verification)
# ==============================================================================

@auth_bp.route("/test/verified-only", methods=["GET"])
@verified_required
def test_verified_only():
    """Restricted endpoint for testing @verified_required decorator with live DB check."""
    return jsonify({
        "status": "success",
        "message": "Access granted: Verified user account."
    }), 200


@auth_bp.route("/test/donor-only", methods=["GET"])
@role_required("donor")
@verified_required
def test_donor_only():
    """Restricted endpoint for testing donor role + verified status with live DB check."""
    return jsonify({
        "status": "success",
        "message": "Access granted: Verified donor account."
    }), 200


@auth_bp.route("/test/ngo-only", methods=["GET"])
@role_required("ngo")
@verified_required
def test_ngo_only():
    """Restricted endpoint for testing NGO role + verified status with live DB check."""
    return jsonify({
        "status": "success",
        "message": "Access granted: Verified NGO account."
    }), 200


@auth_bp.route("/test/admin-only", methods=["GET"])
@role_required("admin")
def test_admin_only():
    """Restricted endpoint for testing admin-only role access with live DB check."""
    return jsonify({
        "status": "success",
        "message": "Access granted: Administrator access."
    }), 200
