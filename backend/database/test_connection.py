"""
MySQL Connection Test Script for FoodBridge
Safely verifies connectivity to the MySQL 8 server without exposing credentials.
"""
import os
import pymysql
from dotenv import load_dotenv

load_dotenv()

def check_mysql_connection():
    host = os.getenv("DB_HOST", "localhost")
    port = int(os.getenv("DB_PORT", "3306"))
    user = os.getenv("DB_USER", "root")
    password = os.getenv("DB_PASSWORD", "")
    db_name = os.getenv("DB_NAME", "foodbridge_db")

    print(f"Connecting to MySQL at {host}:{port} as user '{user}'...")
    try:
        conn = pymysql.connect(
            host=host,
            port=port,
            user=user,
            password=password,
            charset="utf8mb4",
            cursorclass=pymysql.cursors.DictCursor
        )
        with conn.cursor() as cursor:
            cursor.execute("SELECT VERSION() AS version")
            version_res = cursor.fetchone()
            
            cursor.execute("SHOW DATABASES LIKE %s", (db_name,))
            db_res = cursor.fetchone()

        conn.close()
        return {
            "success": True,
            "version": version_res["version"],
            "db_exists": bool(db_res),
            "db_name": db_name
        }
    except pymysql.err.OperationalError as e:
        error_code, error_msg = e.args if len(e.args) >= 2 else (None, str(e))
        return {
            "success": False,
            "error_code": error_code,
            "error_message": error_msg
        }
    except Exception as e:
        return {
            "success": False,
            "error_code": "GENERAL_ERROR",
            "error_message": str(e)
        }

if __name__ == "__main__":
    result = check_mysql_connection()
    print("RESULT:", result)
