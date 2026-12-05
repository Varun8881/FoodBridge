from flask import Blueprint, jsonify

health_bp = Blueprint("health", __name__)

@health_bp.route("/health", methods=["GET"])
def health_check():
    """
    Health check endpoint to verify backend status.
    Returns 200 OK with JSON status payload.
    """
    return jsonify({
        "status": "success",
        "message": "FoodBridge Backend API is running successfully",
        "service": "FoodBridge Backend",
        "version": "1.0.0"
    }), 200
