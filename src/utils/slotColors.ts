import { SlotColorTheme } from '../types/pokemon';

/**
 * Curated high-contrast dark-theme palette for the first 8 comparison slots.
 * Pure red is intentionally reserved for the Enemy Benchmark slot.
 */
export const PRESET_SLOT_COLORS: readonly SlotColorTheme[] = [
  {
    id: 'emerald',
    hex: '#10b981',
    glowRgba: 'rgba(16, 185, 129, 0.8)',
    softBgRgba: 'rgba(16, 185, 129, 0.2)',
    borderRgba: 'rgba(16, 185, 129, 0.35)',
    textHex: '#34d399',
  },
  {
    id: 'violet',
    hex: '#8b5cf6',
    glowRgba: 'rgba(139, 92, 246, 0.8)',
    softBgRgba: 'rgba(139, 92, 246, 0.2)',
    borderRgba: 'rgba(139, 92, 246, 0.35)',
    textHex: '#c084fc',
  },
  {
    id: 'sky',
    hex: '#0ea5e9',
    glowRgba: 'rgba(14, 165, 233, 0.8)',
    softBgRgba: 'rgba(14, 165, 233, 0.2)',
    borderRgba: 'rgba(14, 165, 233, 0.35)',
    textHex: '#38bdf8',
  },
  {
    id: 'amber',
    hex: '#f59e0b',
    glowRgba: 'rgba(245, 158, 11, 0.8)',
    softBgRgba: 'rgba(245, 158, 11, 0.2)',
    borderRgba: 'rgba(245, 158, 11, 0.35)',
    textHex: '#fbbf24',
  },
  {
    id: 'pink',
    hex: '#ec4899',
    glowRgba: 'rgba(236, 72, 153, 0.8)',
    softBgRgba: 'rgba(236, 72, 153, 0.2)',
    borderRgba: 'rgba(236, 72, 153, 0.35)',
    textHex: '#f472b6',
  },
  {
    id: 'teal',
    hex: '#14b8a6',
    glowRgba: 'rgba(20, 184, 166, 0.8)',
    softBgRgba: 'rgba(20, 184, 166, 0.2)',
    borderRgba: 'rgba(20, 184, 166, 0.35)',
    textHex: '#2dd4bf',
  },
  {
    id: 'indigo',
    hex: '#6366f1',
    glowRgba: 'rgba(99, 102, 241, 0.8)',
    softBgRgba: 'rgba(99, 102, 241, 0.2)',
    borderRgba: 'rgba(99, 102, 241, 0.35)',
    textHex: '#818cf8',
  },
  {
    id: 'lime',
    hex: '#84cc16',
    glowRgba: 'rgba(132, 204, 22, 0.8)',
    softBgRgba: 'rgba(132, 204, 22, 0.2)',
    borderRgba: 'rgba(132, 204, 22, 0.35)',
    textHex: '#a3e635',
  },
];

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Generates a procedural color theme via golden-angle hue stepping while
 * avoiding the enemy pure-red hue band [345°, 15°].
 */
function generateProceduralColor(step: number): SlotColorTheme {
  // Golden angle (~137.508°) produces maximally dispersed hues
  const GOLDEN_ANGLE = 137.508;
  // Map into [18°, 342°] (324° safe range avoiding pure red)
  const safeSpan = 324;
  const rawAngle = (step * GOLDEN_ANGLE + 47) % safeSpan;
  const hue = Math.round((rawAngle + 18) % 360);

  const [r, g, b] = hslToRgb(hue, 72, 56);
  const [tr, tg, tb] = hslToRgb(hue, 80, 70);

  return {
    id: `hsl-${hue}-${step}`,
    hex: rgbToHex(r, g, b),
    glowRgba: `rgba(${r}, ${g}, ${b}, 0.8)`,
    softBgRgba: `rgba(${r}, ${g}, ${b}, 0.2)`,
    borderRgba: `rgba(${r}, ${g}, ${b}, 0.35)`,
    textHex: rgbToHex(tr, tg, tb),
  };
}

/**
 * Picks the next color theme for a newly added comparison slot.
 * Prefers the first unused preset color; once all 8 presets are in use,
 * generates a distinct procedural color.
 */
export function pickNextSlotColor(
  usedColorIds: Iterable<string>,
  proceduralSeed: number
): SlotColorTheme {
  const used = new Set(usedColorIds);
  for (const preset of PRESET_SLOT_COLORS) {
    if (!used.has(preset.id)) {
      return { ...preset };
    }
  }
  return generateProceduralColor(proceduralSeed);
}

/**
 * Returns inline CSS custom properties string for a SlotColorTheme.
 */
export function getSlotColorStyle(color: SlotColorTheme): string {
  return `--slot-color:${color.hex};--slot-glow:${color.glowRgba};--slot-bg-soft:${color.softBgRgba};--slot-border:${color.borderRgba};--slot-text:${color.textHex};`;
}
