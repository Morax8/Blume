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
import threading
import time

import modal

# ── Path di dalam container ──
APP_DIR = "/root/app"
MODEL_DIR = "/root/models"
MODEL_FILE = "best_skindex_v5_320.pt"
DATA_DIR = "/data"  # disk persisten: blume.db + uploads

app = modal.App("blume-backend")

# Volume = disk yang bertahan setelah container mati.
# Tanpa ini, SQLite & file upload hilang tiap container di-scale-down.
data_volume = modal.Volume.from_name("blume-data", create_if_missing=True)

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
    # PENTING untuk SQLite: hanya boleh ada SATU penulis.
    # Kalau >1 container, tiap container menulis ke Volume yang sama dan
    # SQLite bisa korup (file locking di network FS tidak bisa diandalkan
    # untuk multi-writer). Satu container cukup untuk beban demo/kuliah.
    max_containers=1,
    # Jangan terlalu pendek: tiap jeda >window, request berikutnya kena
    # cold start ~10 detik. 5 menit masih sangat murah karena CPU idle.
    scaledown_window=300,
    timeout=600,
    volumes={DATA_DIR: data_volume},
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

    # DB & upload pindah ke Volume supaya tidak hilang saat container mati.
    # 4 slash = path absolut (sqlite:////data/blume.db -> /data/blume.db).
    os.environ["DATABASE_URL"] = f"sqlite:///{DATA_DIR}/blume.db"
    os.environ["UPLOAD_DIR"] = f"{DATA_DIR}/uploads"

    # Volume bersifat copy-on-write: perubahan baru benar-benar tersimpan
    # setelah commit(). Tanpa loop ini, data bisa hilang saat container mati.
    def _commit_berkala() -> None:
        while True:
            time.sleep(10)
            try:
                data_volume.commit()
            except Exception as exc:  # noqa: BLE001
                print(f"[blume] commit volume gagal: {exc}", flush=True)

    threading.Thread(target=_commit_berkala, daemon=True, name="volume-commit").start()

    from app.main import app as asgi_app  # noqa: PLC0415

    print(
        f"[blume] ASGI siap | MODEL_PATH={model_path} | "
        f"DATABASE_URL={os.environ['DATABASE_URL']}",
        flush=True,
    )
    return asgi_app
