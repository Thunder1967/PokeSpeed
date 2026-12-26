import { SpeedTableData, PokemonSpeedData, RankingMode } from '../types/pokemon';
import { calcBaseSpeedLv50, calcFinalSpeed } from '../utils/speedCalc';
import { battleStore } from '../store/battleState';
import { calcPinDividers, RowSpeedInfo, PinDividerGroup } from '../utils/pinDividerCalc';
import { createPinDividerHTML, hidePinTooltip } from './PinDivider';
import { AppConfig, DEFAULT_SUBSTITUTE_SPRITE, getAdaptiveSpriteLimit } from '../config/appConfig';
import { escapeHtml, sanitizeUrl } from '../utils/security';
import { t, getLocale, getPokemonDisplayNames, SupportedLocale, TranslationSchema } from '../i18n';
import '../styles/table.css';

/** Benchmark speed multipliers */
const SCARF_MULTIPLIER = 1.5;
const MINUS_1_STAGE_MULTIPLIER = 2 / 3;

/** UI Interaction timer constants (ms) */
const SCROLL_RESET_DELAY_MS = 400;
const RESIZE_DEBOUNCE_MS = 200;
const SPRITE_GLOW_DURATION_MS = 2500;
/** Max pointer movement (px) between pointerdown and click to count as an intentional row tap */
const CLICK_DRAG_THRESHOLD_PX = 6;

/** Persists horizontal scroll position across table re-renders (e.g. mode/season switch). */
let lastBenchmarkScrollLeft = 0;
/** Shared between renderSpeedTable (populates) and focusAndHighlightPokemon (reads) — must be module-level. */
let activeHiddenPokemonsMap = new Map<number, PokemonSpeedData[]>();

function renderSpriteImg(
  p: PokemonSpeedData,
  locale: SupportedLocale = getLocale(),
  dict: TranslationSchema = t(locale)
): string {
  const safeSprite = sanitizeUrl(p.sprite, DEFAULT_SUBSTITUTE_SPRITE);
  const { primary, secondary } = getPokemonDisplayNames(p, locale);
  const safePrimary = escapeHtml(primary);
  const safeSecondary = escapeHtml(secondary);
  const safeFormId = escapeHtml(p.formId);

  const singleRankStr = p.usageRankSingle > 0 ? `#${p.usageRankSingle}` : '#--';
  const doubleRankStr = p.usageRankDouble > 0 ? `#${p.usageRankDouble}` : '#--';

  return `
    <img src="${safeSprite}" alt="${safePrimary}" width="48" height="48"
         title="${safePrimary} (${safeSecondary})\n${dict.table.rankTooltipSingles}: ${singleRankStr}\n${dict.table.rankTooltipDoubles}: ${doubleRankStr}" 
         class="sprite-img" data-form-id="${safeFormId}"
         loading="${AppConfig.table.sprites.loadingStrategy}" decoding="async" />
  `.trim();
}

interface RowBenchmarkValues {
  max: number;
  neu: number;
  zero: number;
  neg: number;
  mScarf: number;
  nScarf: number;
  mMinus1: number;
  nMinus1: number;
}

function calcRowBenchmarkValues(base: number): RowBenchmarkValues {
  const max = calcBaseSpeedLv50(base, 32, 1.1);
  const neu = calcBaseSpeedLv50(base, 32, 1.0);
  const zero = calcBaseSpeedLv50(base, 0, 1.0);
  const neg = calcBaseSpeedLv50(base, 0, 0.9);
  return {
    max,
    neu,
    zero,
    neg,
    mScarf: Math.floor(max * SCARF_MULTIPLIER),
    nScarf: Math.floor(neu * SCARF_MULTIPLIER),
    mMinus1: Math.floor(max * MINUS_1_STAGE_MULTIPLIER),
    nMinus1: Math.floor(neu * MINUS_1_STAGE_MULTIPLIER)
  };
}

function renderBenchmarkCells(bench: RowBenchmarkValues): string {
  return `
    <div class="benchmark-cell font-bold text-gray-200">${bench.max}</div>
    <div class="benchmark-cell">${bench.neu}</div>
    <div class="benchmark-cell">${bench.zero}</div>
    <div class="benchmark-cell">${bench.neg}</div>
    <div class="benchmark-cell text-purple-400">${bench.mScarf}</div>
    <div class="benchmark-cell text-purple-400">${bench.nScarf}</div>
    <div class="benchmark-cell text-orange-400">${bench.mMinus1}</div>
    <div class="benchmark-cell text-orange-400">${bench.nMinus1}</div>
  `;
}

function insertPinDividerElement(container: HTMLElement, dividerEl: HTMLElement, position: PinDividerGroup['position']) {
  if (position.type === 'top') {
    const firstRow = container.querySelector('.speed-table-row');
    if (firstRow) {
      container.insertBefore(dividerEl, firstRow);
    } else {
      container.appendChild(dividerEl);
    }
  } else if (position.type === 'bottom') {
    container.appendChild(dividerEl);
  } else if (position.type === 'after' && position.afterBase !== undefined) {
    const targetRow = container.querySelector(`.speed-table-row[data-base="${position.afterBase}"]`);
    if (targetRow) {
      let insertAfterNode: Element = targetRow;
      while (
        insertAfterNode.nextElementSibling &&
        insertAfterNode.nextElementSibling.classList.contains('speed-pin-divider')
      ) {
        insertAfterNode = insertAfterNode.nextElementSibling;
      }
      insertAfterNode.after(dividerEl);
    }
  }
}

function buildPinDividerKey(groups: PinDividerGroup[], locale: SupportedLocale): string {
  return `${locale};` + groups.map(group => {
    const entriesKey = group.entries.map(e => {
      const s = e.slotState;
      return `${e.slotId}:${e.displayIndex}:${e.color.id}:${e.pokemon.formId}:${s.evs}:${s.nature}:${s.stages}:${s.isTailwind ? 1 : 0}:${s.isScarf ? 1 : 0}:${s.isAbilityBoost ? s.abilityMultiplier : 0}:${s.isParalyzed ? 1 : 0}`;
    }).join(',');
    return `${group.speed}|${group.position.type}|${group.position.afterBase ?? ''}|${group.isMerged}|${entriesKey}`;
  }).join(';');
}

export function renderSpeedTable(
  container: HTMLElement,
  data: SpeedTableData,
  mode: RankingMode
) {
  /** Tracks the serialized key of the last rendered pin dividers for diffing within this table instance. */
  let lastPinDividerKey = '';
  const limit = getAdaptiveSpriteLimit();
  activeHiddenPokemonsMap.clear();

  // Sort base speeds descending
  const baseSpeeds = Object.keys(data)
    .map(Number)
    .sort((a, b) => b - a);

  const currentLocale = getLocale();
  const dict = t(currentLocale);

  let html = `
    <div class="speed-table-container">
      <div class="speed-table-header">
        <div class="col-base">${dict.table.colBase}</div>
        <div class="col-sprites-container">${dict.table.colPokemon}</div>
        <div class="col-dynamic">${dict.table.colDynamic}</div>
        <div class="col-benchmarks-container">
          <div class="col-benchmarks">
            <div class="benchmark-cell header">${dict.table.colMaxPlus}</div>
            <div class="benchmark-cell header">${dict.table.colMax}</div>
            <div class="benchmark-cell header">${dict.table.colZero}</div>
            <div class="benchmark-cell header">${dict.table.colMin}</div>
            <div class="benchmark-cell header">${dict.table.colMaxScarf}</div>
            <div class="benchmark-cell header">${dict.table.colNeuScarf}</div>
            <div class="benchmark-cell header">${dict.table.colMaxMinus1}</div>
            <div class="benchmark-cell header">${dict.table.colNeuMinus1}</div>
          </div>
        </div>
      </div>
  `;

  for (const base of baseSpeeds) {
    const pokemons = data[base];

    // Sort by usage rank (unranked = 0 pushed to end using rawRank || Infinity)
    pokemons.sort((a, b) => {
      const rawRankA = mode === 'single' ? a.usageRankSingle : a.usageRankDouble;
      const rawRankB = mode === 'single' ? b.usageRankSingle : b.usageRankDouble;
      const rankA = rawRankA || Infinity;
      const rankB = rawRankB || Infinity;
      if (rankA !== rankB) return rankA - rankB;
      return a.id - b.id;
    });

    const visiblePokemons = pokemons.slice(0, limit);
    const hiddenPokemons = pokemons.slice(limit);
    if (hiddenPokemons.length > 0) {
      activeHiddenPokemonsMap.set(base, hiddenPokemons);
    }

    // Calculate benchmarks
    const bench = calcRowBenchmarkValues(base);

    html += `
      <div class="speed-table-row" data-base="${base}">
        <div class="col-base">${base}</div>
        <div class="col-sprites-container">
          <div class="col-sprites" data-base="${base}">
            ${visiblePokemons.map(p => renderSpriteImg(p, currentLocale, dict)).join('')}
            ${hiddenPokemons.length > 0 ? `
              <div class="hidden-sprites is-hidden" id="hidden-sprites-${base}"></div>
            ` : ''}
          </div>
          ${hiddenPokemons.length > 0 ? `
            <button type="button" class="more-btn" data-base="${base}" data-count="${hiddenPokemons.length}">
              ${dict.common.morePokemon(hiddenPokemons.length)}
            </button>
          ` : ''}
        </div>
        <div class="col-dynamic" id="dynamic-${base}">--</div>
        <div class="col-benchmarks-container">
          <div class="col-benchmarks">
            ${renderBenchmarkCells(bench)}
          </div>
        </div>
      </div>
    `;
  }

  html += `</div>`;
  container.innerHTML = html;

  const rows = container.querySelectorAll('.speed-table-row');
  const tableContainer = container.querySelector('.speed-table-container') as HTMLElement;

  // Synchronized horizontal scrolling for Section 4: Benchmarks
  const benchmarkContainers = container.querySelectorAll<HTMLElement>(
    '.col-benchmarks-container:not(.divider-cell)'
  );
  let isSyncingScroll = false;
  let scrollTimeout: any = null;

  // Restore previous scrollLeft if table was re-rendered (e.g. mode switch)
  if (lastBenchmarkScrollLeft > 0) {
    benchmarkContainers.forEach(el => {
      el.scrollLeft = lastBenchmarkScrollLeft;
    });
  }

  const headerBenchmarkContainer = container.querySelector<HTMLElement>(
    '.speed-table-header .col-benchmarks-container'
  );

  const handleBenchmarkScroll = (event: Event) => {
    const sourceEl = event.currentTarget as HTMLElement;
    if (!sourceEl || isSyncingScroll) return;

    isSyncingScroll = true;
    const newScrollLeft = sourceEl.scrollLeft;
    lastBenchmarkScrollLeft = newScrollLeft;

    if (headerBenchmarkContainer) {
      headerBenchmarkContainer.classList.add('is-scrolling');
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        headerBenchmarkContainer.classList.remove('is-scrolling');
      }, SCROLL_RESET_DELAY_MS);
    }

    // Batch scrollLeft writes inside rAF to avoid layout thrashing
    requestAnimationFrame(() => {
      benchmarkContainers.forEach(targetEl => {
        if (targetEl !== sourceEl && targetEl.scrollLeft !== newScrollLeft) {
          targetEl.scrollLeft = newScrollLeft;
        }
      });
      isSyncingScroll = false;
    });
  };

  benchmarkContainers.forEach(el => {
    el.addEventListener('scroll', handleBenchmarkScroll, { passive: true });
  });

  type RowHighlightState = '' | 'row-highlight-above' | 'row-highlight-anchor';

  interface CachedRow {
    row: HTMLElement;
    base: number;
    dynamicEl: HTMLElement;
    currentHighlight: RowHighlightState;
    currentSpeed: number;
  }

  const cachedRows: CachedRow[] = [];
  rows.forEach(rowEl => {
    const row = rowEl as HTMLElement;
    const base = parseInt(row.dataset.base!, 10);
    const dynamicEl = row.querySelector(`#dynamic-${base}`) as HTMLElement | null;
    if (dynamicEl) {
      cachedRows.push({
        row,
        base,
        dynamicEl,
        currentHighlight: '',
        currentSpeed: -1,
      });
    }
  });

  // Add store listener to update dynamic column, manual row highlight & pin dividers
  const updateDynamicColumn = () => {
    const state = battleStore.get();
    const enemy = state.enemy;
    const highlightedBase = state.highlightedBaseSpeed;
    const rowSpeedInfos: RowSpeedInfo[] = [];

    for (let i = 0; i < cachedRows.length; i++) {
      const item = cachedRows[i];
      const enemySpeed = calcFinalSpeed(item.base, enemy);

      if (item.currentSpeed !== enemySpeed) {
        item.dynamicEl.textContent = enemySpeed.toString();
        item.currentSpeed = enemySpeed;
      }
      rowSpeedInfos.push({ baseSpeed: item.base, dynamicSpeed: enemySpeed });

      // Rule A: highlight clicked anchor row + all rows above it (baseSpeed >= highlightedBase)
      let targetHighlight: RowHighlightState = '';
      if (highlightedBase !== null) {
        if (item.base === highlightedBase) {
          targetHighlight = 'row-highlight-anchor';
        } else if (item.base > highlightedBase) {
          targetHighlight = 'row-highlight-above';
        }
      }

      if (item.currentHighlight !== targetHighlight) {
        if (item.currentHighlight) {
          item.row.classList.remove(item.currentHighlight);
        }
        if (targetHighlight) {
          item.row.classList.add(targetHighlight);
        }
        item.currentHighlight = targetHighlight;
      }
    }

    // Update Speed Watershed Pin Dividers (decoupled from Singles/Doubles ranking mode)
    if (tableContainer) {
      const locale = getLocale();
      const sortedPins = calcPinDividers(
        rowSpeedInfos,
        state.comparisonSlots,
        locale
      );

      const pinKey = buildPinDividerKey(sortedPins, locale);

      // Only rebuild pin divider DOM when the layout or slot details actually changed
      if (pinKey !== lastPinDividerKey) {
        lastPinDividerKey = pinKey;

        // Clear any pinned/active floating tooltip before detaching old pin badges
        hidePinTooltip();

        // Remove previous pin dividers
        tableContainer.querySelectorAll('.speed-pin-divider').forEach(el => el.remove());

        sortedPins.forEach(group => {
          const dividerHtml = createPinDividerHTML(group);
          const tempDiv = document.createElement('div');
          tempDiv.innerHTML = dividerHtml.trim();
          const dividerEl = tempDiv.firstElementChild as HTMLElement;
          if (!dividerEl) return;

          insertPinDividerElement(tableContainer, dividerEl, group.position);
        });
      }
    }
  };

  // Lazy population helper for deferred hidden sprites
  const populateHiddenSprites = (base: number | string) => {
    const hiddenContainer = container.querySelector(`#hidden-sprites-${base}`);
    if (hiddenContainer && hiddenContainer.children.length === 0) {
      const list = activeHiddenPokemonsMap.get(Number(base)) || [];
      hiddenContainer.innerHTML = list.map(p => renderSpriteImg(p, currentLocale, dict)).join('');
    }
  };

  // Track pointerdown coordinates to avoid triggering row highlight during horizontal drag/scroll
  let pointerDownPos: { x: number; y: number } | null = null;
  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };
  container.addEventListener('pointerdown', onPointerDown, { passive: true });

  // Click listener for .more-btn expansion and manual row highlighting
  const onTableClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement;

    const btn = target.closest('.more-btn') as HTMLElement | null;
    if (btn) {
      e.stopPropagation();
      const base = btn.dataset.base;
      const count = btn.dataset.count;
      const row = container.querySelector(`.speed-table-row[data-base="${base}"]`);
      const hiddenContainer = container.querySelector(`#hidden-sprites-${base}`);
      if (row && hiddenContainer) {
        const isHidden = hiddenContainer.classList.contains('is-hidden');
        if (isHidden) {
          populateHiddenSprites(base!);
          hiddenContainer.classList.remove('is-hidden');
          row.classList.add('is-expanded');
          btn.classList.add('expanded');
          btn.textContent = t().common.collapse;
        } else {
          hiddenContainer.classList.add('is-hidden');
          row.classList.remove('is-expanded');
          btn.classList.remove('expanded');
          btn.textContent = t().common.morePokemon(Number(count));
        }
      }
      return;
    }

    const row = target.closest<HTMLElement>('.speed-table-row');
    if (row && row.dataset.base) {
      if (pointerDownPos) {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        pointerDownPos = null;
        if (dist > CLICK_DRAG_THRESHOLD_PX) return;
      }
      if (typeof window !== 'undefined' && window.getSelection?.()?.toString()) {
        return;
      }
      const base = parseInt(row.dataset.base, 10);
      if (!Number.isNaN(base)) {
        battleStore.toggleRowHighlight(base);
        updateDynamicColumn();
      }
    }
  };
  container.addEventListener('click', onTableClick);

  // Resize listener to re-evaluate sprite limits if window crosses adaptive breakpoints
  const currentLimit = limit;
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  let nestedCleanup: (() => void) | null = null;

  const unsubscribe = battleStore.subscribe(updateDynamicColumn);

  const cleanupSelf = () => {
    unsubscribe();
    hidePinTooltip();
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('click', onTableClick);
    window.removeEventListener('resize', onResize);
    clearTimeout(scrollTimeout);
    clearTimeout(resizeTimer);
    benchmarkContainers.forEach(el => {
      el.removeEventListener('scroll', handleBenchmarkScroll);
    });
  };

  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const newLimit = getAdaptiveSpriteLimit();
      if (newLimit !== currentLimit) {
        cleanupSelf();
        nestedCleanup = renderSpeedTable(container, data, mode);
      }
    }, RESIZE_DEBOUNCE_MS);
  };
  window.addEventListener('resize', onResize);

  updateDynamicColumn(); // Initial calculation

  return function cleanup() {
    if (nestedCleanup) {
      nestedCleanup();
      nestedCleanup = null;
    } else {
      cleanupSelf();
    }
  };
}

/**
 * Smoothly scrolls to a Pokemon row, expands the row if hidden, vertically centers the row in viewport,
 * and highlights the target sprite
 */
export function focusAndHighlightPokemon(formId: string, baseSpeed: number | string) {
  const row = document.querySelector(`.speed-table-row[data-base="${baseSpeed}"]`) as HTMLElement | null;
  if (!row) return;

  const hiddenContainer = row.querySelector(`#hidden-sprites-${baseSpeed}`);
  const moreBtn = row.querySelector(`.more-btn[data-base="${baseSpeed}"]`) as HTMLElement;

  // On-demand populate hidden sprites if not already populated
  if (hiddenContainer && hiddenContainer.children.length === 0) {
    const list = activeHiddenPokemonsMap.get(Number(baseSpeed)) || [];
    hiddenContainer.innerHTML = list.map(p => renderSpriteImg(p)).join('');
  }

  const safeFormId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
    ? CSS.escape(formId)
    : formId.replace(/"/g, '\\"');
  const targetImg = row.querySelector(`img[data-form-id="${safeFormId}"]`) as HTMLElement;

  if (hiddenContainer && hiddenContainer.contains(targetImg) && hiddenContainer.classList.contains('is-hidden')) {
    hiddenContainer.classList.remove('is-hidden');
    row.classList.add('is-expanded');
    if (moreBtn) {
      moreBtn.classList.add('expanded');
      moreBtn.textContent = t().common.collapse;
    }
  }

  // Smoothly center the row vertically in the browser viewport
  const rowRect = row.getBoundingClientRect();
  const docTop = rowRect.top + window.scrollY;
  const targetY = Math.max(
    0,
    Math.min(
      document.documentElement.scrollHeight - window.innerHeight,
      Math.round(docTop - (window.innerHeight - row.offsetHeight) / 2)
    )
  );

  window.scrollTo({
    top: targetY,
    behavior: 'smooth'
  });

  if (targetImg) {
    // Horizontally scroll only within col-sprites without interfering with window vertical scroll
    const colSprites = row.querySelector('.col-sprites') as HTMLElement | null;
    if (colSprites) {
      const spriteRect = targetImg.getBoundingClientRect();
      const containerRect = colSprites.getBoundingClientRect();
      if (spriteRect.left < containerRect.left) {
        colSprites.scrollBy({ left: spriteRect.left - containerRect.left - 12, behavior: 'smooth' });
      } else if (spriteRect.right > containerRect.right) {
        colSprites.scrollBy({ left: spriteRect.right - containerRect.right + 12, behavior: 'smooth' });
      }
    }

    targetImg.classList.remove('sprite-focus-glow');
    void targetImg.offsetWidth;
    targetImg.classList.add('sprite-focus-glow');
    setTimeout(() => {
      targetImg.classList.remove('sprite-focus-glow');
    }, SPRITE_GLOW_DURATION_MS);
  }
}
