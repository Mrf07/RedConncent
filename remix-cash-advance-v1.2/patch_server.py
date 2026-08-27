import os

def replace_in_file(filepath, replacements):
    with open(filepath, 'r') as f:
        content = f.read()
    
    modified = content
    for old, new in replacements:
        modified = modified.replace(old, new)
        
    if modified != content:
        with open(filepath, 'w') as f:
            f.write(modified)
        print(f"Updated {filepath}")

app_replacements = [
    ("Unauthorized: Missing token", "Tidak diizinkan: Token tidak ditemukan"),
    ("Unauthorized: Invalid token", "Tidak diizinkan: Token tidak valid"),
    ("Unauthorized: User not found", "Tidak diizinkan: Pengguna tidak ditemukan"),
    ("Email and password are required", "Email dan password wajib diisi"),
    ("Only Admin can update roles", "Hanya Admin yang dapat mengubah role"),
    ("Forbidden", "Akses ditolak"),
    ("Only BOD or Admin can approve", "Hanya BOD atau Admin yang dapat menyetujui"),
    ("Only Finance or Admin can perform finance actions", "Hanya Finance atau Admin yang dapat melakukan aksi keuangan"),
    ("Amount", "Nominal"),
    ("Sub Total", "Sub Total"),
    ("Settlemant", "Penyelesaian (Settlement)"),
    ("Total", "Total"),
    ("Admin Disetujui", "Disetujui Admin"),
    ("BOD Disetujui", "Disetujui BOD"),
    ("Finance Disetujui", "Disetujui Finance")
]

replace_in_file("server.ts", app_replacements)
replace_in_file("src/lib/pdfGenerator.ts", app_replacements)

