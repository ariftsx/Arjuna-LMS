"""
Pengayaan dataset riset ARJUNA untuk import ke LMS.

    python enrich.py <ARJUNA_Net-R.ipynb> <arjuna_dataset_all_...-R.xlsx> <out_dir>

Menjalankan sel notebook asli (run_notebook.py), lalu menulis:
  out/enriched.json  700 baris: 21 kolom asli + rowIndex + nilai turunan notebook
  out/golden.json    angka/tabel acuan notebook (dipakai unit test analytics backend)

Nilai per baris yang diambil:
  frRelevance  sel [20]  F-R RandomForest (TF-IDF, random_state=42)
  c23.qa/af/fr sel [23]  Sentence-BERT multilingual (scatter sentimen-emosi)
  c24.qa/af/fr sel [24]  Sentence-BERT multilingual (tabel utama)  -> sbertQa/Af/Fr
  c26.*        sel [26]  all-MiniLM-L6-v2 + LinearRegression       -> sbertPredicted
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from run_notebook import run

COLUMNS = [
    "Log", "Course_ID", "Lecturer_ID", "Student_ID", "Lecturer_Question", "Student_Answer",
    "Lecturer_Feedback", "Student_Reaction", "Lecturer_Opinion", "Student_Opinion",
    "Q-A_Relevance", "A-F_Relevance", "Feedback_Novalty", "Lecturer_Sentiment",
    "Student_Sentiment", "Lecturer_Emotion", "Student_Emotion", "Lecturer_SUS",
    "Student_SUS", "Interaction_Quality", "Emotion_Recognition",
]

# Angka yang tercetak di output notebook tersimpan (acuan wajib).
EXPECTED = {
    "meanQA": 0.8691,
    "meanAF": 0.8219,
    "meanFR": 0.8373,
    "fullyCoherentHHH": 620,
    "sankeyPositive": 672,
    "sankeyNegative": 28,
    "c26MeanQA": 0.6109,
    "c26MeanAF": 0.6030,
    "c26MeanFR": 0.6282,
    "c26Classes": {"Moderate": 378, "Low": 290, "High": 32},
}


def num(v):
    if v is None:
        return None
    if isinstance(v, (float, np.floating)) and math.isnan(v):
        return None
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating,)):
        return float(v)
    return v


def level(x: float) -> str:
    return "High" if x >= 0.75 else ("Moderate" if x >= 0.60 else "Low")


def records(df: pd.DataFrame) -> list[dict]:
    return json.loads(df.to_json(orient="records", force_ascii=False))


def main(notebook: str, dataset: str, out_dir: str) -> None:
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    ns = run(Path(notebook), Path(dataset), out / "work")

    raw = pd.read_excel(dataset)
    n = len(raw)

    # --- semua sel harus bekerja pada 700 baris yang sama, urutan sama ---
    for idx in (20, 22, 23, 24, 26):
        d = ns[idx]["df"]
        assert len(d) == n, f"sel [{idx}] memakai {len(d)} baris, harusnya {n}"

    fr = np.asarray(ns[20]["fr"], dtype=float)
    c23 = ns[23]["df"]
    c24 = ns[24]["df"]
    c26 = ns[26]["df"]

    rows = []
    for i in range(n):
        r = {c: num(raw.at[i, c]) if c in raw.columns else None for c in COLUMNS}
        for c in COLUMNS:
            if isinstance(r[c], str):
                continue
            if r[c] is None and c not in ("Q-A_Relevance", "A-F_Relevance", "Feedback_Novalty",
                                           "Lecturer_SUS", "Student_SUS", "Interaction_Quality",
                                           "Emotion_Recognition"):
                r[c] = ""
        r["rowIndex"] = i
        r["frRelevance"] = float(fr[i])
        r["sbertQa"] = float(c24.at[i, "Q-A_Similarity"])
        r["sbertAf"] = float(c24.at[i, "A-F_Similarity"])
        r["sbertFr"] = float(c24.at[i, "F-R_Similarity"])
        r["sbertPredicted"] = float(c26.at[i, "Predicted_Semantic_Similarity"])
        r["notebookDerived"] = {
            "c23": {
                "qa": float(c23.at[i, "QA_Semantic"]),
                "af": float(c23.at[i, "AF_Semantic"]),
                "fr": float(c23.at[i, "FR_Semantic"]),
            },
            "c24": {"qa": r["sbertQa"], "af": r["sbertAf"], "fr": r["sbertFr"]},
            "c26": {
                "qa": float(c26.at[i, "Q_A_Similarity"]),
                "af": float(c26.at[i, "A_F_Similarity"]),
                "fr": float(c26.at[i, "F_R_Similarity"]),
                "actual": float(c26.at[i, "Actual_Semantic_Similarity"]),
                "predicted": float(c26.at[i, "Predicted_Semantic_Similarity"]),
            },
        }
        rows.append(r)

    # --- angka acuan dari notebook ---
    qa = raw["Q-A_Relevance"].astype(float).to_numpy()
    af = raw["A-F_Relevance"].astype(float).to_numpy()
    pats = list(zip(map(level, qa), map(level, af), map(level, fr)))
    hhh = sum(1 for p in pats if p == ("High", "High", "High"))

    sankey_records = ns[34]["d"]
    golden = {
        "n": n,
        "totals": {
            "meanQA": float(qa.mean()),
            "meanAF": float(af.mean()),
            "meanFR": float(fr.mean()),
            "fullyCoherentHHH": hhh,
            "fullyCoherentPct": hhh / n * 100,
        },
        "c20": {k: records(v) for k, v in ns[20].items()
                if isinstance(v, pd.DataFrame) and k != "df" and len(v) < 500},
        "c23_visual": records(ns[23]["visual_df"]),
        "c23_profile": records(ns[23]["overall_profile"]),
        "c24_main": records(ns[24]["main_table"]),
        "c24_summary": records(ns[24]["summary_df"]),
        "c26": {
            "meanQA": float(c26["Q_A_Similarity"].mean()),
            "meanAF": float(c26["A_F_Similarity"].mean()),
            "meanFR": float(c26["F_R_Similarity"].mean()),
            "meanActual": float(c26["Actual_Semantic_Similarity"].mean()),
            "meanPredicted": float(c26["Predicted_Semantic_Similarity"].mean()),
            "classes": {k: int(v) for k, v in c26["Semantic_Class"].value_counts().items()},
        },
        "c34": {
            "indication": {k: int(v) for k, v in sankey_records["Indication"].value_counts().items()},
            "edges": [
                {"from": a, "to": b, "value": int(v)}
                for keys in (("Sentiment pair", "Semantic pattern"), ("Semantic pattern", "Indication"))
                for (a, b), v in sankey_records.groupby(list(keys)).size().items()
            ],
        },
    }

    # --- cocokkan dengan output notebook tersimpan ---
    checks = {
        "meanQA": round(golden["totals"]["meanQA"], 4),
        "meanAF": round(golden["totals"]["meanAF"], 4),
        "meanFR": round(golden["totals"]["meanFR"], 4),
        "fullyCoherentHHH": hhh,
        "sankeyPositive": golden["c34"]["indication"].get("Positive indication", 0),
        "sankeyNegative": golden["c34"]["indication"].get("Negative indication", 0),
        "c26MeanQA": round(golden["c26"]["meanQA"], 4),
        "c26MeanAF": round(golden["c26"]["meanAF"], 4),
        "c26MeanFR": round(golden["c26"]["meanFR"], 4),
        "c26Classes": golden["c26"]["classes"],
    }
    bad = {k: (checks[k], v) for k, v in EXPECTED.items() if checks[k] != v}
    print("\n=== Cocokkan dengan output notebook ===")
    for k, v in EXPECTED.items():
        print(f"  {k:18s} notebook={v!s:40s} hasil={checks[k]!s:40s} {'OK' if k not in bad else 'BEDA'}")

    (out / "enriched.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    (out / "golden.json").write_text(json.dumps(golden, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\nTertulis: {out / 'enriched.json'} ({len(rows)} baris), {out / 'golden.json'}")
    if bad:
        raise SystemExit(f"GAGAL: berbeda dari notebook: {bad}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
