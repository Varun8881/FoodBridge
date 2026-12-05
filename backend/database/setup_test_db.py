"""
Utility script to set up and synchronize the isolated test database: foodbridge_test_db.
Clones table schemas from foodbridge_db into foodbridge_test_db without touching foodbridge_db.
"""
import os
import pymysql
from dotenv import load_dotenv

load_dotenv()

def setup_test_database():
    host = os.getenv("DB_HOST", "localhost")
    port = int(os.getenv("DB_PORT", "3306"))
    user = os.getenv("DB_USER", "root")
    password = os.getenv("DB_PASSWORD", "")
    prod_db = os.getenv("DB_NAME", "foodbridge_db")
    test_db = "foodbridge_test_db"

    conn = pymysql.connect(
        host=host,
        port=port,
        user=user,
        password=password,
        charset="utf8mb4"
    )
    cursor = conn.cursor()

    # 1. Create test database if not exists
    cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{test_db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")

    # 2. List tables from production database
    cursor.execute(f"SHOW TABLES IN `{prod_db}`")
    tables = [row[0] for row in cursor.fetchall()]

    # 3. Clone table structures into test database
    cursor.execute(f"USE `{test_db}`")
    cursor.execute("SET FOREIGN_KEY_CHECKS = 0")
    for table in tables:
        cursor.execute(f"SHOW CREATE TABLE `{prod_db}`.`{table}`")
        create_sql = cursor.fetchone()[1]
        cursor.execute(f"DROP TABLE IF EXISTS `{table}`")
        cursor.execute(create_sql)
    cursor.execute("SET FOREIGN_KEY_CHECKS = 1")

    # 4. Copy baseline records (so test suite starts with exact same fixture state)
    for table in ["users", "donor_profiles", "ngo_profiles"]:
        cursor.execute(f"INSERT INTO `{test_db}`.`{table}` SELECT * FROM `{prod_db}`.`{table}`")

    conn.commit()
    conn.close()
    print("TEST_DATABASE_SETUP_COMPLETE")

if __name__ == "__main__":
    setup_test_database()
