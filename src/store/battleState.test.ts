import { describe, it, expect, vi, beforeEach } from 'vitest';
import { battleStore, createDefaultSlot } from './battleState';
import { AppConfig } from '../config/appConfig';

describe('battleState Store', () => {
  beforeEach(() => {
    battleStore.reset();
  });

  it('initializes with default state matching AppConfig and 1 comparison slot', () => {
    const state = battleStore.get();
    expect(state.rankingMode).toBe('single');
    expect(state.enemy.evs).toBe(AppConfig.battle.defaultEvs);
    expect(state.enemy.nature).toBe(AppConfig.battle.defaultNature);
    expect(state.comparisonSlots.length).toBe(AppConfig.battle.defaultComparisonSlotCount);
    expect(state.highlightedBaseSpeed).toBeNull();
  });

  it('updates state and notifies listeners', async () => {
    const listener = vi.fn();
    const unsubscribe = battleStore.subscribe(listener);

    battleStore.updateEnemySlot(enemy => {
      enemy.evs = 0;
    });

    // State is updated synchronously
    expect(battleStore.get().enemy.evs).toBe(0);

    // Notification is batched via rAF; flush it
    await new Promise(resolve => requestAnimationFrame(resolve));

    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('can unsubscribe successfully', async () => {
    const listener = vi.fn();
    const unsubscribe = battleStore.subscribe(listener);
    unsubscribe();

    battleStore.updateEnemySlot(enemy => {
      enemy.evs = 12;
    });

    await new Promise(resolve => requestAnimationFrame(resolve));

    expect(listener).not.toHaveBeenCalled();
  });

  it('creates default slot with default values or custom overrides', () => {
    const defaultSlot = createDefaultSlot();
    expect(defaultSlot.evs).toBe(AppConfig.battle.defaultEvs);
    expect(defaultSlot.nature).toBe(AppConfig.battle.defaultNature);
    expect(defaultSlot.stages).toBe(0);
    expect(defaultSlot.isScarf).toBe(false);

    const customSlot = createDefaultSlot({ evs: 0, isScarf: true });
    expect(customSlot.evs).toBe(0);
    expect(customSlot.isScarf).toBe(true);
    expect(customSlot.nature).toBe(1.1);
  });

  it('allows adding unlimited comparison slots with unique IDs and distinct colors beyond 8 presets', () => {
    for (let i = 0; i < 11; i++) {
      battleStore.addComparisonSlot();
    }
    const slots = battleStore.get().comparisonSlots;
    expect(slots.length).toBe(12);

    const ids = new Set(slots.map(s => s.id));
    expect(ids.size).toBe(12);

    // First 8 use unique preset colors; 9th+ generate procedural HSL colors
    const colorIds = new Set(slots.map(s => s.color.id));
    expect(colorIds.size).toBe(12);
  });

  it('enforces minimum 1 comparison slot and preserves remaining slot colors when deleting middle slot (Scheme 1)', () => {
    const slot1 = battleStore.get().comparisonSlots[0];
    // Cannot remove when only 1 slot remains
    expect(battleStore.removeComparisonSlot(slot1.id)).toBe(false);
    expect(battleStore.get().comparisonSlots.length).toBe(1);

    const slot2 = battleStore.addComparisonSlot();
    const slot3 = battleStore.addComparisonSlot();
    const slot3ColorId = slot3.color.id;

    // Delete middle slot (slot2)
    expect(battleStore.removeComparisonSlot(slot2.id)).toBe(true);
    const remaining = battleStore.get().comparisonSlots;
    expect(remaining.length).toBe(2);
    expect(remaining[0].id).toBe(slot1.id);
    expect(remaining[1].id).toBe(slot3.id);
    // Slot 3 retains its original assigned color
    expect(remaining[1].color.id).toBe(slot3ColorId);

    // Adding a new slot reuses the now-unused color of slot2
    const slot4 = battleStore.addComparisonSlot();
    expect(slot4.color.id).toBe(slot2.color.id);
  });

  it('toggles and clears manual row highlight', () => {
    expect(battleStore.get().highlightedBaseSpeed).toBeNull();

    battleStore.toggleRowHighlight(100);
    expect(battleStore.get().highlightedBaseSpeed).toBe(100);

    // Clicking another row switches anchor
    battleStore.toggleRowHighlight(120);
    expect(battleStore.get().highlightedBaseSpeed).toBe(120);

    // Clicking the same row again cancels highlight
    battleStore.toggleRowHighlight(120);
    expect(battleStore.get().highlightedBaseSpeed).toBeNull();

    battleStore.toggleRowHighlight(90);
    battleStore.clearRowHighlight();
    expect(battleStore.get().highlightedBaseSpeed).toBeNull();
  });

  it('switches rankingMode without affecting comparison slots', () => {
    battleStore.addComparisonSlot({ baseSpeed: 110 });
    expect(battleStore.get().comparisonSlots.length).toBe(2);

    battleStore.setRankingMode('double');
    expect(battleStore.get().rankingMode).toBe('double');
    expect(battleStore.get().comparisonSlots.length).toBe(2);

    battleStore.setRankingMode('single');
    expect(battleStore.get().rankingMode).toBe('single');
    expect(battleStore.get().comparisonSlots.length).toBe(2);
  });
});
