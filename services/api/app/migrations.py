"""
Migrasi ringan untuk DB SQLite yang sudah ada.

`Base.metadata.create_all` hanya membuat tabel baru, tidak menambah kolom ke
tabel lama. Fungsi di sini menambahkan kolom yang belum ada (idempoten),
dipanggil saat startup setelah create_all.

@format
"""

from sqlalchemy import Engine, text

# (tabel, kolom, definisi SQL) — hanya kolom yang ditambahkan setelah rilis awal.
_COLUMNS: list[tuple[str, str, str]] = [
    ("users", "role", "VARCHAR(10) NOT NULL DEFAULT 'patient'"),
    ("doctors", "user_id", "VARCHAR(32) REFERENCES users(id)"),
    ("appointments", "detection_id", "VARCHAR(32) REFERENCES detections(id)"),
    ("doctors", "bio", "VARCHAR(300)"),
]


def ensure_columns(engine: Engine) -> None:
    """Tambahkan kolom yang belum ada di tabel lama; aman dipanggil berulang."""
    with engine.begin() as conn:
        for table, column, ddl in _COLUMNS:
            existing = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))}
            if existing and column not in existing:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}"))
        conn.execute(
            text("CREATE UNIQUE INDEX IF NOT EXISTS uq_doctors_user_id ON doctors(user_id)")
        )
