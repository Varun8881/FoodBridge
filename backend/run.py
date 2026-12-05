import os
import sys
from dotenv import load_dotenv

# Ensure backend root is in Python sys.path
backend_dir = os.path.abspath(os.path.dirname(__file__))
sys.path.insert(0, backend_dir)

# Ensure backend/.env is loaded reliably regardless of current working directory
load_dotenv(os.path.join(backend_dir, ".env"))
load_dotenv()

from app import create_app

app = create_app()

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "1") == "1"
    app.run(host="0.0.0.0", port=port, debug=debug)

