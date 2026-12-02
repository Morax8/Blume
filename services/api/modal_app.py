"""Deploy backend Blume ke Modal.com.

Isi: FastAPI + Socket.io (app/main.py `app`) + model PyTorch 440 MB.

Kenapa ada file ini terpisah dari `app/`:
- Model `.pt` di-gitignore dan tinggal di luar folder app, jadi di-mount
  terpisah ke /root/models (bukan lewat add_local_dir(".")).
- Path relatif di config.py (`./uploads`, `sqlite:///./blume.db`) harus
  dihitung dari /root/app, makanya ada `os.chdir` sebelum import app.
- Env var dari Secret di-set Modal SEBELUM fungsi jalan, jadi override
  MODEL_PATH harus dilakukan sebelum `from app.main import app`.

Deploy:
    modal secret create blume-secrets --from-dotenv .env --force
    modal deploy modal_app.py
"""

from __future__ import annotations

import os
import sys

import modal

# ── Path di dalam container ──
APP_DIR = "/root/app"
MODEL_DIR = "/root/models"
MODEL_FILE = "best_skindex_v5_320.pt"

app = modal.App("blume-backend")

# ── Image: CPU-only torch, sisanya dari requirements.txt ──
image = (
    modal.Image.debian_slim(python_version="3.11")
    # Jaga-jaga kalau ada dependency transitif yang butuh libGL/glib (mis. cv2).
    .apt_install("libgl1", "libglib2.0-0")
    # Torch CPU: hindari wheel CUDA multi-gigabyte.
    .pip_install(
        "torch",
        "torchvision",
        index_url="https://download.pytorch.org/whl/cpu",
    )
    .pip_install_from_requirements("requirements.txt")
    # Kode app. models/ di-ignore karena di-mount terpisah di bawah.
    .add_local_dir(
        ".",
        remote_path=APP_DIR,
        ignore=[
            ".venv",
            "venv",
            "__pycache__",
            ".git",
            ".env",
            "blume.db",
            "uploads",
            "models",
        ],
    )
    # Bobot model 440 MB (tidak ikut git, jadi harus di-mount eksplisit).
    .add_local_dir("./models", remote_path=MODEL_DIR)
)


@app.function(
    image=image,
    secrets=[modal.Secret.from_name("blume-secrets")],
    cpu=2.0,
    memory=6144,
    scaledown_window=15,
    timeout=600,
)
@modal.asgi_app()
def api():
    """Kembalikan objek ASGI gabungan (Socket.io + FastAPI)."""
    # Path relatif di config.py dihitung dari sini.
    os.chdir(APP_DIR)
    sys.path.insert(0, APP_DIR)

    # Timpa MODEL_PATH dari .env (../../ml/models/...) yang tidak ada di container.
    model_path = f"{MODEL_DIR}/{MODEL_FILE}"
    os.environ["MODEL_PATH"] = model_path

    if not os.path.exists(model_path):
        # Biar errornya jelas di log, bukan jatuh ke mode demo tanpa sebab.
        print(f"[blume] PERINGATAN: model tidak ditemukan di {model_path}", flush=True)

    # Upload & DB relatif terhadap /root/app (sudah chdir).
    os.environ.setdefault("UPLOAD_DIR", "./uploads")

    from app.main import app as asgi_app  # noqa: PLC0415

    print(
        f"[blume] ASGI siap | MODEL_PATH={model_path} | "
        f"DATABASE_URL={os.environ.get('DATABASE_URL', '(default)')}",
        flush=True,
    )
    return asgi_app
