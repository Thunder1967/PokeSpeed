import { describe, it, expect, beforeEach } from 'vitest';
import {
  findDividerPosition,
  formatSlotTooltip,
  calcPinDividers,
  RowSpeedInfo
} from './pinDividerCalc';
import { ComparisonSlot, SlotState } from '../types/pokemon';
import { PRESET_SLOT_COLORS } from './slotColors';
import { setLocale } from '../i18n';

describe('pinDividerCalc module', () => {
  beforeEach(() => {
    setLocale('zh-TW');
  });

  const mockRows: RowSpeedInfo[] = [
    { baseSpeed: 130, dynamicSpeed: 200 },
    { baseSpeed: 100, dynamicSpeed: 167 },
    { baseSpeed: 80, dynamicSpeed: 145 },
    { baseSpeed: 50, dynamicSpeed: 112 }
  ];

  describe('findDividerPosition', () => {
    it('returns top when player speed is strictly greater than fastest enemy', () => {
      expect(findDividerPosition(mockRows, 205)).toEqual({ type: 'top' });
    });

    it('places divider below tied row when player ties with fastest enemy (同速在同速種族值下方)', () => {
      expect(findDividerPosition(mockRows, 200)).toEqual({
        type: 'after',
        afterBase: 130
      });
    });

    it('returns bottom when player speed is strictly less than slowest enemy', () => {
      expect(findDividerPosition(mockRows, 100)).toEqual({ type: 'bottom' });
      expect(findDividerPosition(mockRows, 50)).toEqual({ type: 'bottom' });
    });

    it('places divider below tied row when player ties with slowest enemy', () => {
      expect(findDividerPosition(mockRows, 112)).toEqual({ type: 'bottom' });
    });

    it('returns after correct base when player speed is between rows', () => {
      expect(findDividerPosition(mockRows, 180)).toEqual({
        type: 'after',
        afterBase: 130
      });

      expect(findDividerPosition(mockRows, 150)).toEqual({
        type: 'after',
        afterBase: 100
      });
    });

    it('places divider below tied row when player ties with a middle row (同速在同速種族值下方)', () => {
      expect(findDividerPosition(mockRows, 167)).toEqual({
        type: 'after',
        afterBase: 100
      });

      expect(findDividerPosition(mockRows, 145)).toEqual({
        type: 'after',
        afterBase: 80
      });
    });
  });

  describe('formatSlotTooltip', () => {
    it('formats basic slot with standard text', () => {
      const slot: SlotState = {
        baseSpeed: 100,
        evs: 32,
        nature: 1.1,
        stages: 0,
        isTailwind: false,
        isScarf: false,
        isAbilityBoost: false,
        abilityMultiplier: 1.0,
        isParalyzed: false
      };

      const result = formatSlotTooltip(slot, '我方 1', 167);
      expect(result).toContain('我方 1 (種族 100)');
      expect(result).toContain('實數: 167');
      expect(result).toContain('努力值: 252 (32)');
      expect(result).toContain('加速 (+10%)');
      expect(result).toContain('常規狀態');
    });

    it('formats slot in English when locale is en', () => {
      setLocale('en');
      const slot: SlotState = {
        baseSpeed: 100,
        evs: 32,
        nature: 1.1,
        stages: 0,
        isTailwind: false,
        isScarf: false,
        isAbilityBoost: false,
        abilityMultiplier: 1.0,
        isParalyzed: false
      };

      const result = formatSlotTooltip(slot, 'Slot 1', 167);
      expect(result).toContain('Slot 1 (Base 100)');
      expect(result).toContain('Speed: 167');
      expect(result).toContain('EVs: 252 (32)');
      expect(result).toContain('+10% (Speed+)');
      expect(result).toContain('Standard');
    });

    it('formats slot with custom pokemon and items, stages, status effects', () => {
      const slot: SlotState = {
        baseSpeed: 80,
        evs: 16,
        nature: 1.0,
        stages: 2,
        isTailwind: true,
        isScarf: true,
        isAbilityBoost: true,
        abilityMultiplier: 2.0,
        isParalyzed: true,
        pokemon: {
          id: 479,
          formId: 'rotomwash',
          nameZh: '清洗洛托姆',
          nameEn: 'Rotom-Wash',
          baseSpeed: 80,
          sprite: 'rotomwash.png',
          usageRankSingle: 10,
          usageRankDouble: 5
        }
      };

      const result = formatSlotTooltip(slot, '我方 2', 250);
      expect(result).toContain('清洗洛托姆 (Rotom-Wash)');
      expect(result).toContain('(種族 80)');
      expect(result).toContain('能力階級: +2');
      expect(result).toContain('順風 (+100%)');
      expect(result).toContain('圍巾 (+50%)');
      expect(result).toContain('特性 (×2.0)');
      expect(result).toContain('麻痺 (50%)');
    });

    it('formats slot with 1.5x ability boost in English and Chinese', () => {
      const slot: SlotState = {
        baseSpeed: 100,
        evs: 0,
        nature: 1.0,
        stages: 0,
        isTailwind: false,
        isScarf: false,
        isAbilityBoost: true,
        abilityMultiplier: 1.5,
        isParalyzed: false
      };

      const zhResult = formatSlotTooltip(slot, '我方 1', 150, 'zh-TW');
      expect(zhResult).toContain('特性 (×1.5)');

      const enResult = formatSlotTooltip(slot, 'Slot 1', 150, 'en');
      expect(enResult).toContain('Ability (×1.5)');
    });
  });

  describe('calcPinDividers', () => {
    const makeSlot = (
      id: string,
      colorIdx: number,
      baseSpeed: number | undefined,
      nameZh: string,
      nameEn: string,
      formId: string
    ): ComparisonSlot => ({
      id,
      color: PRESET_SLOT_COLORS[colorIdx],
      baseSpeed,
      evs: 32,
      nature: 1.1,
      stages: 0,
      isTailwind: false,
      isScarf: false,
      isAbilityBoost: false,
      abilityMultiplier: 1.0,
      isParalyzed: false,
      pokemon: baseSpeed !== undefined
        ? {
            id: colorIdx + 1,
            formId,
            nameZh,
            nameEn,
            baseSpeed,
            sprite: `${formId}.png`,
            usageRankSingle: 1,
            usageRankDouble: 1
          }
        : null
    });

    it('returns empty array when no comparison slot has a selected pokemon/baseSpeed', () => {
      const empty1 = makeSlot('slot-1', 0, undefined, '', '', '');
      const empty2 = makeSlot('slot-2', 1, undefined, '', '', '');
      expect(calcPinDividers(mockRows, [empty1, empty2])).toEqual([]);
    });

    it('returns sorted separate groups for multiple slots with different speeds', () => {
      const slow = makeSlot('slot-1', 0, 80, '雷丘', 'Raichu', 'raichu'); // 145
      const fast = makeSlot('slot-2', 1, 130, '夢幻', 'Mew', 'mew'); // 200
      const mid = makeSlot('slot-3', 2, 100, '烈咬陸鯊', 'Garchomp', 'garchomp'); // 167

      const result = calcPinDividers(mockRows, [slow, fast, mid]);
      expect(result.length).toBe(3);
      // Sorted descending by speed
      expect(result.map(g => g.speed)).toEqual([200, 167, 145]);
      expect(result[0].isMerged).toBe(false);
      expect(result[0].entries[0].slotId).toBe('slot-2');
      expect(result[0].entries[0].displayIndex).toBe(2);
      expect(result[0].entries[0].color.id).toBe('violet');
    });

    it('merges 3+ slots automatically when they tie at the same speed', () => {
      const s1 = makeSlot('slot-1', 0, 100, '夢幻', 'Mew', 'mew');
      const s2 = makeSlot('slot-2', 1, 100, '雷丘', 'Raichu', 'raichu');
      const s3 = makeSlot('slot-3', 2, 100, '火神蛾', 'Volcarona', 'volcarona');
      const s4 = makeSlot('slot-4', 3, 100, '水箭龜', 'Blastoise', 'blastoise');

      const result = calcPinDividers(mockRows, [s1, s2, s3, s4]);
      expect(result.length).toBe(1);
      expect(result[0].isMerged).toBe(true);
      expect(result[0].speed).toBe(167);
      expect(result[0].entries.length).toBe(4);
      expect(result[0].label).toBe('夢幻 & 雷丘 & 火神蛾 & 水箭龜');
      expect(result[0].entries.map(e => e.displayIndex)).toEqual([1, 2, 3, 4]);
    });

    it('formats merged group labels and tooltips in English when locale is en', () => {
      setLocale('en');
      const s1 = makeSlot('slot-1', 0, 100, '夢幻', 'Mew', 'mew');
      const s2 = makeSlot('slot-2', 1, 100, '雷丘', 'Raichu', 'raichu');

      const result = calcPinDividers(mockRows, [s1, s2], 'en');
      expect(result.length).toBe(1);
      expect(result[0].isMerged).toBe(true);
      expect(result[0].label).toBe('Mew & Raichu');
      expect(result[0].entries[0].tooltip).toContain('Mew (夢幻)');
      expect(result[0].entries[0].tooltip).toContain('Speed: 167');
    });
  });
});
