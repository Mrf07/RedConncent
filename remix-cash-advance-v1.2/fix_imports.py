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
    ("import KaryawanDasbor from './components/KaryawanDasbor.tsx';", "import KaryawanDashboard from './components/KaryawanDashboard.tsx';"),
    ("import BodDasbor from './components/BodDasbor.tsx';", "import BodDashboard from './components/BodDashboard.tsx';"),
    ("import FinanceDasbor from './components/FinanceDasbor.tsx';", "import FinanceDashboard from './components/FinanceDashboard.tsx';"),
    ("import AdminDasbor from './components/AdminDasbor.tsx';", "import AdminDashboard from './components/AdminDashboard.tsx';"),
    ("export default function FinanceDasbor", "export default function FinanceDashboard"),
    ("export default function BodDasbor", "export default function BodDashboard"),
    ("export default function AdminDasbor", "export default function AdminDashboard"),
    ("export default function KaryawanDasbor", "export default function KaryawanDashboard"),
    ("<KaryawanDasbor />", "<KaryawanDashboard />"),
    ("<BodDasbor />", "<BodDashboard />"),
    ("<FinanceDasbor />", "<FinanceDashboard />"),
    ("<AdminDasbor />", "<AdminDashboard />"),
]

replace_in_files("src", app_replacements)

