import logging
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.ngo_schemas import NgoProfileUpdateSchema

logger = logging.getLogger(__name__)

ngo_bp = Blueprint("ngo", __name__)
ngo_update_schema = NgoProfileUpdateSchema()

UPDATABLE_NGO_FIELDS = {
    "full_name",
    "phone",
    "ngo_name",
    "registration_number",
    "contact_person",
    "organization_phone",
    "operational_address",
    "city",
    "pincode",
    "beneficiary_capacity",
}


def _serialize_ngo_profile(user, profile):
    """
    Helper to serialize NGO profile and user details safely.
    Guarantees no sensitive attributes (password_hash) are exposed.
    """
    return {
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "status": user.status,
        "ngo_name": profile.ngo_name,
        "registration_number": profile.registration_number,
        "contact_person": profile.contact_person,
        "organization_phone": profile.phone,
        "operational_address": profile.operational_address,
        "city": profile.city,
        "pincode": profile.pincode,
        "beneficiary_capacity": profile.beneficiary_capacity,
        "created_at": profile.created_at.isoformat() if profile.created_at else None,
        "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
    }


@ngo_bp.route("/profile", methods=["GET"])
@role_required("ngo")
@verified_required
def get_ngo_profile():
    """
    GET /api/ngo/profile
    Retrieves the authenticated and verified NGO's account and organization profile.
    Checks live database state.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    profile = user.ngo_profile
    if not profile:
        return jsonify({
            "status": "error",
            "message": "NGO profile not found."
        }), 404

    ngo_data = _serialize_ngo_profile(user, profile)

    return jsonify({
        "status": "success",
        "message": "NGO profile retrieved successfully.",
        "profile": ngo_data,
        "data": ngo_data,
        "user": user.to_dict()
    }), 200


@ngo_bp.route("/profile", methods=["PUT"])
@role_required("ngo")
@verified_required
def update_ngo_profile():
    """
    PUT /api/ngo/profile
    Updates the authenticated and verified NGO's profile.
    Guarantees transaction atomicity, live DB verification, and strict input validation
    with unknown=RAISE rejecting protected fields (role, status, email, password, id).
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    profile = user.ngo_profile
    if not profile:
        return jsonify({
            "status": "error",
            "message": "NGO profile not found."
        }), 404

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({
            "status": "error",
            "message": "Request body must be valid JSON."
        }), 400

    try:
        data = ngo_update_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    # Ensure at least one updatable field is present in the request
    provided_updates = {k: v for k, v in data.items() if k in UPDATABLE_NGO_FIELDS}
    if not provided_updates:
        return jsonify({
            "status": "error",
            "message": "No valid profile fields provided for update."
        }), 400

    try:
        # Apply updates to User record
        if "full_name" in provided_updates:
            user.full_name = provided_updates["full_name"].strip()
        if "phone" in provided_updates:
            user.phone = provided_updates["phone"].strip()
            # If organization_phone is not explicitly specified, update profile phone as well
            if "organization_phone" not in provided_updates:
                profile.phone = provided_updates["phone"].strip()

        # Apply updates to NgoProfile record
        if "ngo_name" in provided_updates:
            profile.ngo_name = provided_updates["ngo_name"].strip()
        if "registration_number" in provided_updates:
            profile.registration_number = provided_updates["registration_number"].strip()
        if "contact_person" in provided_updates:
            profile.contact_person = provided_updates["contact_person"].strip()
        if "organization_phone" in provided_updates:
            profile.phone = provided_updates["organization_phone"].strip()
        if "operational_address" in provided_updates:
            profile.operational_address = provided_updates["operational_address"].strip()
        if "city" in provided_updates:
            profile.city = provided_updates["city"].strip()
        if "pincode" in provided_updates:
            profile.pincode = provided_updates["pincode"].strip()
        if "beneficiary_capacity" in provided_updates:
            profile.beneficiary_capacity = provided_updates["beneficiary_capacity"]

        db.session.commit()

        updated_data = _serialize_ngo_profile(user, profile)

        return jsonify({
            "status": "success",
            "message": "NGO profile updated successfully.",
            "profile": updated_data,
            "data": updated_data,
            "user": user.to_dict()
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to update NGO profile: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to update profile due to an internal server error. Please try again later."
        }), 500
