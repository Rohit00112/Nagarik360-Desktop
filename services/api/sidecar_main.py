import multiprocessing
import os
import sys

# Ensure services/api is on sys.path when frozen by PyInstaller
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

import uvicorn
from app.main import app  # noqa: E402


def main() -> None:
    multiprocessing.freeze_support()
    host = os.getenv("NAGARIK360_API_HOST", "127.0.0.1")
    port = int(os.getenv("NAGARIK360_API_PORT", "8000"))
    os.environ.setdefault("ENVIRONMENT", "production")
    uvicorn.run(
        app,
        host=host,
        port=port,
        log_level="warning",
        access_log=False,
    )


if __name__ == "__main__":
    main()
