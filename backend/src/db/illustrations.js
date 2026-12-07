// src/db/illustrations.js — Generates clean SVG product thumbnails in uploads/listings
const fs = require('fs');
const path = require('path');

const LISTINGS_DIR = path.resolve(process.env.UPLOADS_DIR || 'uploads', 'listings');

const ILLUSTRATIONS = {
  'arduino-uno.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#0f172a"/>
  <rect x="65" y="42" width="270" height="166" rx="12" fill="#0e7490" stroke="#22d3ee" stroke-width="3"/>
  <rect x="42" y="75" width="38" height="44" rx="4" fill="#cbd5e1"/>
  <rect x="48" y="148" width="42" height="36" rx="4" fill="#1e293b" stroke="#475569" stroke-width="2"/>
  <rect x="145" y="96" width="125" height="48" rx="4" fill="#1e293b" stroke="#64748b" stroke-width="2"/>
  <circle cx="305" cy="75" r="8" fill="#22c55e"/>
  <circle cx="305" cy="100" r="8" fill="#f59e0b"/>
  <g fill="#facc15">
    <rect x="115" y="52" width="8" height="12" rx="1"/><rect x="130" y="52" width="8" height="12" rx="1"/>
    <rect x="145" y="52" width="8" height="12" rx="1"/><rect x="160" y="52" width="8" height="12" rx="1"/>
    <rect x="175" y="52" width="8" height="12" rx="1"/><rect x="190" y="52" width="8" height="12" rx="1"/>
    <rect x="205" y="52" width="8" height="12" rx="1"/><rect x="220" y="52" width="8" height="12" rx="1"/>
    <rect x="140" y="186" width="8" height="12" rx="1"/><rect x="155" y="186" width="8" height="12" rx="1"/>
    <rect x="170" y="186" width="8" height="12" rx="1"/><rect x="185" y="186" width="8" height="12" rx="1"/>
    <rect x="200" y="186" width="8" height="12" rx="1"/><rect x="215" y="186" width="8" height="12" rx="1"/>
  </g>
  <text x="207" y="125" fill="#e2e8f0" font-family="system-ui,sans-serif" font-size="14" font-weight="700" text-anchor="middle">ARDUINO UNO R3</text>
</svg>`,

  'multimeter.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#111827"/>
  <rect x="132" y="20" width="136" height="210" rx="16" fill="#eab308" stroke="#ca8a04" stroke-width="3"/>
  <rect x="148" y="36" width="104" height="52" rx="6" fill="#a3e635" stroke="#1e293b" stroke-width="3"/>
  <text x="200" y="70" fill="#0f172a" font-family="monospace" font-size="24" font-weight="800" text-anchor="middle">230.4 V</text>
  <circle cx="200" cy="136" r="34" fill="#1e293b" stroke="#475569" stroke-width="3"/>
  <line x1="200" y1="136" x2="220" y2="112" stroke="#eab308" stroke-width="5" stroke-linecap="round"/>
  <circle cx="162" cy="198" r="11" fill="#1e293b" stroke="#ef4444" stroke-width="3"/>
  <circle cx="200" cy="198" r="11" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
  <circle cx="238" cy="198" r="11" fill="#1e293b" stroke="#94a3b8" stroke-width="3"/>
</svg>`,

  'campus-cycle.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#0f172a"/>
  <circle cx="115" cy="165" r="46" fill="none" stroke="#94a3b8" stroke-width="7"/>
  <circle cx="115" cy="165" r="7" fill="#e2e8f0"/>
  <circle cx="285" cy="165" r="46" fill="none" stroke="#94a3b8" stroke-width="7"/>
  <circle cx="285" cy="165" r="7" fill="#e2e8f0"/>
  <path d="M115 165 L180 165 L235 100 L155 100 Z" fill="none" stroke="#dc2626" stroke-width="7" stroke-linejoin="round"/>
  <line x1="235" y1="100" x2="285" y2="165" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>
  <line x1="155" y1="100" x2="145" y2="75" stroke="#e2e8f0" stroke-width="5" stroke-linecap="round"/>
  <rect x="130" y="70" width="32" height="8" rx="4" fill="#cbd5e1"/>
  <line x1="235" y1="100" x2="245" y2="72" stroke="#e2e8f0" stroke-width="5" stroke-linecap="round"/>
  <line x1="232" y1="72" x2="262" y2="72" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round"/>
  <text x="200" y="34" fill="#94a3b8" font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle">HERO SPRINT 24T</text>
</svg>`,

  'os-textbook.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#14532d"/>
  <rect x="115" y="22" width="170" height="206" rx="8" fill="#1e3a8a" stroke="#93c5fd" stroke-width="3"/>
  <rect x="115" y="22" width="18" height="206" rx="4" fill="#172554"/>
  <text x="208" y="64" fill="#ffffff" font-family="system-ui,sans-serif" font-size="14" font-weight="800" text-anchor="middle">OPERATING SYSTEM</text>
  <text x="208" y="84" fill="#bfdbfe" font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle">CONCEPTS</text>
  <ellipse cx="208" cy="140" rx="34" ry="28" fill="#22c55e" opacity="0.85"/>
  <circle cx="195" cy="134" r="5" fill="#ffffff"/>
  <circle cx="220" cy="134" r="5" fill="#ffffff"/>
  <text x="208" y="206" fill="#93c5fd" font-family="system-ui,sans-serif" font-size="10" font-weight="600" text-anchor="middle">10TH EDITION · SILBERSCHATZ</text>
</svg>`,

  'math-textbook.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#1e293b"/>
  <rect x="115" y="22" width="170" height="206" rx="8" fill="#991b1b" stroke="#fca5a5" stroke-width="3"/>
  <rect x="115" y="22" width="18" height="206" rx="4" fill="#7f1d1d"/>
  <text x="208" y="66" fill="#ffffff" font-family="system-ui,sans-serif" font-size="13" font-weight="800" text-anchor="middle">HIGHER ENGG.</text>
  <text x="208" y="86" fill="#fecaca" font-family="system-ui,sans-serif" font-size="14" font-weight="800" text-anchor="middle">MATHEMATICS</text>
  <text x="208" y="148" fill="#fef08a" font-family="serif" font-size="38" font-weight="700" text-anchor="middle">∫ f(x) dx</text>
  <text x="208" y="204" fill="#fecaca" font-family="system-ui,sans-serif" font-size="11" font-weight="600" text-anchor="middle">B.S. GREWAL · 44TH ED</text>
</svg>`,

  'calculator.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#0f172a"/>
  <rect x="135" y="20" width="130" height="210" rx="14" fill="#334155" stroke="#94a3b8" stroke-width="3"/>
  <rect x="150" y="36" width="100" height="42" rx="5" fill="#cbd5e1"/>
  <text x="240" y="64" fill="#0f172a" font-family="monospace" font-size="18" font-weight="700" text-anchor="end">sin(π/4)</text>
  <g fill="#1e293b">
    <rect x="152" y="96" width="20" height="16" rx="3"/><rect x="178" y="96" width="20" height="16" rx="3"/>
    <rect x="204" y="96" width="20" height="16" rx="3"/><rect x="230" y="96" width="20" height="16" rx="3"/>
    <rect x="152" y="120" width="20" height="16" rx="3"/><rect x="178" y="120" width="20" height="16" rx="3"/>
    <rect x="204" y="120" width="20" height="16" rx="3"/><rect x="230" y="120" width="20" height="16" rx="3"/>
    <rect x="152" y="148" width="20" height="18" rx="3" fill="#64748b"/><rect x="178" y="148" width="20" height="18" rx="3" fill="#64748b"/>
    <rect x="204" y="148" width="20" height="18" rx="3" fill="#64748b"/><rect x="230" y="148" width="20" height="18" rx="3" fill="#dc2626"/>
    <rect x="152" y="174" width="20" height="18" rx="3" fill="#64748b"/><rect x="178" y="174" width="20" height="18" rx="3" fill="#64748b"/>
    <rect x="204" y="174" width="20" height="18" rx="3" fill="#64748b"/><rect x="230" y="174" width="20" height="18" rx="3" fill="#2563eb"/>
  </g>
</svg>`,

  'drafter.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#1e293b"/>
  <rect x="70" y="45" width="260" height="160" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3"/>
  <line x1="110" y1="75" x2="240" y2="170" stroke="#475569" stroke-width="8" stroke-linecap="round"/>
  <line x1="185" y1="65" x2="185" y2="185" stroke="#2563eb" stroke-width="10"/>
  <line x1="125" y1="125" x2="275" y2="125" stroke="#2563eb" stroke-width="10"/>
  <circle cx="185" cy="125" r="14" fill="#dc2626"/>
  <text x="200" y="230" fill="#cbd5e1" font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle">OMEGA MINI DRAFTER SET</text>
</svg>`,

  'lab-coat.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#0f172a"/>
  <path d="M150 40 L175 40 L200 72 L225 40 L250 40 L290 85 L270 115 L252 100 L252 215 L148 215 L148 100 L130 115 L110 85 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3" stroke-linejoin="round"/>
  <line x1="200" y1="72" x2="200" y2="215" stroke="#cbd5e1" stroke-width="2"/>
  <rect x="160" y="145" width="28" height="32" rx="3" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.5"/>
  <rect x="212" y="145" width="28" height="32" rx="3" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.5"/>
  <rect x="216" y="88" width="24" height="10" rx="2" fill="#2563eb"/>
</svg>`,

  'stethoscope.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#172554"/>
  <path d="M145 45 C145 110, 175 130, 200 130 C225 130, 255 110, 255 45" fill="none" stroke="#cbd5e1" stroke-width="8" stroke-linecap="round"/>
  <path d="M200 130 C200 180, 250 205, 285 180 C305 165, 295 130, 275 135" fill="none" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>
  <circle cx="272" cy="142" r="22" fill="#e2e8f0" stroke="#94a3b8" stroke-width="4"/>
  <circle cx="272" cy="142" r="10" fill="#64748b"/>
  <text x="200" y="226" fill="#bfdbfe" font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle">LITTMANN CLASSIC III</text>
</svg>`,

  'breadboard.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#0f172a"/>
  <rect x="65" y="65" width="270" height="120" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3"/>
  <line x1="80" y1="82" x2="320" y2="82" stroke="#dc2626" stroke-width="3"/>
  <line x1="80" y1="168" x2="320" y2="168" stroke="#2563eb" stroke-width="3"/>
  <rect x="80" y="122" width="240" height="6" fill="#cbd5e1"/>
  <path d="M120 100 Q160 40 200 105" fill="none" stroke="#16a34a" stroke-width="4"/>
  <path d="M180 148 Q225 195 270 145" fill="none" stroke="#f59e0b" stroke-width="4"/>
  <path d="M140 148 Q190 95 245 105" fill="none" stroke="#dc2626" stroke-width="4"/>
</svg>`,

  'badminton.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#1e293b"/>
  <ellipse cx="170" cy="95" rx="46" ry="60" transform="rotate(-35 170 95)" fill="none" stroke="#38bdf8" stroke-width="7"/>
  <line x1="205" y1="145" x2="275" y2="225" stroke="#e2e8f0" stroke-width="7" stroke-linecap="round"/>
  <line x1="255" y1="202" x2="282" y2="232" stroke="#dc2626" stroke-width="12" stroke-linecap="round"/>
  <polygon points="275,90 315,65 322,105" fill="#f8fafc"/>
  <circle cx="275" cy="90" r="8" fill="#dc2626"/>
</svg>`,

  'chef-kit.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#1c1917"/>
  <path d="M150 92 C135 92, 130 62, 155 56 C165 36, 235 36, 245 56 C270 62, 265 92, 250 92 Z" fill="#f8fafc"/>
  <rect x="152" y="92" width="96" height="32" fill="#e2e8f0"/>
  <rect x="125" y="145" width="150" height="62" rx="8" fill="#44403c" stroke="#a8a29e" stroke-width="2"/>
  <rect x="150" y="158" width="14" height="36" rx="2" fill="#e2e8f0"/>
  <rect x="193" y="158" width="14" height="36" rx="2" fill="#e2e8f0"/>
  <rect x="236" y="158" width="14" height="36" rx="2" fill="#e2e8f0"/>
</svg>`,

  'hoodie.svg': `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">
  <rect width="400" height="250" fill="#0f172a"/>
  <path d="M155 55 L180 42 L220 42 L245 55 L292 98 L268 128 L250 108 L250 208 L150 208 L150 108 L132 128 L108 98 Z" fill="#b91c1c" stroke="#fca5a5" stroke-width="3" stroke-linejoin="round"/>
  <text x="200" y="128" fill="#ffffff" font-family="system-ui,sans-serif" font-size="14" font-weight="800" text-anchor="middle">CHITKARA</text>
  <rect x="166" y="156" width="68" height="34" rx="6" fill="#991b1b"/>
</svg>`,
};

function ensureIllustrations({ onlyMissing = false } = {}) {
  if (!fs.existsSync(LISTINGS_DIR)) {
    fs.mkdirSync(LISTINGS_DIR, { recursive: true });
  }
  let written = 0;
  for (const [filename, svg] of Object.entries(ILLUSTRATIONS)) {
    const targetPath = path.join(LISTINGS_DIR, filename);
    if (onlyMissing && fs.existsSync(targetPath)) continue;
    fs.writeFileSync(targetPath, svg.trim(), 'utf8');
    written++;
  }
  if (!onlyMissing || written > 0) {
    console.log(`   ✓ Generated ${written} product illustrations in uploads/listings/`);
  }
}

module.exports = { ensureIllustrations };
