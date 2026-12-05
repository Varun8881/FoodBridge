"""
Global pytest configuration and test database isolation fixtures for FoodBridge.
Applies automatically across all test modules in backend/tests/.
"""
import pytest
from flask import has_app_context, current_app
from app import create_app
from database.db import db, get_test_database_uri, assert_test_database_isolation
from app.models import (
    User,
    DonorProfile,
    NgoProfile,
    FoodListing,
    DonationRequest,
    PickupRecord,
    Notification,
    AuditLog,
)


def _do_purge():
    """
    Executes database cleanup in strict child-first reverse-dependency order.
    Shields baseline users (IDs 1 & 2) and their baseline profiles.
    Re-raises any exception after rollback so failures are never hidden.
    """
    try:
        db.session.rollback()

        # Step 1: Select only dynamically created test user IDs (strictly prefix 'pytest_%' and NOT baseline IDs 1 or 2)
        test_user_ids = db.session.scalars(
            db.select(User.id).where(
                User.email.like("pytest_%"),
                User.id.notin_([1, 2])
            )
        ).all()

        if not test_user_ids:
            return

        # Step 2: Identify food listings created by test donors
        listing_ids = db.session.scalars(
            db.select(FoodListing.id).where(FoodListing.donor_id.in_(test_user_ids))
        ).all()

        # Step 3: Identify donation requests tied to test NGOs or test listings
        req_filters = [DonationRequest.ngo_id.in_(test_user_ids)]
        if listing_ids:
            req_filters.append(DonationRequest.food_listing_id.in_(listing_ids))
        request_ids = db.session.scalars(
            db.select(DonationRequest.id).where(db.or_(*req_filters))
        ).all()

        # Step 4: Delete dependent pickup records first
        pickup_filters = [PickupRecord.confirmed_by.in_(test_user_ids)]
        if request_ids:
            pickup_filters.append(PickupRecord.request_id.in_(request_ids))
        db.session.execute(
            db.delete(PickupRecord).where(db.or_(*pickup_filters))
        )

        # Step 5: Delete donation requests
        if request_ids:
            db.session.execute(
                db.delete(DonationRequest).where(DonationRequest.id.in_(request_ids))
            )

        # Step 6: Delete food listings
        if listing_ids:
            db.session.execute(
                db.delete(FoodListing).where(FoodListing.id.in_(listing_ids))
            )

        # Step 7: Delete profiles, notifications, and audit logs (explicitly shielding baseline IDs 1 & 2)
        db.session.execute(
            db.delete(DonorProfile).where(
                DonorProfile.user_id.in_(test_user_ids),
                DonorProfile.user_id.notin_([1, 2])
            )
        )
        db.session.execute(
            db.delete(NgoProfile).where(
                NgoProfile.user_id.in_(test_user_ids),
                NgoProfile.user_id.notin_([1, 2])
            )
        )
        db.session.execute(
            db.delete(Notification).where(
                Notification.user_id.in_(test_user_ids),
                Notification.user_id.notin_([1, 2])
            )
        )
        db.session.execute(
            db.delete(AuditLog).where(
                AuditLog.user_id.in_(test_user_ids),
                AuditLog.user_id.notin_([1, 2])
            )
        )

        # Step 8: Delete test users (explicitly shielding baseline IDs 1 & 2)
        db.session.execute(
            db.delete(User).where(
                User.id.in_(test_user_ids),
                User.id.notin_([1, 2])
            )
        )

        db.session.commit()
    except Exception as exc:
        db.session.rollback()
        raise RuntimeError(f"Test database cleanup failed: {exc}") from exc


def purge_test_records():
    """Context-aware wrapper ensuring database operations execute inside an app context."""
    if has_app_context():
        assert_test_database_isolation(current_app)
        _do_purge()
    else:
        app = create_app({
            "TESTING": True,
            "SQLALCHEMY_DATABASE_URI": get_test_database_uri()
        })
        assert_test_database_isolation(app)
        with app.app_context():
            _do_purge()


@pytest.fixture(autouse=True)
def clean_test_database():
    """
    Centralized autouse fixture available to every test module in backend/tests/.
    Executes before and after every single test.
    Never silently suppresses exceptions: failure immediately aborts with test failure.
    """
    purge_test_records()
    yield
    purge_test_records()
