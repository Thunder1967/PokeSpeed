import { ComparisonSlot, SlotColorTheme, SlotState } from '../types/pokemon';
import { DEFAULT_SUBSTITUTE_SPRITE } from '../config/appConfig';
import { t, getLocale, SupportedLocale } from '../i18n';
import { calcFinalSpeed } from './speedCalc';

export interface RowSpeedInfo {
  baseSpeed: number;
  dynamicSpeed: number;
}

export type DividerPositionType = 'top' | 'after' | 'bottom';

export interface DividerPosition {
  type: DividerPositionType;
  /** When type is 'after', indicates the baseSpeed of the row above the divider */
  afterBase?: number;
}

export interface SlotPinPokemonInfo {
  formId: string;
  nameZh: string;
  nameEn: string;
  sprite: string;
  baseSpeed: number;
}

export interface SlotPinEntry {
  slotId: string;
  /** 1-based visual slot index (e.g. 1 -> 我方 1 / Slot 1) */
  displayIndex: number;
  color: SlotColorTheme;
  label: string;
  speed: number;
  pokemon: SlotPinPokemonInfo;
  slotState: SlotState;
  tooltip: string;
}

export interface PinDividerGroup {
  speed: number;
  position: DividerPosition;
  isMerged: boolean;
  label: string;
  entries: SlotPinEntry[];
}

/**
 * Formats EVs count (0-32) to actual EV value (0-252).
 */
export function formatEvs(evs: number): { actualEv: number; evText: string } {
  const actualEv = evs === 32 ? 252 : (evs === 0 ? 0 : evs * 8 - 4);
  return { actualEv, evText: `${actualEv} (${evs})` };
}

/**
 * Formats nature multiplier (1.1, 1.0, 0.9) to descriptive label and color class.
 */
export function formatNature(nature: number, locale: SupportedLocale = getLocale()): { natureText: string; colorClass: string } {
  const dict = t(locale);
  if (nature === 1.1) {
    return { natureText: dict.drawer.naturePositive, colorClass: 'text-red-400 font-bold' };
  }
  if (nature === 0.9) {
    return { natureText: dict.drawer.natureNegative, colorClass: 'text-blue-400 font-bold' };
  }
  return { natureText: dict.drawer.natureNeutral, colorClass: 'text-gray-300' };
}

/**
 * Formats combat buffs/status of a slot into a string.
 */
export function formatSlotBuffs(slot: SlotState, locale: SupportedLocale = getLocale()): string {
  const dict = t(locale);
  const isEn = locale === 'en';
  const buffs: string[] = [];
  if (slot.isTailwind) buffs.push(dict.pinDivider.tailwindShort);
  if (slot.isScarf) buffs.push(dict.pinDivider.scarfShort);
  if (slot.isAbilityBoost) {
    if (slot.abilityMultiplier === 1.5) {
      buffs.push(isEn ? 'Ability (×1.5)' : '特性 (×1.5)');
    } else {
      buffs.push(dict.pinDivider.abilityBoostShort);
    }
  }
  if (slot.isParalyzed) buffs.push(dict.pinDivider.paralyzedShort);
  return buffs.length > 0 ? buffs.join(' ') : dict.pinDivider.normalStatus;
}

/**
 * Normalizes Pokemon info from a SlotState with fallbacks.
 */
export function getSlotPokemonInfo(
  slot: SlotState,
  defaultZh: string,
  defaultEn: string
): SlotPinPokemonInfo {
  return {
    formId: slot.pokemon?.formId ?? '',
    nameZh: slot.pokemon?.nameZh ?? defaultZh,
    nameEn: slot.pokemon?.nameEn ?? defaultEn,
    sprite: (slot.pokemon?.sprite && slot.pokemon.sprite.trim() !== '') ? slot.pokemon.sprite : DEFAULT_SUBSTITUTE_SPRITE,
    baseSpeed: slot.pokemon?.baseSpeed ?? slot.baseSpeed ?? 100
  };
}

/**
 * Calculates where the divider should be placed given rows sorted descending by base/speed.
 * Everything ABOVE the divider has dynamicSpeed >= playerSpeed (faster or tied).
 * Everything BELOW the divider has dynamicSpeed < playerSpeed (slower).
 * When dynamicSpeed === playerSpeed (tie), the divider is placed BELOW the tied row (同速時在同速種族值下方).
 */
export function findDividerPosition(rows: RowSpeedInfo[], playerSpeed: number): DividerPosition {
  if (rows.length === 0) {
    return { type: 'top' };
  }

  // If player speed is strictly greater than the fastest row, it goes at the very top (0 rows outspeed/tie)
  if (playerSpeed > rows[0].dynamicSpeed) {
    return { type: 'top' };
  }

  // If player speed is less than or equal to the slowest row, it goes below the last row (bottom)
  if (playerSpeed <= rows[rows.length - 1].dynamicSpeed) {
    return { type: 'bottom' };
  }

  // Find first row where dynamicSpeed is strictly less than playerSpeed.
  // Rows before i have dynamicSpeed >= playerSpeed (either faster or tied).
  // The divider is placed after rows[i-1].
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].dynamicSpeed < playerSpeed) {
      return {
        type: 'after',
        afterBase: rows[i - 1].baseSpeed
      };
    }
  }

  return { type: 'bottom' };
}

/**
 * Formats a SlotState into a descriptive tooltip string.
 */
export function formatSlotTooltip(slot: SlotState, label: string, realSpeed: number, locale: SupportedLocale = getLocale()): string {
  const dict = t(locale);
  const isEn = locale === 'en';
  const { actualEv } = formatEvs(slot.evs);
  const { natureText } = formatNature(slot.nature, locale);
  const stageText = slot.stages !== 0 ? `${dict.pinDivider.stageLabel}: ${slot.stages > 0 ? '+' : ''}${slot.stages}` : null;
  const buffStr = formatSlotBuffs(slot, locale);
  const stageStr = stageText ? ` | ${stageText}` : '';
  const pokeName = slot.pokemon
    ? (isEn ? `${slot.pokemon.nameEn} (${slot.pokemon.nameZh})` : `${slot.pokemon.nameZh} (${slot.pokemon.nameEn})`)
    : label;
  const baseSpeed = slot.pokemon?.baseSpeed ?? slot.baseSpeed ?? 100;
  const baseLabel = isEn ? 'Base' : '種族';
  const evLabel = isEn ? 'EVs' : '努力值';
  const natureLabel = isEn ? 'Nature' : '性格';
  const statusLabel = isEn ? 'Status' : '狀態';

  return `${pokeName} (${baseLabel} ${baseSpeed})
${dict.pinDivider.speedLabel(realSpeed)}
${evLabel}: ${actualEv} (${slot.evs}) | ${natureLabel}: ${natureText}${stageStr}
${statusLabel}: ${buffStr}`;
}

/**
 * Calculates pin divider groups for an arbitrary number of comparison slots.
 * Slots with identical speed and divider position are automatically merged into a group.
 * Results are sorted descending by speed (fastest divider at top).
 */
export function calcPinDividers(
  rows: RowSpeedInfo[],
  comparisonSlots: readonly ComparisonSlot[],
  locale: SupportedLocale = getLocale()
): PinDividerGroup[] {
  const isEn = locale === 'en';
  const groupMap = new Map<string, PinDividerGroup>();

  comparisonSlots.forEach((slot, index) => {
    if (slot.baseSpeed === undefined) return;

    const displayIndex = index + 1;
    const defaultZh = `我方 ${displayIndex}`;
    const defaultEn = `Slot ${displayIndex}`;
    const fallbackLabel = isEn ? defaultEn : defaultZh;

    const speed = calcFinalSpeed(slot.baseSpeed, slot);
    const position = findDividerPosition(rows, speed);
    const poke = getSlotPokemonInfo(slot, defaultZh, defaultEn);
    const entryLabel = isEn ? poke.nameEn : poke.nameZh;

    const entry: SlotPinEntry = {
      slotId: slot.id,
      displayIndex,
      color: slot.color,
      label: entryLabel,
      speed,
      pokemon: poke,
      slotState: slot,
      tooltip: formatSlotTooltip(slot, fallbackLabel, speed, locale),
    };

    const groupKey = `${speed}|${position.type}|${position.afterBase ?? ''}`;
    const existing = groupMap.get(groupKey);
    if (existing) {
      existing.entries.push(entry);
      existing.isMerged = existing.entries.length > 1;
      existing.label = existing.entries.map(e => e.label).join(' & ');
    } else {
      groupMap.set(groupKey, {
        speed,
        position,
        isMerged: false,
        label: entryLabel,
        entries: [entry],
      });
    }
  });

  return Array.from(groupMap.values()).sort((a, b) => b.speed - a.speed);
}
