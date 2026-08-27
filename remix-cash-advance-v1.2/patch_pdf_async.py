import os

with open("src/lib/pdfGenerator.ts", "r") as f:
    content = f.read()

content = content.replace("export function generateCashAdvancePdf(details: FullRequestDetails) {", "export async function generateCashAdvancePdf(details: FullRequestDetails) {")

content = content.replace("import { RED_CONNECT_LOGO_SVG_BASE64 } from './logoData.ts';", "")

# find the doc.addImage part
old_logo_logic = """  try {
    doc.addImage(RED_CONNECT_LOGO_SVG_BASE64, 'SVG', 142, 10, 54, 22);
  } catch (err) {
    console.error("Failed to render logo SVG on PDF", err);
  }"""

new_logo_logic = """  try {
    const logoRes = await fetch('/logo.jpeg');
    if (logoRes.ok) {
      const blob = await logoRes.blob();
      const reader = new FileReader();
      const base64data = await new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });
      doc.addImage(base64data, 'JPEG', 125, 5, 80, 50); // Adjusting size to be larger
    } else {
      console.warn("Could not fetch logo.jpeg, skipping PDF logo");
    }
  } catch (err) {
    console.error("Failed to render logo on PDF", err);
  }"""

content = content.replace(old_logo_logic, new_logo_logic)

with open("src/lib/pdfGenerator.ts", "w") as f:
    f.write(content)
