"""
Make the test fixtures (backend/src/datasets/__fixtures__) from out/ WITHOUT personal data.

    python make_fixture.py <dataset-R.xlsx> out <fixtures_dir>

Names -> L001/S001, free text (question/answer/feedback/reaction/opinion/thread title/Log) is blanked.
Fails if any name from the original dataset is still left in the output.
"""
import json
import re
import shutil
import sys
from pathlib import Path

from openpyxl import load_workbook

TEXT = ["Lecturer_Question", "Student_Answer", "Lecturer_Feedback", "Student_Reaction",
        "Lecturer_Opinion", "Student_Opinion"]


def main(dataset: str, out_dir: str, fixtures: str) -> None:
    ws = load_workbook(dataset, read_only=True).worksheets[0]
    names = {x for r in list(ws.iter_rows(values_only=True))[1:] for x in (r[2], r[3]) if x}
    rows = json.loads((Path(out_dir) / "enriched.json").read_text(encoding="utf-8"))
    lec, stu = {}, {}
    for r in rows:
        r["Lecturer_ID"] = lec.setdefault(r["Lecturer_ID"], f"L{len(lec) + 1:03d}")
        r["Student_ID"] = stu.setdefault(r["Student_ID"], f"S{len(stu) + 1:03d}")
        for c in TEXT:
            r[c] = ""
        r["Log"] = re.sub(r'Thread: ".*$', 'Thread: "-" | -', r.get("Log") or "")
    dst = Path(fixtures)
    dst.mkdir(parents=True, exist_ok=True)
    (dst / "enriched.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    shutil.copyfile(Path(out_dir) / "golden.json", dst / "golden.json")
    for f in ("enriched.json", "golden.json"):
        text = (dst / f).read_text(encoding="utf-8")
        leaked = sorted(n for n in names if n in text)
        if leaked:
            raise SystemExit(f"GAGAL: {f} still contains names: {leaked[:5]}")
    print(f"Fixture OK: {len(rows)} rows, {len(lec)} lecturers, {len(stu)} students, no names left.")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
