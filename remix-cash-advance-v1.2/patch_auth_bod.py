import sys

with open('src/components/BodDashboard.tsx', 'r') as f:
    content = f.read()

content = content.replace("const { authFetch } = useAuth();", "const { authFetch, user: appUser } = useAuth();")

with open('src/components/BodDashboard.tsx', 'w') as f:
    f.write(content)
