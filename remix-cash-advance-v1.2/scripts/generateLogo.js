import fs from 'fs';
import path from 'path';

// Red Connect SVG representation
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 450" width="500" height="450">
  <rect width="500" height="450" fill="#ffffff"/>
  <g transform="translate(25, 20)">
    <!-- Interlocking C's -->
    <!-- Left Red C -->
    <path d="M 180 80 C 100 80, 50 130, 50 210 C 50 290, 100 340, 180 340 C 220 340, 250 325, 270 300 L 225 260 C 210 275, 195 285, 175 285 C 130 285, 105 250, 105 210 C 105 170, 130 135, 175 135 C 195 135, 210 145, 225 160 L 270 120 C 250 95, 220 80, 180 80 Z" fill="#DC2626"/>
    
    <!-- Center Red Pill Connector -->
    <rect x="175" y="185" width="100" height="50" rx="25" ry="25" fill="#DC2626"/>

    <!-- Right Black C -->
    <path d="M 270 120 C 290 95, 320 80, 360 80 C 440 80, 490 130, 490 210 C 490 290, 440 340, 360 340 C 320 340, 290 325, 270 300 L 315 260 C 330 275, 345 285, 365 285 C 410 285, 435 250, 435 210 C 435 170, 410 135, 365 135 C 345 135, 330 145, 315 160 L 270 120 Z" fill="#1A1A1A"/>

    <!-- Text: RED CONNECT -->
    <text x="250" y="380" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="42" letter-spacing="2">
      <tspan fill="#DC2626">RED </tspan>
      <tspan fill="#1A1A1A">CONNECT</tspan>
    </text>

    <!-- Divider line with dot -->
    <line x1="60" y1="398" x2="230" y2="398" stroke="#DC2626" stroke-width="2"/>
    <circle cx="250" cy="398" r="5" fill="#DC2626"/>
    <line x1="270" y1="398" x2="440" y2="398" stroke="#DC2626" stroke-width="2"/>

    <!-- Tagline -->
    <text x="250" y="425" text-anchor="middle" fill="#1A1A1A" font-family="Arial, sans-serif" font-weight="700" font-size="14" letter-spacing="3.5">
      CONNECTING IDEAS, CREATING IMPACT
    </text>
  </g>
</svg>`;

if (!fs.existsSync('./public')) {
  fs.mkdirSync('./public', { recursive: true });
}

fs.writeFileSync('./public/red_connect_logo.svg', svgContent);

const base64Svg = 'data:image/svg+xml;base64,' + Buffer.from(svgContent).toString('base64');
const tsContent = `export const RED_CONNECT_LOGO_SVG_BASE64 = "${base64Svg}";\n`;
fs.writeFileSync('./src/lib/logoData.ts', tsContent);

console.log('Logo files generated successfully!');
