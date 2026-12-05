"""
Jalankan sel analisis ARJUNA_Net-R.ipynb apa adanya (tanpa Colab) pada dataset riset,
lalu kembalikan namespace tiap sel agar nilai per-baris & tabel hasilnya bisa diambil.

Hanya dua hal yang diganti:
  - baris `!pip ...` dibuang;
  - `google.colab.files.upload` dipalsukan untuk sel yang mengimpornya tanpa try/except
    (sel Sankey [34]): mengembalikan file dataset lalu file logo dummy.
Sel lain memakai jalur fallback lokalnya sendiri (`arjuna_dataset_all_2026-08-24.xlsx`).
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import types
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

LOCAL_NAME = "arjuna_dataset_all_2026-08-24.xlsx"

# Sel yang dijalankan: [20] alur semantik + F-R RF, [22] profil, [23] scatter,
# [24] tabel utama + transisi, [26] actual vs predicted, [34] Sankey kepuasan.
CELLS = [20, 22, 23, 24, 26, 34]


def _install_fake_colab(dataset_path: Path, logo_path: Path) -> None:
    queue = [dataset_path, logo_path]

    def upload():
        p = queue.pop(0)
        return {p.name: p.read_bytes()}

    google = types.ModuleType("google")
    colab = types.ModuleType("google.colab")
    files = types.ModuleType("google.colab.files")
    files.upload = upload
    files.download = lambda *a, **k: None
    colab.files = files
    google.colab = colab
    sys.modules["google"] = google
    sys.modules["google.colab"] = colab
    sys.modules["google.colab.files"] = files


def _remove_fake_colab() -> None:
    for k in ["google.colab.files", "google.colab", "google"]:
        sys.modules.pop(k, None)


def run(notebook: Path, dataset: Path, workdir: Path) -> dict[int, dict]:
    nb = json.loads(notebook.read_text(encoding="utf-8"))
    workdir = workdir.resolve()
    workdir.mkdir(parents=True, exist_ok=True)
    local = workdir / LOCAL_NAME
    shutil.copyfile(dataset, local)

    from PIL import Image

    logo = workdir / "logo.png"
    Image.new("RGBA", (64, 64), (10, 50, 102, 255)).save(logo)

    plt.show = lambda *a, **k: None
    cwd = os.getcwd()
    os.chdir(workdir)
    namespaces: dict[int, dict] = {}
    try:
        for idx in CELLS:
            src = "".join(nb["cells"][idx]["source"])
            src = "\n".join(
                ("pass  # " + line) if line.lstrip().startswith("!") else line
                for line in src.splitlines()
            )
            if idx == 34:
                _install_fake_colab(local, logo)
            else:
                _remove_fake_colab()
            ns: dict = {"__name__": f"cell{idx}"}
            print(f"\n######## RUN CELL [{idx}] ########", flush=True)
            exec(compile(src, f"<cell {idx}>", "exec"), ns)
            plt.close("all")
            namespaces[idx] = ns
    finally:
        _remove_fake_colab()
        os.chdir(cwd)
    return namespaces
