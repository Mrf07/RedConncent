import os
import glob

def replace_in_files(dir_path, replacements):
    for filepath in glob.glob(f"{dir_path}/**/*.tsx", recursive=True) + glob.glob(f"{dir_path}/**/*.ts", recursive=True):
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
    ("Cash Advance System", "Sistem Cash Advance"),
    ("Approval", "Persetujuan"),
    ("Account Settings Modal", "Modal Pengaturan Akun"),
    ("Account Settings", "Pengaturan Akun"),
    ("Developer Credit Footer", "Footer Kredit Pengembang"),
    ("Dynamic Role Dashboard", "Dasbor Peran Dinamis"),
    ("Gmail & Google Integration Widget", "Widget Integrasi Gmail & Google"),
    ("Logged in as", "Masuk sebagai"),
    ("Pending", "Tertunda"),
    ("Approved", "Disetujui"),
    ("Rejected", "Ditolak"),
    ("Dashboard", "Dasbor"),
]

replace_in_files("src", app_replacements)

