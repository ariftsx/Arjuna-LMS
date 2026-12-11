# Thumbnail gambar emosi (tab Analisis → Network Graph)

Dataset gambar berlabel (`prep_model/dataset_lebel/<Emotion>/*.jpg|png`) berisi wajah
partisipan riset. **Jangan di-commit.** Yang dipakai aplikasi hanyalah thumbnail:

```bash
# butuh Pillow; di VPS cukup lewat container python
docker run --rm -v /root/prep_model/dataset_lebel:/src:ro -v /root/arjuna-emotion-images:/out \
  -v $PWD/make_thumbs.py:/make_thumbs.py:ro python:3.12-slim \
  sh -c "pip install -q pillow && python /make_thumbs.py /src /out 256"
```

Hasil: `<out>/<Emotion>/<NNNN>.webp` (256 px, tanpa EXIF, nama file asli dibuang).

Backend membaca folder `EMOTION_IMAGES_DIR` (default `<cwd>/storage/emotion-images`,
yaitu `/app/storage/emotion-images` di container). Lokal: salin ke
`backend/storage/emotion-images/` (di-ignore git). Produksi: bind mount read-only
`/root/arjuna-emotion-images` → `/app/storage/emotion-images` pada service backend.
Tanpa folder ini tab tetap jalan, hanya tanpa gambar.
