import os

with open("src/App.tsx", "r") as f:
    content = f.read()

content = content.replace('src="/red_connect_logo.svg"', 'src="/logo.jpeg"')

with open("src/App.tsx", "w") as f:
    f.write(content)
