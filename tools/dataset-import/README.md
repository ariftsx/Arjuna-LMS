# Dataset import ARJUNA-Net

These tools load the research dataset (`arjuna_dataset_all_2026-08-24 - R.xlsx`) into the LMS so that:
- the system's `.xlsx` export is identical to the research file (700 rows, 21 columns);
- the **Analisis** tab in the dashboard shows the same numbers as the notebook `ARJUNA_Net-R.ipynb`.

## 1. Enrich (run the notebook offline)

```bash
python -m venv .venv
.venv/Scripts/pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
.venv/Scripts/pip install -r requirements.txt
.venv/Scripts/python enrich.py <ARJUNA_Net-R.ipynb> "<dataset - R.xlsx>" out
```

`run_notebook.py` runs notebook cells [20], [22], [23], [24], [26] and [34] unchanged (Colab upload is faked; plots go to the Agg backend). Outputs:
- `out/enriched.json`: 700 rows + derived values (RF F-R, SBERT sims, regression prediction)
- `out/golden.json`: the notebook's tables/numbers

`out/` holds real data (names, interaction text) and is gitignored. The test fixtures are made **without personal data**:

```bash
.venv/Scripts/python make_fixture.py "<dataset - R.xlsx>" out ../../backend/src/datasets/__fixtures__
```

The script fails if the key values do not match the notebook (QA 0.8691, AF 0.8219, FR 0.8373, H→H→H 620, Sankey 672/28, …).

## 2. Import into the DB (DESTRUCTIVE: deletes all threads/messages/opinions/labels)

Take a `pg_dump` backup first, apply `backend/prisma/sql/2026-12-05-dataset-records.sql`, then:

```bash
node dist/scripts/import-dataset.js enriched.json --dry-run   # rollback, check the counts
node dist/scripts/import-dataset.js enriched.json
```

## 3. Verify

Download the `.xlsx` from the dashboard, then:

```bash
.venv/Scripts/python compare.py "<dataset - R.xlsx>" <export.xlsx>   # target: 700 rows, 21 cols, 0 differences
```
