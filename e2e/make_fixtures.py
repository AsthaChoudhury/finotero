"""Builds Excel fixtures for the import test: a realistic small tracker and a ~2 MB one."""
import os, random
from openpyxl import Workbook

os.makedirs("e2e-results", exist_ok=True)
HEAD = ["Customer Name", "Amount", "Product", "Lender", "Status", "Login Date", "Next Action",
        "Next Action Date", "Remarks", "Assigned To", "Referred By"]
STATUSES = ["Login", "Docs pending", "Sanctioned", "Rejected", "Disbursed", "Query", "PD done", "hold", ""]


def build(path, n, pad=0):
    wb = Workbook(); ws = wb.active; ws.title = "Tracker"
    ws.append(HEAD)
    for i in range(n):
        ws.append([f"Import Co {i:05d}", random.choice([2500000, "25 L", "1.5 Cr", 750000]),
                   random.choice(["Term Loan", "OD", "CC", "LAP"]), random.choice(["HDFC", "ICICI", "Axis", "SBI"]),
                   random.choice(STATUSES), random.choice(["12/03/2026", "2026-04-01", "1-Jun-26", ""]),
                   "Call customer", "15/12/2026", (os.urandom(pad).hex() if pad else "imported by e2e"), "riya", ""])
    wb.save(path)
    print(path, os.path.getsize(path), "bytes")


build("e2e-results/import-small.xlsx", 25)
build("e2e-results/import-big.xlsx", 4000, pad=200)
build("e2e-results/import-8mb.xlsx", 26000, pad=200)
