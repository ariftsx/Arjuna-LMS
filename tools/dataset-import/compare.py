"""
Bandingkan export .xlsx sistem dengan file dataset riset, sel per sel.

    python compare.py <dataset-R.xlsx> <export-sistem.xlsx>

Keluaran sukses:  "700 rows, 21 cols, 0 differences"
"""
from __future__ import annotations

import math
import sys

from openpyxl import load_workbook


def rows(path: str) -> list[list]:
    ws = load_workbook(path, read_only=True, data_only=True).worksheets[0]
    return [list(r) for r in ws.iter_rows(values_only=True)]


def same(a, b) -> bool:
    if a in (None, "") and b in (None, ""):
        return True
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return math.isclose(float(a), float(b), rel_tol=0, abs_tol=1e-9)
    return a == b


def main(ref_path: str, got_path: str) -> int:
    ref, got = rows(ref_path), rows(got_path)
    if ref[0] != got[0]:
        print("HEADER BERBEDA\n  riset :", ref[0], "\n  sistem:", got[0])
        return 1
    diffs = 0
    if len(ref) != len(got):
        print(f"Jumlah baris berbeda: riset {len(ref) - 1}, sistem {len(got) - 1}")
        diffs += 1
    for i, (a, b) in enumerate(zip(ref[1:], got[1:]), start=2):
        for j, (x, y) in enumerate(zip(a, b)):
            if not same(x, y):
                if diffs < 15:
                    print(f"  baris {i} kolom {ref[0][j]}: riset={x!r:.60} sistem={y!r:.60}")
                diffs += 1
    print(f"{len(got) - 1} rows, {len(got[0])} cols, {diffs} differences")
    return 0 if diffs == 0 else 1


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    raise SystemExit(main(sys.argv[1], sys.argv[2]))
