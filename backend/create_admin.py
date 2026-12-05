r"""
FoodBridge - Admin Account Provisioning CLI Script
E:\FoodBridge\backend\create_admin.py

Secure, interactive command-line utility to provision authorized FoodBridge
administrator accounts directly into the MySQL database.

Usage:
    cd E:\FoodBridge\backend
    .\venv\Scripts\python.exe create_admin.py
"""

import os
import sys
import getpass
import re

# Ensure backend directory is in sys.path
backend_dir = os.path.abspath(os.path.dirname(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from dotenv import load_dotenv
load_dotenv(os.path.join(backend_dir, ".env"))
load_dotenv()

from app import create_app
from database.db import db
from app.models.user import User
from app.utils.auth import hash_password

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def provision_admin():
    app = create_app()

    with app.app_context():
        print("=" * 60)
        print("       FOODBRIDGE - SECURE ADMIN PROVISIONING UTILITY       ")
        print("=" * 60)

        # 1. Check existing admin accounts in the database
        existing_admins = db.session.scalars(
            db.select(User).where(User.role == "admin")
        ).all()

        if existing_admins:
            print(f"[NOTICE] The database already contains {len(existing_admins)} Admin account(s):")
            for admin in existing_admins:
                print(f"  - ID: {admin.id} | Email: {admin.email} | Name: {admin.full_name} | Status: {admin.status}")
            print()
            try:
                confirm = input("Do you want to create an additional Administrator account? (y/N): ").strip().lower()
            except (KeyboardInterrupt, EOFError):
                print("\n[CANCELLED] Operation aborted by user.")
                sys.exit(0)

            if confirm not in ("y", "yes"):
                print("[INFO] Provisioning cancelled. Existing admin accounts left untouched.")
                sys.exit(0)

        print("\nPlease enter the details for the new FoodBridge Administrator:\n")

        # 2. Collect Full Name
        while True:
            try:
                full_name = input("Admin Full Name: ").strip()
            except (KeyboardInterrupt, EOFError):
                print("\n[CANCELLED] Operation aborted by user.")
                sys.exit(0)
            if full_name:
                break
            print("[ERROR] Full name cannot be empty. Please enter a valid name.")

        # 3. Collect Email
        while True:
            try:
                email = input("Admin Email Address: ").strip().lower()
            except (KeyboardInterrupt, EOFError):
                print("\n[CANCELLED] Operation aborted by user.")
                sys.exit(0)
            if not email:
                print("[ERROR] Email cannot be empty.")
                continue
            if not EMAIL_REGEX.match(email):
                print("[ERROR] Invalid email format. Please enter a valid email address (e.g., admin@foodbridge.org).")
                continue

            # Check if email is already taken in the database
            existing_user = db.session.scalar(db.select(User).where(User.email == email))
            if existing_user:
                print(f"[ERROR] An account with email '{email}' already exists (Role: {existing_user.role}, Status: {existing_user.status}).")
                print("        Duplicate email addresses are not permitted. Please choose a different email.")
                continue
            break

        # 4. Collect Phone Number
        while True:
            try:
                phone = input("Admin Phone Number: ").strip()
            except (KeyboardInterrupt, EOFError):
                print("\n[CANCELLED] Operation aborted by user.")
                sys.exit(0)
            if not phone:
                print("[ERROR] Phone number cannot be empty.")
                continue
            clean_digits = re.sub(r"\D", "", phone)
            if len(clean_digits) < 7:
                print("[ERROR] Phone number must contain at least 7 digits.")
                continue
            break

        # 5. Collect Password (Hidden input via getpass)
        while True:
            try:
                password = getpass.getpass("Admin Password: ")
                if not password:
                    print("[ERROR] Password cannot be empty.")
                    continue
                if len(password) < 8:
                    print("[ERROR] Password must be at least 8 characters long for security.")
                    continue

                password_confirm = getpass.getpass("Confirm Admin Password: ")
                if password != password_confirm:
                    print("[ERROR] Passwords do not match. Please try again.\n")
                    continue
                break
            except (KeyboardInterrupt, EOFError):
                print("\n[CANCELLED] Operation aborted by user.")
                sys.exit(0)

        # 6. Create Admin User Record
        print("\n[PROVISIONING] Creating administrator account in MySQL database...")
        try:
            admin_user = User(
                email=email,
                full_name=full_name,
                phone=phone,
                password_hash=hash_password(password),
                role="admin",
                status="verified"
            )
            db.session.add(admin_user)
            db.session.commit()

            print("=" * 60)
            print("        ADMINISTRATOR ACCOUNT CREATED SUCCESSFULLY!        ")
            print("=" * 60)
            print(f"  User ID:    {admin_user.id}")
            print(f"  Full Name:  {admin_user.full_name}")
            print(f"  Email:      {admin_user.email}")
            print(f"  Phone:      {admin_user.phone}")
            print(f"  Role:       {admin_user.role}")
            print(f"  Status:     {admin_user.status}")
            print("=" * 60)
            print("\nYou can now sign in with this account at http://localhost:3000/login")
            print("Upon login, you will automatically be directed to the Admin Dashboard.")
            print("=" * 60)

        except Exception as e:
            db.session.rollback()
            print(f"[FATAL ERROR] Failed to create admin account: {str(e)}")
            sys.exit(1)


if __name__ == "__main__":
    provision_admin()
