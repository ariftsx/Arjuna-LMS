"""Bangun thumbnail gambar emosi untuk tab Analisis > Network Graph.

Input : folder dataset berlabel, satu sub-folder per emosi
        (Anger, Disgust, Fear, Happiness, Sadness) berisi .jpg/.png.
Output: <out>/<Emotion>/<NNNN>.webp  (persegi, center-crop, 256 px, tanpa EXIF)

Nama file asli sengaja dibuang (sebagian memuat nama orang / nomor WA);
urutan nomor = urutan nama file asli agar hasilnya deterministik.

Pemakaian: python make_thumbs.py <dataset_lebel> <out_dir> [size]
Membutuhkan Pillow.
"""
import sys
from pathlib import Path

from PIL import Image, ImageOps

EMOTIONS = ["Happiness", "Anger", "Fear", "Disgust", "Sadness"]
EXTS = {".jpg", ".jpeg", ".png"}


def main(src: Path, out: Path, size: int) -> None:
    for emo in EMOTIONS:
        files = sorted(p for p in (src / emo).iterdir() if p.suffix.lower() in EXTS)
        dest = out / emo
        dest.mkdir(parents=True, exist_ok=True)
        ok = 0
        for i, p in enumerate(files):
            try:
                with Image.open(p) as im:
                    im = ImageOps.exif_transpose(im).convert("RGB")
                    im = ImageOps.fit(im, (size, size), Image.LANCZOS)
                    im.save(dest / f"{i:04d}.webp", "WEBP", quality=80, method=6)
                    ok += 1
            except Exception as e:  # gambar rusak dilewati
                print(f"skip {emo}#{i}: {e}", file=sys.stderr)
        print(f"{emo}: {ok}/{len(files)}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]) if len(sys.argv) > 3 else 256)
