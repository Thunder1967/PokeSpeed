import { describe, it, expect } from 'vitest';
import { PRESET_SLOT_COLORS, pickNextSlotColor, getSlotColorStyle } from './slotColors';

describe('slotColors module', () => {
  it('picks unused preset colors first and reuses freed presets', () => {
    const first = pickNextSlotColor([], 1);
    expect(first.id).toBe(PRESET_SLOT_COLORS[0].id);

    const second = pickNextSlotColor([first.id], 2);
    expect(second.id).toBe(PRESET_SLOT_COLORS[1].id);

    // If first preset is freed while second is still used, picks first again
    const reused = pickNextSlotColor([second.id], 3);
    expect(reused.id).toBe(PRESET_SLOT_COLORS[0].id);
  });

  it('generates valid procedural colors avoiding pure red [345, 15] once all 8 presets are used', () => {
    const usedIds = PRESET_SLOT_COLORS.map(c => c.id);
    for (let step = 9; step <= 30; step++) {
      const generated = pickNextSlotColor(usedIds, step);
      usedIds.push(generated.id);

      expect(generated.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(generated.textHex).toMatch(/^#[0-9a-f]{6}$/);
      expect(generated.glowRgba).toMatch(/^rgba\(\d+, \d+, \d+, 0\.8\)$/);

      const match = generated.id.match(/^hsl-(\d+)-/);
      expect(match).not.toBeNull();
      const hue = Number(match![1]);
      expect(hue).toBeGreaterThanOrEqual(18);
      expect(hue).toBeLessThanOrEqual(342);
    }
  });

  it('formats inline CSS custom properties cleanly', () => {
    const style = getSlotColorStyle(PRESET_SLOT_COLORS[0]);
    expect(style).toContain('--slot-color:#10b981;');
    expect(style).toContain('--slot-glow:');
    expect(style).toContain('--slot-bg-soft:');
    expect(style).toContain('--slot-border:');
    expect(style).toContain('--slot-text:');
  });
});
