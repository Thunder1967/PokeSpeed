import { BattleState, ComparisonSlot, RankingMode, SlotState } from '../types/pokemon';
import { AppConfig } from '../config/appConfig';
import { pickNextSlotColor } from '../utils/slotColors';

/**
 * Creates a default SlotState with optional overrides.
 */
export function createDefaultSlot(overrides?: Partial<SlotState>): SlotState {
  return {
    evs: AppConfig.battle.defaultEvs,
    nature: AppConfig.battle.defaultNature,
    stages: 0,
    isTailwind: false,
    isScarf: false,
    isAbilityBoost: false,
    abilityMultiplier: 1.0,
    isParalyzed: false,
    baseSpeed: undefined,
    pokemon: null,
    ...overrides
  };
}

function buildComparisonSlot(
  seq: number,
  existingSlots: readonly ComparisonSlot[] = [],
  overrides?: Partial<SlotState>
): ComparisonSlot {
  const color = pickNextSlotColor(
    existingSlots.map(s => s.color.id),
    seq
  );
  return {
    ...createDefaultSlot(overrides),
    id: `slot-${seq}`,
    color,
  };
}

function buildInitialState(): { state: BattleState; nextSeq: number } {
  let seq = 1;
  const comparisonSlots: ComparisonSlot[] = [];
  const defaultCount = Math.max(
    AppConfig.battle.minComparisonSlots,
    AppConfig.battle.defaultComparisonSlotCount
  );
  for (let i = 0; i < defaultCount; i++) {
    comparisonSlots.push(buildComparisonSlot(seq++, comparisonSlots));
  }

  return {
    state: {
      rankingMode: 'single',
      activeFormat: AppConfig.season.currentSeason,
      enemy: createDefaultSlot(),
      comparisonSlots,
      highlightedBaseSpeed: null,
    },
    nextSeq: seq,
  };
}

type Listener = (state: BattleState) => void;

class Store {
  private state: BattleState;
  private nextSlotSeq: number;
  private listeners: Listener[] = [];
  private rafPending = false;

  constructor() {
    const init = buildInitialState();
    this.state = init.state;
    this.nextSlotSeq = init.nextSeq;
  }

  get(): BattleState {
    return this.state;
  }

  set(updater: (state: BattleState) => void) {
    updater(this.state);
    this.scheduleNotify();
  }

  setRankingMode(mode: RankingMode) {
    if (this.state.rankingMode === mode) return;
    this.set(state => {
      state.rankingMode = mode;
    });
  }

  setActiveFormat(formatId: string) {
    if (this.state.activeFormat === formatId) return;
    this.set(state => {
      state.activeFormat = formatId;
    });
  }

  updateEnemySlot(updater: (slot: SlotState) => void) {
    this.set(state => {
      updater(state.enemy);
    });
  }

  addComparisonSlot(overrides?: Partial<SlotState>): ComparisonSlot {
    const newSlot = buildComparisonSlot(this.nextSlotSeq++, this.state.comparisonSlots, overrides);
    this.set(state => {
      state.comparisonSlots.push(newSlot);
    });
    return newSlot;
  }

  removeComparisonSlot(slotId: string): boolean {
    if (this.state.comparisonSlots.length <= AppConfig.battle.minComparisonSlots) {
      return false;
    }
    const idx = this.state.comparisonSlots.findIndex(s => s.id === slotId);
    if (idx === -1) return false;
    this.set(state => {
      state.comparisonSlots.splice(idx, 1);
    });
    return true;
  }

  updateComparisonSlot(slotId: string, updater: (slot: ComparisonSlot) => void): boolean {
    const target = this.state.comparisonSlots.find(s => s.id === slotId);
    if (!target) return false;
    this.set(state => {
      const slot = state.comparisonSlots.find(s => s.id === slotId);
      if (slot) updater(slot);
    });
    return true;
  }

  toggleRowHighlight(baseSpeed: number) {
    this.set(state => {
      state.highlightedBaseSpeed = state.highlightedBaseSpeed === baseSpeed ? null : baseSpeed;
    });
  }

  clearRowHighlight() {
    if (this.state.highlightedBaseSpeed === null) return;
    this.set(state => {
      state.highlightedBaseSpeed = null;
    });
  }

  /** Resets store to fresh initial state (primarily for unit tests). */
  reset() {
    const init = buildInitialState();
    this.state = init.state;
    this.nextSlotSeq = init.nextSeq;
    this.scheduleNotify();
  }

  subscribe(listener: Listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Batches notifications via requestAnimationFrame so multiple rapid set()
   * calls (e.g. slider drag) only trigger subscribers once per frame.
   */
  private scheduleNotify() {
    if (this.rafPending) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      for (const l of this.listeners) {
        l(this.state);
      }
    });
  }
}

export const battleStore = new Store();
