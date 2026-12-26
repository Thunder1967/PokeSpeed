import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createPinDividerHTML, hidePinTooltip, initPinTooltipManager } from './PinDivider';
import { PinDividerGroup } from '../utils/pinDividerCalc';
import { PRESET_SLOT_COLORS } from '../utils/slotColors';
import { setLocale } from '../i18n';

function makeEntry(idx: number) {
  return {
    slotId: `slot-${idx}`,
    displayIndex: idx,
    color: PRESET_SLOT_COLORS[(idx - 1) % PRESET_SLOT_COLORS.length],
    label: `寶可夢${idx}`,
    speed: 167,
    pokemon: {
      formId: `poke-${idx}`,
      nameZh: `寶可夢${idx}`,
      nameEn: `Poke${idx}`,
      sprite: `poke-${idx}.png`,
      baseSpeed: 100,
    },
    slotState: {
      evs: 32,
      nature: 1.1 as const,
      stages: 0,
      isTailwind: false,
      isScarf: false,
      isAbilityBoost: false,
      abilityMultiplier: 1.0,
      isParalyzed: false,
      baseSpeed: 100,
    },
    tooltip: '',
  };
}

describe('PinDivider Component', () => {
  let mount: HTMLDivElement;

  beforeEach(() => {
    setLocale('zh-TW');
    initPinTooltipManager();
    hidePinTooltip();
    mount = document.createElement('div');
    document.body.appendChild(mount);
  });

  afterEach(() => {
    hidePinTooltip();
    mount.remove();
  });

  it('renders 3 avatars directly for a 3-way tie and 2 avatars + overflow badge for a 4-way tie', () => {
    const group3: PinDividerGroup = {
      speed: 167,
      position: { type: 'after', afterBase: 100 },
      isMerged: true,
      label: 'A & B & C',
      entries: [makeEntry(1), makeEntry(2), makeEntry(3)],
    };
    mount.innerHTML = createPinDividerHTML(group3);
    expect(mount.querySelectorAll('.pin-avatar-img').length).toBe(3);
    expect(mount.querySelector('.pin-overflow-badge')).toBeNull();

    const group4: PinDividerGroup = {
      speed: 167,
      position: { type: 'after', afterBase: 100 },
      isMerged: true,
      label: 'A & B & C & D',
      entries: [makeEntry(1), makeEntry(2), makeEntry(3), makeEntry(4)],
    };
    mount.innerHTML = createPinDividerHTML(group4);
    expect(mount.querySelectorAll('.pin-avatar-img').length).toBe(2);
    expect(mount.querySelector('.pin-overflow-badge')?.textContent?.trim()).toBe('+2');
  });

  it('pins tooltip on badge click into scrollable body and hides cleanly via hidePinTooltip()', () => {
    const group: PinDividerGroup = {
      speed: 167,
      position: { type: 'after', afterBase: 100 },
      isMerged: false,
      label: '寶可夢1',
      entries: [makeEntry(1)],
    };
    mount.innerHTML = createPinDividerHTML(group);

    const badge = mount.querySelector('.pin-badge') as HTMLElement;
    badge.getBoundingClientRect = () => ({
      top: 300,
      bottom: 340,
      left: 400,
      right: 440,
      width: 40,
      height: 40,
      x: 400,
      y: 300,
      toJSON: () => ({}),
    });

    badge.click();
    const floating = document.getElementById('floating-pin-tooltip')!;
    expect(floating).toBeTruthy();
    expect(floating.classList.contains('is-visible')).toBe(true);
    expect(floating.classList.contains('is-pinned')).toBe(true);
    expect(floating.querySelector('.floating-pin-tooltip-body')?.textContent).toContain('寶可夢1');

    // Calling hidePinTooltip (as SpeedTable does on re-render) dismisses pinned tooltip
    hidePinTooltip();
    expect(floating.classList.contains('is-visible')).toBe(false);
    expect(floating.classList.contains('is-pinned')).toBe(false);
  });
});
