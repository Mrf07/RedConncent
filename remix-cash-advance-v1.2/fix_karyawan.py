import sys

with open('src/components/KaryawanDashboard.tsx', 'r') as f:
    content = f.read()

content = content.replace("              </div>\n          ))}  ", "              </div>\n            </div>\n          ))}")
content = content.replace("              </div>\n          ))}", "              </div>\n            </div>\n          ))}")

with open('src/components/KaryawanDashboard.tsx', 'w') as f:
    f.write(content)
