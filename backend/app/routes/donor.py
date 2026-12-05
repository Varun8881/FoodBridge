import logging
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.donor_schemas import DonorProfileUpdateSchema

logger = logging.getLogger(__name__)

donor_bp = Blueprint("donor", __name__)
donor_update_schema = DonorProfileUpdateSchema()

UPDATABLE_FIELDS = {
    "full_name",
    "phone",
    "organization_name",
    "org_type",
    "contact_person",
    "organization_phone",
    "address",
    "city",
    "pincode",
    "fssai_license_no",
}


def _serialize_donor_profile(user, profile):
    """
    Helper to serialize donor profile and user details safely.
    Guarantees no sensitive security attributes (password_hash) are exposed.
    """
    return {
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "status": user.status,
        "organization_name": profile.organization_name,
        "org_type": profile.org_type,
        "contact_person": profile.contact_person,
        "organization_phone": profile.phone,
        "address": profile.address,
        "city": profile.city,
        "pincode": profile.pincode,
        "fssai_license_no": profile.fssai_license_no,
        "created_at": profile.created_at.isoformat() if profile.created_at else None,
        "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
    }


@donor_bp.route("/profile", methods=["GET"])
@role_required("donor")
@verified_required
def get_donor_profile():
    """
    GET /api/donor/profile
    Retrieves the authenticated and verified donor's account and organization profile.
    Checks live database state.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    profile = user.donor_profile
    if not profile:
        return jsonify({
            "status": "error",
            "message": "Donor profile not found."
        }), 404

    donor_data = _serialize_donor_profile(user, profile)

    return jsonify({
        "status": "success",
        "message": "Donor profile retrieved successfully.",
        "profile": donor_data,
        "data": donor_data,
        "user": user.to_dict()
    }), 200


@donor_bp.route("/profile", methods=["PUT"])
@role_required("donor")
@verified_required
def update_donor_profile():
    """
    PUT /api/donor/profile
    Updates the authenticated and verified donor's profile.
    Guarantees transaction atomicity, live DB verification, and sanitization
    against unauthorized modification of user ID, role, status, email, or password.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    profile = user.donor_profile
    if not profile:
        return jsonify({
            "status": "error",
            "message": "Donor profile not found."
        }), 404

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({
            "status": "error",
            "message": "Request body must be valid JSON."
        }), 400

    try:
        data = donor_update_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    # Ensure at least one updatable field is present in the request
    provided_updates = {k: v for k, v in data.items() if k in UPDATABLE_FIELDS}
    if not provided_updates:
        return jsonify({
            "status": "error",
            "message": "No valid profile fields provided for update."
        }), 400

    try:
        # Apply allowed updates to User
        if "full_name" in provided_updates:
            user.full_name = provided_updates["full_name"].strip()
        if "phone" in provided_updates:
            user.phone = provided_updates["phone"].strip()
            # If organization_phone is not explicitly specified, update profile phone as well
            if "organization_phone" not in provided_updates:
                profile.phone = provided_updates["phone"].strip()

        # Apply allowed updates to DonorProfile
        if "organization_name" in provided_updates:
            profile.organization_name = provided_updates["organization_name"].strip()
        if "org_type" in provided_updates:
            profile.org_type = provided_updates["org_type"].strip()
        if "contact_person" in provided_updates:
            profile.contact_person = provided_updates["contact_person"].strip()
        if "organization_phone" in provided_updates:
            profile.phone = provided_updates["organization_phone"].strip()
        if "address" in provided_updates:
            profile.address = provided_updates["address"].strip()
        if "city" in provided_updates:
            profile.city = provided_updates["city"].strip()
        if "pincode" in provided_updates:
            profile.pincode = provided_updates["pincode"].strip()
        if "fssai_license_no" in provided_updates:
            fssai = provided_updates["fssai_license_no"]
            profile.fssai_license_no = fssai.strip() if fssai else None

        db.session.commit()

        updated_data = _serialize_donor_profile(user, profile)

        return jsonify({
            "status": "success",
            "message": "Donor profile updated successfully.",
            "profile": updated_data,
            "data": updated_data,
            "user": user.to_dict()
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to update donor profile: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to update profile due to an internal server error. Please try again later."
        }), 500
