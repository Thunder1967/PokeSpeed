import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderSpeedTable } from './SpeedTable';
import { SpeedTableData } from '../types/pokemon';
import { battleStore } from '../store/battleState';
import { setLocale } from '../i18n';

describe('SpeedTable Component', () => {
  let container: HTMLDivElement;
  let activeCleanups: Array<() => void> = [];
  const mountTable = (data: SpeedTableData, mode: 'single' | 'double') => {
    const fn = renderSpeedTable(container, data, mode);
    activeCleanups.push(fn);
    return fn;
  };
  const mockData: SpeedTableData = {
    120: [
      {
        id: 3,
        formId: 'fast',
        nameZh: '高速測試',
        nameEn: 'Fast',
        baseSpeed: 120,
        sprite: 'fast.png',
        usageRankSingle: 1,
        usageRankDouble: 2
      }
    ],
    100: [
      {
        id: 1,
        formId: 'test',
        nameZh: '測試',
        nameEn: 'Test',
        baseSpeed: 100,
        sprite: 'test.png',
        usageRankSingle: 2,
        usageRankDouble: 1
      }
    ],
    80: [
      {
        id: 2,
        formId: 'slow',
        nameZh: '低速測試',
        nameEn: 'Slow',
        baseSpeed: 80,
        sprite: 'slow.png',
        usageRankSingle: 3,
        usageRankDouble: 3
      }
    ]
  };

  beforeEach(() => {
    container = document.createElement('div');
    activeCleanups = [];
    setLocale('zh-TW');
    battleStore.reset();
  });

  afterEach(() => {
    activeCleanups.forEach(fn => fn());
    activeCleanups = [];
    vi.useRealTimers();
  });

  it('renders the core 4 sections structure', () => {
    mountTable(mockData, 'single');

    const table = container.querySelector('.speed-table-container');
    expect(table).toBeTruthy();

    const row = container.querySelector('.speed-table-row');
    expect(row).toBeTruthy();

    expect(row?.querySelector('.col-base')).toBeTruthy();
    expect(row?.querySelector('.col-sprites-container')).toBeTruthy();
    expect(row?.querySelector('.col-dynamic')).toBeTruthy();
    expect(row?.querySelector('.col-benchmarks-container')).toBeTruthy();

    const dynamicHeader = container.querySelector('.speed-table-header .col-dynamic');
    expect(dynamicHeader?.textContent?.trim()).toBe('敵方實數');
  });

  it('renders 8 benchmark columns per row', () => {
    mountTable(mockData, 'single');
    const firstRow = container.querySelector('.speed-table-row');
    const benchmarks = firstRow?.querySelectorAll('.benchmark-cell');
    expect(benchmarks?.length).toBe(8);
  });

  it('does not render pin divider when no pokemon selected', () => {
    mountTable(mockData, 'single');
    const divider = container.querySelector('.speed-pin-divider');
    expect(divider).toBeNull();
  });

  it('renders pin dividers for all active comparison slots regardless of single/double ranking mode', () => {
    const slot1 = battleStore.get().comparisonSlots[0];
    battleStore.updateComparisonSlot(slot1.id, s => {
      s.baseSpeed = 120;
      s.pokemon = mockData[120][0];
    });
    battleStore.addComparisonSlot({
      baseSpeed: 100,
      pokemon: mockData[100][0],
    });
    battleStore.addComparisonSlot({
      baseSpeed: 80,
      pokemon: mockData[80][0],
    });

    // All 3 comparison slots render even in 'single' ranking mode
    mountTable(mockData, 'single');
    expect(container.querySelectorAll('.speed-pin-divider').length).toBe(3);

    // None of the rows should be auto-highlighted by slots
    expect(container.querySelectorAll('.row-highlight-above, .row-highlight-anchor').length).toBe(0);

    // Switching to 'double' ranking mode keeps all 3 dividers intact
    mountTable(mockData, 'double');
    expect(container.querySelectorAll('.speed-pin-divider').length).toBe(3);
  });

  it('renders merged pin divider with overflow +N badge when 4+ slots tie at the same speed', () => {
    const slot1 = battleStore.get().comparisonSlots[0];
    battleStore.updateComparisonSlot(slot1.id, s => {
      s.baseSpeed = 100;
      s.pokemon = mockData[100][0];
    });
    for (let i = 0; i < 3; i++) {
      battleStore.addComparisonSlot({
        baseSpeed: 100,
        pokemon: { ...mockData[100][0], formId: `tie-${i}`, nameZh: `同速${i}`, nameEn: `Tie${i}` }
      });
    }

    mountTable(mockData, 'single');
    const merged = container.querySelector('.speed-pin-divider.pin-merged');
    expect(merged).toBeTruthy();
    expect(merged?.getAttribute('data-pin-count')).toBe('4');
    // Shows 2 avatars + "+2" overflow badge
    expect(merged?.querySelectorAll('.pin-avatar-img').length).toBe(2);
    expect(merged?.querySelector('.pin-overflow-badge')?.textContent?.trim()).toBe('+2');
  });

  it('highlights clicked row as anchor and all rows above it (Rule A), switches on other row click, and cancels on same row click', () => {
    mountTable(mockData, 'single');

    const row120 = container.querySelector('.speed-table-row[data-base="120"]') as HTMLElement;
    const row100 = container.querySelector('.speed-table-row[data-base="100"]') as HTMLElement;
    const row80 = container.querySelector('.speed-table-row[data-base="80"]') as HTMLElement;

    // Click row 100 -> row 100 is anchor, row 120 is above, row 80 unhighlighted
    row100.click();
    expect(battleStore.get().highlightedBaseSpeed).toBe(100);
    expect(row120.classList.contains('row-highlight-above')).toBe(true);
    expect(row100.classList.contains('row-highlight-anchor')).toBe(true);
    expect(row80.classList.contains('row-highlight-above')).toBe(false);
    expect(row80.classList.contains('row-highlight-anchor')).toBe(false);

    // Click row 120 (an already-highlighted upper row) -> anchor moves to 120
    row120.click();
    expect(battleStore.get().highlightedBaseSpeed).toBe(120);
    expect(row120.classList.contains('row-highlight-anchor')).toBe(true);
    expect(row100.classList.contains('row-highlight-anchor')).toBe(false);
    expect(row100.classList.contains('row-highlight-above')).toBe(false);

    // Click row 120 again -> cancels highlight completely
    row120.click();
    expect(battleStore.get().highlightedBaseSpeed).toBeNull();
    expect(row120.classList.contains('row-highlight-anchor')).toBe(false);
  });

  it('does not trigger row highlight when clicking .more-btn', () => {
    const tenPkmnData: SpeedTableData = {
      100: Array.from({ length: 10 }, (_, i) => ({
        id: i + 1,
        formId: `p-${i + 1}`,
        nameZh: `寶可夢${i + 1}`,
        nameEn: `pkmn${i + 1}`,
        baseSpeed: 100,
        sprite: `s-${i + 1}.png`,
        usageRankSingle: i + 1,
        usageRankDouble: i + 1,
      }))
    };
    Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true, configurable: true });
    mountTable(tenPkmnData, 'single');

    const moreBtn = container.querySelector('.more-btn[data-base="100"]') as HTMLElement;
    moreBtn.click();

    expect(battleStore.get().highlightedBaseSpeed).toBeNull();
    expect(container.querySelector('.row-highlight-anchor')).toBeNull();
  });

  it('synchronizes horizontal scrolling across all benchmark containers', async () => {
    mountTable(mockData, 'single');
    const benchmarkContainers = container.querySelectorAll<HTMLElement>('.col-benchmarks-container:not(.divider-cell)');
    expect(benchmarkContainers.length).toBe(4); // header + 3 rows

    const containers = Array.from(benchmarkContainers);
    const first = containers[0];
    const targets = containers.slice(1);

    targets.forEach(el => {
      let val = 0;
      Object.defineProperty(el, 'scrollLeft', {
        get: () => val,
        set: (v) => { val = v; },
        configurable: true
      });
    });

    Object.defineProperty(first, 'scrollLeft', { value: 120, writable: true, configurable: true });
    first.dispatchEvent(new Event('scroll'));

    await new Promise(resolve => requestAnimationFrame(resolve));

    targets.forEach((el, idx) => {
      expect(el.scrollLeft, `Target ${idx} of ${targets.length}`).toBe(120);
    });
  });

  it('respects adaptive sprite limits and defers loading of hidden sprites', () => {
    const tenPkmnData: SpeedTableData = {
      100: Array.from({ length: 10 }, (_, i) => ({
        id: i + 1,
        formId: `p-${i + 1}`,
        nameZh: `寶可夢${i + 1}`,
        nameEn: `pkmn${i + 1}`,
        baseSpeed: 100,
        sprite: `s-${i + 1}.png`,
        usageRankSingle: i + 1,
        usageRankDouble: i + 1,
      }))
    };

    Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true, configurable: true });
    mountTable(tenPkmnData, 'single');

    const colSprites = container.querySelector('.col-sprites')!;
    const visibleImgs = colSprites.querySelectorAll(':scope > img.sprite-img');
    expect(visibleImgs.length).toBe(6);

    const hiddenContainer = container.querySelector('#hidden-sprites-100') as HTMLElement;
    expect(hiddenContainer).toBeTruthy();
    expect(hiddenContainer.classList.contains('is-hidden')).toBe(true);
    expect(hiddenContainer.children.length).toBe(0);

    const moreBtn = container.querySelector('.more-btn[data-base="100"]') as HTMLElement;
    expect(moreBtn).toBeTruthy();
    expect(moreBtn.textContent?.trim()).toBe('+4 更多');

    moreBtn.click();
    expect(hiddenContainer.classList.contains('is-hidden')).toBe(false);
    expect(hiddenContainer.children.length).toBe(4);
    expect(moreBtn.textContent?.trim()).toBe('收合');

    moreBtn.click();
    expect(hiddenContainer.classList.contains('is-hidden')).toBe(true);
    expect(hiddenContainer.children.length).toBe(4);
    expect(moreBtn.textContent?.trim()).toBe('+4 更多');
  });

  it('adapts to mobile viewport (< 768px) with 4 visible sprites', () => {
    const tenPkmnData: SpeedTableData = {
      100: Array.from({ length: 10 }, (_, i) => ({
        id: i + 1,
        formId: `p-${i + 1}`,
        nameZh: `寶可夢${i + 1}`,
        nameEn: `pkmn${i + 1}`,
        baseSpeed: 100,
        sprite: `s-${i + 1}.png`,
        usageRankSingle: i + 1,
        usageRankDouble: i + 1,
      }))
    };

    Object.defineProperty(window, 'innerWidth', { value: 480, writable: true, configurable: true });
    mountTable(tenPkmnData, 'single');

    const colSprites = container.querySelector('.col-sprites')!;
    const visibleImgs = colSprites.querySelectorAll(':scope > img.sprite-img');
    expect(visibleImgs.length).toBe(4);

    const moreBtn = container.querySelector('.more-btn[data-base="100"]') as HTMLElement;
    expect(moreBtn.textContent?.trim()).toBe('+6 更多');
  });

  it('renders English column headers and more button when locale is set to en', () => {
    setLocale('en');
    mountTable(mockData, 'single');

    const baseHeader = container.querySelector('.speed-table-header .col-base');
    const pokemonHeader = container.querySelector('.speed-table-header .col-sprites-container');
    const dynamicHeader = container.querySelector('.speed-table-header .col-dynamic');
    const maxPlusHeader = container.querySelector('.speed-table-header .benchmark-cell');

    expect(baseHeader?.textContent?.trim()).toBe('Base');
    expect(pokemonHeader?.textContent?.trim()).toBe('Pokémon');
    expect(dynamicHeader?.textContent?.trim()).toBe('Enemy Speed');
    expect(maxPlusHeader?.textContent?.trim()).toBe('Max+(32+)');

    setLocale('zh-TW');
  });

  it('correctly sorts unranked Pokemon (rank 0) to the end and formats tooltip with #--', () => {
    const tableDataWithUnranked: SpeedTableData = {
      100: [
        {
          id: 1,
          formId: 'unranked-poke',
          nameZh: '未上榜寶可夢',
          nameEn: 'Unranked Poke',
          baseSpeed: 100,
          sprite: 'unranked.png',
          usageRankSingle: 0,
          usageRankDouble: 0
        },
        {
          id: 2,
          formId: 'ranked-poke',
          nameZh: '上榜寶可夢',
          nameEn: 'Ranked Poke',
          baseSpeed: 100,
          sprite: 'ranked.png',
          usageRankSingle: 5,
          usageRankDouble: 5
        }
      ]
    };

    mountTable(tableDataWithUnranked, 'double');
    const imgs = container.querySelectorAll('.col-sprites img.sprite-img');
    expect(imgs.length).toBe(2);
    expect(imgs[0].getAttribute('data-form-id')).toBe('ranked-poke');
    expect(imgs[1].getAttribute('data-form-id')).toBe('unranked-poke');
    expect(imgs[1].getAttribute('title')).toContain('#--');
  });

  it('does not leak listeners or double-toggle highlight after crossing resize breakpoint', () => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true, configurable: true });
    mountTable(mockData, 'single');

    // Cross breakpoint from desktop (6) to mobile (4)
    Object.defineProperty(window, 'innerWidth', { value: 480, writable: true, configurable: true });
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(250);

    const row100 = container.querySelector('.speed-table-row[data-base="100"]') as HTMLElement;
    row100.click();
    // Must toggle once (to 100), NOT twice (back to null)
    expect(battleStore.get().highlightedBaseSpeed).toBe(100);
    expect(row100.classList.contains('row-highlight-anchor')).toBe(true);
  });

  it('skips row highlight when pointer dragged past drag threshold', () => {
    mountTable(mockData, 'single');
    const row100 = container.querySelector('.speed-table-row[data-base="100"]') as HTMLElement;

    container.dispatchEvent(new MouseEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    row100.dispatchEvent(new MouseEvent('click', { clientX: 40, clientY: 10, bubbles: true }));

    expect(battleStore.get().highlightedBaseSpeed).toBeNull();
  });
});
