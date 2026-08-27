import os

files = [
    "src/components/AdminDashboard.tsx",
    "src/components/FinanceDashboard.tsx",
    "src/components/KaryawanDashboard.tsx",
    "src/components/BodDashboard.tsx",
    "src/components/RequestDetailModal.tsx"
]

for file in files:
    with open(file, "r") as f:
        content = f.read()
    content = content.replace("generateCashAdvancePdf(details)", "await generateCashAdvancePdf(details)")
    content = content.replace("generateCashAdvancePdf(detailData)", "await generateCashAdvancePdf(detailData)")
    with open(file, "w") as f:
        f.write(content)
