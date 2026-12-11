"""Deploy Aysh Care to a Hugging Face Space (Docker SDK).

    python scripts/deploy-hf.py configure   # once: create the Space and store its secrets and variables
    python scripts/deploy-hf.py upload      # every deploy: upload the tracked files; the Space rebuilds itself

Needs `pip install huggingface_hub`. Reads HF_TOKEN (a write token) and HF_SPACE (owner/name) from the environment
or from .env. `configure` also reads NEON_DATABASE_URL, NEON_DIRECT_URL and CLOUDINARY_URL from .env, and creates
new production secrets (PROD_JWT_SECRET, PROD_FILE_ENCRYPTION_KEY) in .env the first time, so the team keeps a copy
of the file-encryption key. No secret value is ever printed.
"""

import base64
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from huggingface_hub import HfApi

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"

# Front matter Hugging Face reads from the Space's README.md; only the uploaded copy gets it.
SPACE_HEADER = """---
title: Aysh Care
emoji: 💊
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
short_description: Online pharmacy (Next.js, Express, PostgreSQL)
---

"""


def read_env_file() -> dict[str, str]:
    values: dict[str, str] = {}
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def setting(env: dict[str, str], name: str) -> str:
    value = os.environ.get(name) or env.get(name, "")
    if not value:
        sys.exit(f"{name} is not set (environment or .env).")
    return value


def ensure_prod_secrets(env: dict[str, str]) -> None:
    """Create production-only secrets once and keep them in .env (git-ignored)."""
    new = {}
    if not env.get("PROD_JWT_SECRET"):
        new["PROD_JWT_SECRET"] = secrets.token_urlsafe(48)
    if not env.get("PROD_FILE_ENCRYPTION_KEY"):
        new["PROD_FILE_ENCRYPTION_KEY"] = base64.b64encode(secrets.token_bytes(32)).decode()
    if new:
        with ENV_FILE.open("a", encoding="utf-8") as f:
            f.write("\n# Production secrets for the Hugging Face Space (created by scripts/deploy-hf.py).\n")
            for key, value in new.items():
                f.write(f"{key}={value}\n")
        env.update(new)
        print("Created new production secrets in .env:", ", ".join(new))


def configure(api: HfApi, space: str, env: dict[str, str]) -> None:
    api.create_repo(space, repo_type="space", space_sdk="docker", exist_ok=True)
    ensure_prod_secrets(env)
    space_secrets = {
        "DATABASE_URL": setting(env, "NEON_DATABASE_URL"),
        "DIRECT_URL": setting(env, "NEON_DIRECT_URL"),
        "CLOUDINARY_URL": setting(env, "CLOUDINARY_URL"),
        "JWT_SECRET": env["PROD_JWT_SECRET"],
        "FILE_ENCRYPTION_KEY": env["PROD_FILE_ENCRYPTION_KEY"],
    }
    for key, value in space_secrets.items():
        api.add_space_secret(space, key, value)
    # Not secret. BASE_URL and CORS_ORIGINS come from SPACE_HOST, which the Space sets itself.
    for key, value in {"STORAGE_DRIVER": "cloudinary", "NOTIFIER": "outbox"}.items():
        api.add_space_variable(space, key, value)
    print(f"Space {space} configured: secrets {', '.join(space_secrets)}; variables STORAGE_DRIVER, NOTIFIER.")


def upload(api: HfApi, space: str) -> None:
    files = subprocess.run(["git", "ls-files"], cwd=ROOT, check=True, capture_output=True, text=True).stdout.split("\n")
    files = [f for f in files if f and not f.startswith(".github/")]
    with tempfile.TemporaryDirectory() as tmp:
        for name in files:
            src, dst = ROOT / name, Path(tmp) / name
            if src.is_file():
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dst)
        readme = Path(tmp) / "README.md"
        readme.write_text(SPACE_HEADER + readme.read_text(encoding="utf-8"), encoding="utf-8")
        commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        api.upload_folder(
            repo_id=space,
            repo_type="space",
            folder_path=tmp,
            delete_patterns="*",  # files removed from Git disappear from the Space too
            commit_message=f"Deploy {commit}",
        )
    print(f"Uploaded {len(files)} files to {space} (commit {commit}); the Space is rebuilding.")


def main() -> None:
    if len(sys.argv) != 2 or sys.argv[1] not in ("configure", "upload"):
        sys.exit(__doc__)
    env = read_env_file()
    api = HfApi(token=setting(env, "HF_TOKEN"))
    space = setting(env, "HF_SPACE")
    configure(api, space, env) if sys.argv[1] == "configure" else upload(api, space)


if __name__ == "__main__":
    main()
