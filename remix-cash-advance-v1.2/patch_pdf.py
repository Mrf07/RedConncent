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
    ("'Date'", "'Tanggal'"),
    ("'Job No.'", "'No. Pekerjaan'"),
    ("'Project'", "'Proyek'"),
    ("'Name'", "'Nama'"),
    ("'Position'", "'Posisi / Jabatan'"),
    ("'Descriptions'", "'Deskripsi'"),
    ("'CONFIDENTIAL'", "'RAHASIA'"),
]

replace_in_file("src/lib/pdfGenerator.ts", app_replacements)

