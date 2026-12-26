import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderDrawer, updateDrawerBounds } from './Drawer';
import { battleStore } from '../store/battleState';
import { setLocale } from '../i18n';

describe('Drawer Component (Dynamic Comparison Slots)', () => {
  let container: HTMLElement;
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    setLocale('zh-TW');
    battleStore.reset();
    cleanup = renderDrawer(container);
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    container.remove();
    vi.useRealTimers();
  });

  it('renders Layout A header: [Close, Add Slot] on left, [Battle Settings] on right, without mode badge', () => {
    expect(container.querySelector('#drawer-mode-badge')).toBeNull();
    const closeBtn = container.querySelector('#close-drawer');
    const addBtn = container.querySelector('#add-slot-btn');
    const title = container.querySelector('#drawer-title-text');

    expect(closeBtn).toBeTruthy();
    expect(addBtn).toBeTruthy();
    expect(title?.textContent).toBe('對戰設定');

    // Verify DOM order: close -> add -> title
    const header = closeBtn!.closest('div')!.parentElement!;
    const allElements = Array.from(header.querySelectorAll('#close-drawer, #add-slot-btn, #drawer-title-text'));
    expect(allElements.map(el => el.id)).toEqual(['close-drawer', 'add-slot-btn', 'drawer-title-text']);
  });

  it('starts with 1 comparison slot whose remove button is dimmed and disabled', () => {
    const cards = container.querySelectorAll<HTMLElement>('[data-slot-kind="comparison"]');
    expect(cards.length).toBe(1);
    expect(cards[0].querySelector('[data-role="slot-title"]')?.textContent).toBe('我方 1');

    const removeBtn = cards[0].querySelector<HTMLButtonElement>('[data-action="remove-slot"]')!;
    expect(removeBtn.disabled).toBe(true);
    expect(removeBtn.classList.contains('opacity-30')).toBe(true);

    // Clicking disabled remove button does not remove the slot
    removeBtn.click();
    expect(battleStore.get().comparisonSlots.length).toBe(1);
  });

  it('adds unlimited comparison slots and applies Scheme 1 re-index while keeping colors on middle deletion', () => {
    const addBtn = container.querySelector<HTMLButtonElement>('#add-slot-btn')!;
    addBtn.click();
    addBtn.click();

    let cards = container.querySelectorAll<HTMLElement>('[data-slot-kind="comparison"]');
    expect(cards.length).toBe(3);
    expect(Array.from(cards).map(c => c.querySelector('[data-role="slot-title"]')?.textContent)).toEqual([
      '我方 1',
      '我方 2',
      '我方 3',
    ]);

    const slot3Id = cards[2].dataset.slotId!;
    const slot3StyleBefore = cards[2].getAttribute('style');

    // Delete middle slot (我方 2)
    const middleRemoveBtn = cards[1].querySelector<HTMLButtonElement>('[data-action="remove-slot"]')!;
    expect(middleRemoveBtn.disabled).toBe(false);
    middleRemoveBtn.click();

    cards = container.querySelectorAll<HTMLElement>('[data-slot-kind="comparison"]');
    expect(cards.length).toBe(2);
    expect(Array.from(cards).map(c => c.querySelector('[data-role="slot-title"]')?.textContent)).toEqual([
      '我方 1',
      '我方 2',
    ]);
    // Original slot 3 card keeps its exact DOM identity & color style
    expect(cards[1].dataset.slotId).toBe(slot3Id);
    expect(cards[1].getAttribute('style')).toBe(slot3StyleBefore);
  });

  it('keeps clear-pokemon action independent from remove-slot and preserves EVs/nature', async () => {
    const slotId = battleStore.get().comparisonSlots[0].id;
    battleStore.updateComparisonSlot(slotId, s => {
      s.evs = 12;
      s.nature = 1.0;
      s.isScarf = true;
      s.baseSpeed = 100;
      s.pokemon = {
        id: 151,
        formId: 'mew',
        nameZh: '夢幻',
        nameEn: 'Mew',
        baseSpeed: 100,
        sprite: 'mew.png',
        usageRankSingle: 1,
        usageRankDouble: 1,
      };
    });
    await new Promise(resolve => requestAnimationFrame(resolve));

    const card = container.querySelector<HTMLElement>(`[data-slot-id="${slotId}"]`)!;
    const clearBtn = card.querySelector<HTMLButtonElement>('[data-action="clear-pokemon"]')!;
    clearBtn.click();

    const updated = battleStore.get().comparisonSlots[0];
    expect(updated.pokemon).toBeNull();
    expect(updated.baseSpeed).toBeUndefined();
    // Preserves slot settings and slot itself
    expect(battleStore.get().comparisonSlots.length).toBe(1);
    expect(updated.evs).toBe(12);
    expect(updated.nature).toBe(1.0);
    expect(updated.isScarf).toBe(true);
  });

  it('updates slot titles and header labels when locale switches to en', () => {
    const addBtn = container.querySelector<HTMLButtonElement>('#add-slot-btn')!;
    addBtn.click();

    setLocale('en');

    expect(container.querySelector('#drawer-title-text')?.textContent).toBe('Battle Settings');
    expect(container.querySelector('#add-slot-btn-text')?.textContent).toBe('Add Slot');
    expect(container.querySelector('#close-drawer-text')?.textContent).toBe('Close');

    const titles = Array.from(container.querySelectorAll('[data-slot-kind="comparison"] [data-role="slot-title"]'))
      .map(el => el.textContent);
    expect(titles).toEqual(['Slot 1', 'Slot 2']);
  });

  it('cancels pending search debounce when input is cleared before timer fires', () => {
    vi.useFakeTimers();
    const card = container.querySelector<HTMLElement>('[data-slot-kind="comparison"]')!;
    const input = card.querySelector<HTMLInputElement>('[data-role="search-input"]')!;
    const dropdown = card.querySelector<HTMLElement>('[data-role="search-dropdown"]')!;

    input.value = '100';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(80);

    // Clear input before 150ms debounce completes
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    vi.advanceTimersByTime(200);

    expect(dropdown.classList.contains('hidden')).toBe(true);
  });

  it('applies compact header class when drawer width is below 380px', () => {
    Object.defineProperty(window, 'innerWidth', { value: 360, writable: true, configurable: true });
    updateDrawerBounds();
    const drawer = container.querySelector('#settings-drawer')!;
    expect(drawer.classList.contains('drawer-compact-header')).toBe(true);
  });
});
