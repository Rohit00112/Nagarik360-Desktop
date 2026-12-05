#!/usr/bin/env python3
"""Build the standalone FastAPI sidecar binary for Tauri externalBin bundling."""

import os
import shutil
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
API_DIR = os.path.join(ROOT, "services", "api")
BINARIES_DIR = os.path.join(ROOT, "apps", "desktop", "src-tauri", "binaries")
BUILD_WORK_DIR = os.path.join(API_DIR, "build_sidecar")


def get_rust_target_triple() -> str:
    explicit = os.getenv("TAURI_ENV_TARGET_TRIPLE") or os.getenv("CARGO_BUILD_TARGET")
    if explicit:
        return explicit.strip()
    out = subprocess.check_output(["rustc", "-vV"], text=True)
    for line in out.splitlines():
        if line.startswith("host:"):
            return line.split(":", 1)[1].strip()
    raise RuntimeError("Could not determine rustc target triple.")


def main() -> None:
    triple = get_rust_target_triple()
    ext = ".exe" if sys.platform.startswith("win") else ""
    binary_name = f"nagarik360-api-{triple}{ext}"

    os.makedirs(BINARIES_DIR, exist_ok=True)
    os.makedirs(BUILD_WORK_DIR, exist_ok=True)

    hidden_imports = [
        "uvicorn.logging",
        "uvicorn.loops",
        "uvicorn.loops.auto",
        "uvicorn.protocols",
        "uvicorn.protocols.http",
        "uvicorn.protocols.http.auto",
        "uvicorn.protocols.websockets",
        "uvicorn.protocols.websockets.auto",
        "uvicorn.lifespan",
        "uvicorn.lifespan.on",
        "sqlalchemy.dialects.sqlite",
        "sqlalchemy.dialects.postgresql",
        "sqlalchemy.dialects.postgresql.psycopg2",
        "psycopg2",
        "argon2",
        "_cffi_backend",
        "jwt",
        "cryptography",
        "cryptography.fernet",
        "multipart",
    ]

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--name",
        f"nagarik360-api-{triple}",
        "--distpath",
        BINARIES_DIR,
        "--workpath",
        os.path.join(BUILD_WORK_DIR, "work"),
        "--specpath",
        BUILD_WORK_DIR,
        "--paths",
        API_DIR,
    ]
    for mod in hidden_imports:
        cmd.extend(["--hidden-import", mod])
    for excluded in ("numpy", "pytest", "psycopg", "psycopg_binary"):
        cmd.extend(["--exclude-module", excluded])
    cmd.append(os.path.join(API_DIR, "sidecar_main.py"))

    pyi_cache_dir = os.path.join(BUILD_WORK_DIR, "pyinstaller_cache")
    os.makedirs(pyi_cache_dir, exist_ok=True)
    env = os.environ.copy()
    env["PYINSTALLER_CONFIG_DIR"] = pyi_cache_dir

    print(f"Building sidecar binary: {binary_name}")
    subprocess.run(cmd, check=True, cwd=API_DIR, env=env)

    target_path = os.path.join(BINARIES_DIR, binary_name)
    if not os.path.isfile(target_path):
        raise FileNotFoundError(f"Expected sidecar binary not found at {target_path}")
    if not sys.platform.startswith("win"):
        os.chmod(target_path, 0o755)

    shutil.rmtree(BUILD_WORK_DIR, ignore_errors=True)
    size_mb = os.path.getsize(target_path) / (1024 * 1024)
    print(f"Sidecar ready: {target_path} ({size_mb:.1f} MiB)")


if __name__ == "__main__":
    main()
