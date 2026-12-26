import { battleStore } from '../store/battleState';
import { Icons } from '../assets/icons';
import { calcFinalSpeed } from '../utils/speedCalc';
import { formatEvs } from '../utils/pinDividerCalc';
import { ComparisonSlot, SlotColorTheme, SlotState, PokemonSpeedData } from '../types/pokemon';
import { getFormatData } from '../data/formats';
import { searchPokemon, getAllPokemon, renderDrawerSearchItem } from '../utils/pokemonSearch';
import { escapeHtml, clamp, sanitizeUrl } from '../utils/security';
import { t, getLocale, subscribeLocale, TranslationSchema, SupportedLocale } from '../i18n';
import { AppConfig, DEFAULT_SUBSTITUTE_SPRITE } from '../config/appConfig';
import { getSlotColorStyle } from '../utils/slotColors';
import { debounce, DebouncedFunction } from '../utils/timing';

const ENEMY_COLOR_THEME: SlotColorTheme = {
  id: 'enemy-red',
  hex: '#ef4444',
  glowRgba: 'rgba(239, 68, 68, 0.8)',
  softBgRgba: 'rgba(239, 68, 68, 0.2)',
  borderRgba: 'rgba(239, 68, 68, 0.35)',
  textHex: '#f87171',
};

function getActivePokemonList(): PokemonSpeedData[] {
  const currentFormat = battleStore.get().activeFormat;
  return getAllPokemon(getFormatData(currentFormat));
}

function formatEvDisplay(evs: number): string {
  const { actualEv } = formatEvs(evs);
  return `${evs} (${actualEv} EV)`;
}

/**
 * Shared modifier controls markup (EVs, Nature, Stages, Field Buffs, Ability)
 * used by both Enemy Benchmark and Comparison Slot cards via `--slot-*` CSS variables.
 */
function renderSlotControlsHTML(slot: SlotState, dict: TranslationSchema): string {
  const evText = formatEvDisplay(slot.evs);
  const stageText = slot.stages > 0 ? `+${slot.stages}` : `${slot.stages}`;
  const abilityVal = slot.abilityMultiplier ? slot.abilityMultiplier.toFixed(1) : '1.0';

  return `
      <div>
        <div class="flex justify-between text-xs text-gray-400 mb-1">
          <span data-i18n="evs">${escapeHtml(dict.drawer.evs)}</span>
          <span class="font-mono text-xs font-bold text-gray-200" data-role="evs-val">${evText}</span>
        </div>
        <input type="range" data-role="evs-input" min="0" max="32" value="${slot.evs}" class="slot-range-themed w-full cursor-pointer">
      </div>

      <div>
        <label data-i18n="nature" class="block text-xs text-gray-400 mb-1">${escapeHtml(dict.drawer.nature)}</label>
        <div class="grid grid-cols-3 gap-1.5">
          <button type="button" data-role="nature-btn" data-val="1.1" ${slot.nature === 1.1 ? 'data-active="true"' : ''} class="slot-nature-btn py-1.5 px-1 text-[11px] sm:text-xs font-medium rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-center">${escapeHtml(dict.drawer.naturePositive)}</button>
          <button type="button" data-role="nature-btn" data-val="1.0" ${slot.nature === 1.0 ? 'data-active="true"' : ''} class="slot-nature-btn py-1.5 px-1 text-[11px] sm:text-xs font-medium rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-center">${escapeHtml(dict.drawer.natureNeutral)}</button>
          <button type="button" data-role="nature-btn" data-val="0.9" ${slot.nature === 0.9 ? 'data-active="true"' : ''} class="slot-nature-btn py-1.5 px-1 text-[11px] sm:text-xs font-medium rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 transition-colors text-center">${escapeHtml(dict.drawer.natureNegative)}</button>
        </div>
      </div>

      <div>
        <div class="flex justify-between text-xs text-gray-400 mb-1">
          <span data-i18n="stages">${escapeHtml(dict.drawer.stages)}</span>
          <span class="font-mono text-xs font-bold text-gray-200" data-role="stages-val">${stageText}</span>
        </div>
        <input type="range" data-role="stages-input" min="-6" max="6" value="${slot.stages}" class="slot-range-themed w-full cursor-pointer">
      </div>

      <div class="grid grid-cols-2 gap-2 text-xs">
        <label class="flex items-center gap-2 bg-white/5 border border-white/5 p-2 rounded-lg cursor-pointer hover:bg-white/10 select-none transition-colors">
          <input type="checkbox" data-role="modifier-checkbox" data-prop="isTailwind" ${slot.isTailwind ? 'checked' : ''} class="slot-check-themed rounded">
          <span data-i18n="tailwind" class="flex items-center gap-1">${Icons.tailwind} ${escapeHtml(dict.drawer.tailwind)}</span>
        </label>
        <label class="flex items-center gap-2 bg-white/5 border border-white/5 p-2 rounded-lg cursor-pointer hover:bg-white/10 select-none transition-colors">
          <input type="checkbox" data-role="modifier-checkbox" data-prop="isScarf" ${slot.isScarf ? 'checked' : ''} class="slot-check-themed rounded">
          <span data-i18n="scarf" class="flex items-center gap-1">${Icons.scarf} ${escapeHtml(dict.drawer.choiceScarf)}</span>
        </label>
        <label class="flex items-center gap-2 bg-white/5 border border-white/5 p-2 rounded-lg cursor-pointer hover:bg-white/10 select-none transition-colors col-span-2">
          <input type="checkbox" data-role="modifier-checkbox" data-prop="isParalyzed" ${slot.isParalyzed ? 'checked' : ''} class="slot-check-themed rounded">
          <span data-i18n="paralysis" class="flex items-center gap-1">${Icons.paralysis} ${escapeHtml(dict.drawer.paralysis)}</span>
        </label>
      </div>

      <div>
        <div class="flex justify-between text-xs text-gray-400 mb-1">
          <span data-i18n="speedAbility" class="flex items-center gap-1">${Icons.abilityBoost} ${escapeHtml(dict.drawer.speedAbility)}</span>
        </div>
        <select data-role="ability-select" class="w-full bg-black/60 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-400 transition-colors cursor-pointer">
          <option value="1.0" ${abilityVal === '1.0' ? 'selected' : ''} data-i18n="abilityNone">${escapeHtml(dict.drawer.abilityNone)}</option>
          <option value="1.5" ${abilityVal === '1.5' ? 'selected' : ''} data-i18n="abilityProtoQuark">${escapeHtml(dict.drawer.abilityProtoQuark)}</option>
          <option value="2.0" ${abilityVal === '2.0' ? 'selected' : ''} data-i18n="abilityWeather">${escapeHtml(dict.drawer.abilityWeather)}</option>
        </select>
      </div>
  `;
}

function renderEnemySectionHTML(enemy: SlotState, dict: TranslationSchema): string {
  const colorStyle = getSlotColorStyle(ENEMY_COLOR_THEME);
  return `
    <div id="enemy-section" data-slot-kind="enemy" style="${colorStyle}" class="slot-card-themed bg-white/[0.03] border rounded-xl p-3.5 sm:p-4 flex flex-col gap-3.5 shadow-lg backdrop-blur-sm transition-all">
      <div class="slot-card-header flex justify-between items-center border-b pb-2.5 gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="slot-color-dot w-2.5 h-2.5 rounded-full shadow-sm flex-shrink-0"></span>
          <h3 id="enemy-slot-title" class="slot-title-themed text-sm sm:text-base font-bold tracking-wide truncate">${escapeHtml(dict.drawer.enemyBenchmarkTitle)}</h3>
        </div>
        <span id="enemy-benchmark-badge" class="slot-badge-themed text-xs px-2 py-0.5 rounded font-medium border whitespace-nowrap flex-shrink-0">${escapeHtml(dict.drawer.speedBenchmarkBadge)}</span>
      </div>
      ${renderSlotControlsHTML(enemy, dict)}
    </div>
  `;
}

function renderComparisonSlotHTML(
  slot: ComparisonSlot,
  displayIndex: number,
  canRemove: boolean,
  dict: TranslationSchema
): string {
  const title = dict.drawer.comparisonSlotTitle(displayIndex);
  const removeTitle = canRemove ? dict.drawer.removeSlotAria : dict.drawer.removeSlotMinHint;
  const colorStyle = getSlotColorStyle(slot.color);

  return `
    <div data-slot-kind="comparison" data-slot-id="${escapeHtml(slot.id)}" style="${colorStyle}" class="comparison-slot-card slot-card-themed bg-white/[0.03] border rounded-xl p-3.5 sm:p-4 flex flex-col gap-3.5 shadow-lg backdrop-blur-sm transition-all">
      <div class="slot-card-header flex justify-between items-center border-b pb-2.5 gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="slot-color-dot w-2.5 h-2.5 rounded-full shadow-sm flex-shrink-0"></span>
          <h3 data-role="slot-title" class="slot-title-themed text-sm sm:text-base font-bold tracking-wide truncate">${escapeHtml(title)}</h3>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <span data-role="speed-badge" class="slot-badge-themed text-xs px-2.5 py-0.5 rounded-md font-mono font-bold border border-white/10 shadow-sm whitespace-nowrap">${escapeHtml(dict.drawer.realSpeedBadge('--'))}</span>
          <button type="button" data-action="remove-slot" ${canRemove ? '' : 'disabled'} title="${escapeHtml(removeTitle)}" aria-label="${escapeHtml(removeTitle)}" class="remove-slot-btn p-1.5 rounded-md border border-white/10 bg-white/5 text-gray-300 transition-colors flex items-center justify-center ${canRemove ? 'hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/30 cursor-pointer' : 'opacity-30 cursor-not-allowed'}">
            ${Icons.trash}
          </button>
        </div>
      </div>

      <div>
        <div class="flex justify-between text-xs text-gray-400 mb-1.5 font-medium">
          <span data-i18n="selectedPokemon">${escapeHtml(dict.drawer.selectedPokemon)}</span>
          <span data-i18n="searchHint" class="text-gray-500">${escapeHtml(dict.drawer.searchHint)}</span>
        </div>

        <!-- Unselected state container -->
        <div data-role="pokemon-unselected" class="flex flex-col gap-2 p-2.5 bg-black/40 border border-dashed border-white/15 rounded-lg">
          <div class="flex items-center gap-2.5">
            <img src="${DEFAULT_SUBSTITUTE_SPRITE}"
                 alt="${escapeHtml(dict.drawer.notSelected)}" class="w-8 h-8 object-contain opacity-70 p-0.5 bg-white/5 rounded-md flex-shrink-0" />
            <div class="flex flex-col flex-1 min-w-0">
              <span data-i18n="notSelected" class="text-xs font-semibold text-gray-300">${escapeHtml(dict.drawer.notSelected)}</span>
              <span data-i18n="clickToSearchHint" class="text-[11px] text-gray-500">${escapeHtml(dict.drawer.clickToSearchHint)}</span>
            </div>
          </div>
          <div class="relative w-full">
            <input type="text" data-role="search-input"
                   maxlength="50"
                   placeholder="${escapeHtml(dict.drawer.searchPokemonPlaceholder)}"
                   autocomplete="off"
                   class="w-full bg-black/60 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-400 transition-colors" />
            <div data-role="search-dropdown"
                 class="absolute top-full left-0 w-full mt-1 bg-[#1a1e29] border border-white/15 rounded-lg shadow-2xl max-h-52 overflow-y-auto hidden z-50 divide-y divide-white/5">
            </div>
          </div>
        </div>

        <!-- Selected state container -->
        <div data-role="pokemon-selected" class="slot-selected-box hidden items-center justify-between p-2.5 bg-black/50 border rounded-lg shadow-sm">
          <div class="flex items-center gap-2.5 min-w-0">
            <img data-role="selected-img" src="${DEFAULT_SUBSTITUTE_SPRITE}"
                 alt="Selected"
                 class="w-10 h-10 object-contain p-0.5 bg-black/40 rounded-lg border border-white/10 flex-shrink-0" />
            <div class="flex flex-col min-w-0">
              <div class="flex items-center gap-1.5">
                <span data-role="selected-name-primary" class="text-xs sm:text-sm font-bold text-white truncate">--</span>
                <span data-role="selected-base" class="text-[11px] px-1.5 py-0.2 rounded font-mono font-bold bg-white/10 text-gray-200 whitespace-nowrap">
                  ${escapeHtml(dict.common.searchSpeedLabel)} --
                </span>
              </div>
              <span data-role="selected-name-secondary" class="text-[11px] text-gray-400 truncate">--</span>
            </div>
          </div>
          <button type="button" data-action="clear-pokemon"
                  class="text-xs px-2.5 py-1 rounded-md bg-white/5 hover:bg-red-500/20 text-gray-300 hover:text-red-300 border border-white/10 transition-colors flex-shrink-0 cursor-pointer ml-2"
                  title="${escapeHtml(dict.drawer.clearSelection)}">
            <span data-i18n="clearSelection">${escapeHtml(dict.drawer.clearSelection)}</span>
          </button>
        </div>
      </div>

      ${renderSlotControlsHTML(slot, dict)}
    </div>
  `;
}

let drawerController: {
  open: () => void;
  close: () => void;
  toggle: () => void;
} | null = null;

let activeDrawerCleanup: (() => void) | null = null;

export function openSettingsDrawer() {
  drawerController?.open();
}

export function closeSettingsDrawer() {
  drawerController?.close();
}

export function toggleSettingsDrawer() {
  drawerController?.toggle();
}

export function renderDrawer(container: HTMLElement): () => void {
  // Clean up any previous drawer instance (e.g. across tests)
  if (activeDrawerCleanup) {
    activeDrawerCleanup();
    activeDrawerCleanup = null;
  }

  const initialLocale = getLocale();
  const initialDict = t(initialLocale);
  const initialState = battleStore.get();

  const html = `
    <div id="settings-drawer" class="fixed top-0 right-0 h-full bg-[#0f1219] border-l border-white/10 shadow-2xl transform translate-x-full transition-transform duration-300 ease-out z-50 flex flex-col">
      <div class="p-3.5 sm:p-4 border-b border-white/10 flex justify-between items-center gap-2 bg-black/60 flex-shrink-0">
        <div class="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button type="button" id="close-drawer" aria-label="${escapeHtml(initialDict.drawer.close)}" title="${escapeHtml(initialDict.drawer.close)}" class="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-300 bg-white/5 hover:bg-white/15 hover:text-white border border-white/10 transition-colors cursor-pointer active:scale-95 whitespace-nowrap">
            ${Icons.close}
            <span id="close-drawer-text">${escapeHtml(initialDict.drawer.close)}</span>
          </button>

          <button type="button" id="add-slot-btn" class="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-200 bg-emerald-600/25 hover:bg-emerald-500/35 hover:text-white border border-emerald-500/40 transition-colors cursor-pointer active:scale-95 whitespace-nowrap">
            ${Icons.plus}
            <span id="add-slot-btn-text">${escapeHtml(initialDict.drawer.addSlot)}</span>
          </button>
        </div>

        <h2 class="text-sm sm:text-base font-bold tracking-wide text-white flex items-center gap-1.5 min-w-0">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-blue-400 flex-shrink-0"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          <span id="drawer-title-text" class="truncate whitespace-nowrap">${escapeHtml(initialDict.drawer.title)}</span>
        </h2>
      </div>

      <div class="flex-grow overflow-y-auto p-4 sm:p-5">
        <div id="slots-container" class="grid gap-4 auto-fit-slots">
          ${renderEnemySectionHTML(initialState.enemy, initialDict)}
        </div>
      </div>
    </div>

    <div id="drawer-backdrop" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 hidden opacity-0 transition-opacity duration-300 md:hidden"></div>
  `;

  container.innerHTML = html;

  const drawer = container.querySelector('#settings-drawer') as HTMLElement;
  const backdrop = container.querySelector('#drawer-backdrop') as HTMLElement;
  const closeBtn = container.querySelector('#close-drawer') as HTMLButtonElement;
  const addSlotBtn = container.querySelector('#add-slot-btn') as HTMLButtonElement;
  const slotsContainer = container.querySelector('#slots-container') as HTMLElement;

  let isDrawerOpen = false;
  let backdropHideTimer: ReturnType<typeof setTimeout> | undefined;
  let lastAddedSlotId: string | null = null;
  const slotSearchMatches = new Map<string, PokemonSpeedData[]>();
  const slotSearchDebouncers = new Map<string, DebouncedFunction<(query: string) => void>>();

  function closeDrawer() {
    isDrawerOpen = false;
    drawer.classList.add('translate-x-full');
    backdrop.classList.add('opacity-0');
    clearTimeout(backdropHideTimer);
    backdropHideTimer = setTimeout(() => {
      if (!isDrawerOpen) {
        backdrop.classList.add('hidden');
      }
    }, 300);
  }

  function openDrawer() {
    isDrawerOpen = true;
    clearTimeout(backdropHideTimer);
    updateDrawerBounds();
    backdrop.classList.remove('hidden');
    void backdrop.offsetWidth; // flush layout
    backdrop.classList.remove('opacity-0');
    drawer.classList.remove('translate-x-full');
  }

  function toggleDrawer() {
    if (isDrawerOpen) {
      closeDrawer();
    } else {
      openDrawer();
    }
  }

  closeBtn.addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);

  addSlotBtn.addEventListener('click', () => {
    const newSlot = battleStore.addComparisonSlot();
    lastAddedSlotId = newSlot.id;
    syncDrawerUI();
  });

  const controller = {
    open: openDrawer,
    close: closeDrawer,
    toggle: toggleDrawer
  };
  drawerController = controller;

  (window as any).openSettingsDrawer = openDrawer;
  (window as any).closeSettingsDrawer = closeDrawer;
  (window as any).toggleSettingsDrawer = toggleDrawer;

  // rAF-throttled version of updateDrawerBounds to avoid layout thrashing on scroll
  let boundsRafPending = false;
  const scheduleUpdateDrawerBounds = () => {
    if (boundsRafPending) return;
    boundsRafPending = true;
    requestAnimationFrame(() => {
      boundsRafPending = false;
      updateDrawerBounds();
    });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isDrawerOpen) {
      closeDrawer();
    }
  };

  const onDocumentClick = (e: MouseEvent) => {
    const target = e.target as Node | null;
    slotsContainer.querySelectorAll<HTMLElement>('[data-role="search-dropdown"]').forEach(dropdown => {
      if (dropdown.classList.contains('hidden')) return;
      const wrapper = dropdown.parentElement;
      if (wrapper && target && wrapper.contains(target)) return;
      dropdown.classList.add('hidden');
    });
  };

  window.addEventListener('resize', scheduleUpdateDrawerBounds, { passive: true });
  window.addEventListener('scroll', scheduleUpdateDrawerBounds, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  document.addEventListener('click', onDocumentClick);

  function cancelSlotSearch(slotId: string) {
    slotSearchDebouncers.get(slotId)?.cancel();
    slotSearchMatches.set(slotId, []);
  }

  function getOrCreateSearchDebouncer(slotId: string): DebouncedFunction<(query: string) => void> {
    let fn = slotSearchDebouncers.get(slotId);
    if (!fn) {
      fn = debounce((query: string) => {
        const safeId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(slotId) : slotId;
        const card = slotsContainer.querySelector<HTMLElement>(`[data-slot-id="${safeId}"]`);
        const dropdown = card?.querySelector<HTMLElement>('[data-role="search-dropdown"]');
        const input = card?.querySelector<HTMLInputElement>('[data-role="search-input"]');
        if (!dropdown) return;

        // Re-check live input value in case user cleared it before timer fired
        const liveQuery = input ? input.value : query;
        if (!liveQuery.trim()) {
          slotSearchMatches.set(slotId, []);
          dropdown.classList.add('hidden');
          return;
        }

        const pokemonList = getActivePokemonList();
        const isDouble = battleStore.get().rankingMode === 'double';
        const matches = searchPokemon(pokemonList, liveQuery, isDouble, AppConfig.table.searchLimit);
        slotSearchMatches.set(slotId, matches);

        if (matches.length > 0) {
          const locale = getLocale();
          dropdown.innerHTML = matches.map(p => renderDrawerSearchItem(p, locale)).join('');
          dropdown.classList.remove('hidden');
        } else {
          dropdown.innerHTML = `<div class="p-2.5 text-xs text-gray-500 text-center">${escapeHtml(t().common.searchNoResults)}</div>`;
          dropdown.classList.remove('hidden');
        }
      }, 150);
      slotSearchDebouncers.set(slotId, fn);
    }
    return fn;
  }

  function selectPokemonForSlot(slotId: string, pokemon: PokemonSpeedData, card: HTMLElement) {
    cancelSlotSearch(slotId);
    battleStore.updateComparisonSlot(slotId, slot => {
      slot.pokemon = pokemon;
      slot.baseSpeed = pokemon.baseSpeed;
    });
    const dropdown = card.querySelector<HTMLElement>('[data-role="search-dropdown"]');
    const searchInput = card.querySelector<HTMLInputElement>('[data-role="search-input"]');
    dropdown?.classList.add('hidden');
    if (searchInput) searchInput.value = '';
    syncDrawerUI();
  }

  // Delegated input events (sliders + search input)
  slotsContainer.addEventListener('input', (e) => {
    const target = e.target as HTMLElement;
    const card = target.closest<HTMLElement>('[data-slot-kind]');
    if (!card) return;

    const kind = card.dataset.slotKind;
    const slotId = card.dataset.slotId;
    const role = target.dataset.role;

    if (role === 'evs-input') {
      const rawVal = parseInt((target as HTMLInputElement).value, 10);
      const val = clamp(rawVal, 0, 32, AppConfig.battle.defaultEvs);
      const evsValEl = card.querySelector('[data-role="evs-val"]');
      if (evsValEl) evsValEl.textContent = formatEvDisplay(val);
      if (kind === 'enemy') {
        battleStore.updateEnemySlot(s => { s.evs = val; });
      } else if (slotId) {
        battleStore.updateComparisonSlot(slotId, s => { s.evs = val; });
      }
      return;
    }

    if (role === 'stages-input') {
      const rawVal = parseInt((target as HTMLInputElement).value, 10);
      const val = clamp(rawVal, -6, 6, 0);
      const stagesValEl = card.querySelector('[data-role="stages-val"]');
      if (stagesValEl) stagesValEl.textContent = val > 0 ? `+${val}` : `${val}`;
      if (kind === 'enemy') {
        battleStore.updateEnemySlot(s => { s.stages = val; });
      } else if (slotId) {
        battleStore.updateComparisonSlot(slotId, s => { s.stages = val; });
      }
      return;
    }

    if (role === 'search-input' && slotId) {
      const query = (target as HTMLInputElement).value;
      if (!query.trim()) {
        cancelSlotSearch(slotId);
        card.querySelector('[data-role="search-dropdown"]')?.classList.add('hidden');
        return;
      }
      getOrCreateSearchDebouncer(slotId)(query);
    }
  });

  // Delegated change events (checkboxes + ability select)
  slotsContainer.addEventListener('change', (e) => {
    const target = e.target as HTMLElement;
    const card = target.closest<HTMLElement>('[data-slot-kind]');
    if (!card) return;

    const kind = card.dataset.slotKind;
    const slotId = card.dataset.slotId;
    const role = target.dataset.role;

    if (role === 'modifier-checkbox') {
      const prop = target.dataset.prop as 'isTailwind' | 'isScarf' | 'isParalyzed' | undefined;
      if (!prop) return;
      const checked = (target as HTMLInputElement).checked;
      if (kind === 'enemy') {
        battleStore.updateEnemySlot(s => { s[prop] = checked; });
      } else if (slotId) {
        battleStore.updateComparisonSlot(slotId, s => { s[prop] = checked; });
      }
      return;
    }

    if (role === 'ability-select') {
      const mult = parseFloat((target as HTMLSelectElement).value) || 1.0;
      const apply = (s: SlotState) => {
        s.abilityMultiplier = mult;
        s.isAbilityBoost = mult > 1.0;
      };
      if (kind === 'enemy') {
        battleStore.updateEnemySlot(apply);
      } else if (slotId) {
        battleStore.updateComparisonSlot(slotId, apply);
      }
    }
  });

  // Delegated keydown events (Enter on search input)
  slotsContainer.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if (e.key !== 'Enter' || target.dataset.role !== 'search-input') return;
    const card = target.closest<HTMLElement>('[data-slot-id]');
    const slotId = card?.dataset.slotId;
    if (!card || !slotId) return;

    const matches = slotSearchMatches.get(slotId) || [];
    if (matches.length > 0) {
      e.preventDefault();
      selectPokemonForSlot(slotId, matches[0], card);
    }
  });

  // Delegated click events (nature buttons, search item pick, clear pokemon, remove slot)
  slotsContainer.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const card = target.closest<HTMLElement>('[data-slot-kind]');
    if (!card) return;

    const kind = card.dataset.slotKind;
    const slotId = card.dataset.slotId;

    // 1. Nature button
    const natureBtn = target.closest<HTMLButtonElement>('[data-role="nature-btn"]');
    if (natureBtn) {
      const val = parseFloat(natureBtn.dataset.val || '1.0');
      const safeNature: 1.1 | 1.0 | 0.9 = (val === 1.1 || val === 0.9) ? val : 1.0;
      card.querySelectorAll('[data-role="nature-btn"]').forEach(b => b.removeAttribute('data-active'));
      natureBtn.setAttribute('data-active', 'true');
      if (kind === 'enemy') {
        battleStore.updateEnemySlot(s => { s.nature = safeNature; });
      } else if (slotId) {
        battleStore.updateComparisonSlot(slotId, s => { s.nature = safeNature; });
      }
      return;
    }

    if (kind !== 'comparison' || !slotId) return;

    // 2. Search dropdown item
    const searchItem = target.closest<HTMLElement>('.slot-search-item');
    if (searchItem) {
      const formId = searchItem.getAttribute('data-form-id');
      const found = getActivePokemonList().find(p => p.formId === formId);
      if (found) {
        selectPokemonForSlot(slotId, found, card);
      }
      return;
    }

    // 3. Clear selected Pokémon (independent from remove slot; preserves EVs/nature/stages/buffs)
    const clearBtn = target.closest<HTMLButtonElement>('[data-action="clear-pokemon"]');
    if (clearBtn) {
      cancelSlotSearch(slotId);
      battleStore.updateComparisonSlot(slotId, s => {
        s.pokemon = null;
        s.baseSpeed = undefined;
      });
      syncDrawerUI();
      card.querySelector<HTMLInputElement>('[data-role="search-input"]')?.focus();
      return;
    }

    // 4. Remove comparison slot (disabled when count <= minComparisonSlots)
    const removeBtn = target.closest<HTMLButtonElement>('[data-action="remove-slot"]');
    if (removeBtn && !removeBtn.disabled) {
      const removed = battleStore.removeComparisonSlot(slotId);
      if (removed) {
        cancelSlotSearch(slotId);
        slotSearchMatches.delete(slotId);
        slotSearchDebouncers.delete(slotId);
        syncDrawerUI();
      }
    }
  });

  function syncCommonSlotControls(card: HTMLElement, slot: SlotState) {
    const evsInput = card.querySelector<HTMLInputElement>('[data-role="evs-input"]');
    if (evsInput && evsInput.value !== String(slot.evs)) {
      evsInput.value = String(slot.evs);
    }
    const evsVal = card.querySelector('[data-role="evs-val"]');
    const nextEvText = formatEvDisplay(slot.evs);
    if (evsVal && evsVal.textContent !== nextEvText) evsVal.textContent = nextEvText;

    const stagesInput = card.querySelector<HTMLInputElement>('[data-role="stages-input"]');
    if (stagesInput && stagesInput.value !== String(slot.stages)) {
      stagesInput.value = String(slot.stages);
    }
    const stagesVal = card.querySelector('[data-role="stages-val"]');
    const nextStageText = slot.stages > 0 ? `+${slot.stages}` : `${slot.stages}`;
    if (stagesVal && stagesVal.textContent !== nextStageText) stagesVal.textContent = nextStageText;

    const natureStr = slot.nature.toFixed(1);
    card.querySelectorAll<HTMLButtonElement>('[data-role="nature-btn"]').forEach(btn => {
      if (btn.dataset.val === natureStr) {
        btn.setAttribute('data-active', 'true');
      } else {
        btn.removeAttribute('data-active');
      }
    });

    const modifierProps: Array<'isTailwind' | 'isScarf' | 'isParalyzed'> = ['isTailwind', 'isScarf', 'isParalyzed'];
    modifierProps.forEach(prop => {
      const cb = card.querySelector<HTMLInputElement>(`[data-role="modifier-checkbox"][data-prop="${prop}"]`);
      if (cb && cb.checked !== slot[prop]) {
        cb.checked = slot[prop];
      }
    });

    const abSelect = card.querySelector<HTMLSelectElement>('[data-role="ability-select"]');
    if (abSelect) {
      const expectedVal = slot.abilityMultiplier ? slot.abilityMultiplier.toFixed(1) : '1.0';
      if (abSelect.value !== expectedVal) {
        abSelect.value = expectedVal;
      }
    }
  }

  function syncCardTranslations(card: HTMLElement, dict: TranslationSchema) {
    const setText = (selector: string, text: string) => {
      const el = card.querySelector(selector);
      if (el) el.textContent = text;
    };

    setText('[data-i18n="evs"]', dict.drawer.evs);
    setText('[data-i18n="nature"]', dict.drawer.nature);
    setText('[data-i18n="stages"]', dict.drawer.stages);
    setText('[data-i18n="abilityNone"]', dict.drawer.abilityNone);
    setText('[data-i18n="abilityProtoQuark"]', dict.drawer.abilityProtoQuark);
    setText('[data-i18n="abilityWeather"]', dict.drawer.abilityWeather);

    const btn11 = card.querySelector('[data-role="nature-btn"][data-val="1.1"]');
    if (btn11) btn11.textContent = dict.drawer.naturePositive;
    const btn10 = card.querySelector('[data-role="nature-btn"][data-val="1.0"]');
    if (btn10) btn10.textContent = dict.drawer.natureNeutral;
    const btn09 = card.querySelector('[data-role="nature-btn"][data-val="0.9"]');
    if (btn09) btn09.textContent = dict.drawer.natureNegative;

    const twEl = card.querySelector('[data-i18n="tailwind"]');
    if (twEl) twEl.innerHTML = `${Icons.tailwind} ${escapeHtml(dict.drawer.tailwind)}`;
    const scEl = card.querySelector('[data-i18n="scarf"]');
    if (scEl) scEl.innerHTML = `${Icons.scarf} ${escapeHtml(dict.drawer.choiceScarf)}`;
    const paEl = card.querySelector('[data-i18n="paralysis"]');
    if (paEl) paEl.innerHTML = `${Icons.paralysis} ${escapeHtml(dict.drawer.paralysis)}`;
    const abEl = card.querySelector('[data-i18n="speedAbility"]');
    if (abEl) abEl.innerHTML = `${Icons.abilityBoost} ${escapeHtml(dict.drawer.speedAbility)}`;

    if (card.dataset.slotKind === 'enemy') {
      const title = card.querySelector('#enemy-slot-title');
      if (title) title.textContent = dict.drawer.enemyBenchmarkTitle;
      const badge = card.querySelector('#enemy-benchmark-badge');
      if (badge) badge.textContent = dict.drawer.speedBenchmarkBadge;
    } else {
      setText('[data-i18n="selectedPokemon"]', dict.drawer.selectedPokemon);
      setText('[data-i18n="searchHint"]', dict.drawer.searchHint);
      setText('[data-i18n="notSelected"]', dict.drawer.notSelected);
      setText('[data-i18n="clickToSearchHint"]', dict.drawer.clickToSearchHint);
      setText('[data-i18n="clearSelection"]', dict.drawer.clearSelection);
      const clearBtn = card.querySelector<HTMLButtonElement>('[data-action="clear-pokemon"]');
      if (clearBtn) clearBtn.title = dict.drawer.clearSelection;
      const searchInput = card.querySelector<HTMLInputElement>('[data-role="search-input"]');
      if (searchInput) searchInput.placeholder = dict.drawer.searchPokemonPlaceholder;
    }
  }

  function syncComparisonSlotCard(
    card: HTMLElement,
    slot: ComparisonSlot,
    displayIndex: number,
    canRemove: boolean,
    locale: SupportedLocale,
    dict: TranslationSchema
  ) {
    // Re-index title (Scheme 1: visual re-index, preserve slot color)
    const titleEl = card.querySelector('[data-role="slot-title"]');
    const nextTitle = dict.drawer.comparisonSlotTitle(displayIndex);
    if (titleEl && titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;

    // Sync remove button enabled/dimmed state
    const removeBtn = card.querySelector<HTMLButtonElement>('[data-action="remove-slot"]');
    if (removeBtn) {
      const removeTitle = canRemove ? dict.drawer.removeSlotAria : dict.drawer.removeSlotMinHint;
      removeBtn.disabled = !canRemove;
      removeBtn.title = removeTitle;
      removeBtn.setAttribute('aria-label', removeTitle);
      if (canRemove) {
        removeBtn.classList.remove('opacity-30', 'cursor-not-allowed');
        removeBtn.classList.add('hover:bg-red-500/20', 'hover:text-red-300', 'hover:border-red-500/30', 'cursor-pointer');
      } else {
        removeBtn.classList.add('opacity-30', 'cursor-not-allowed');
        removeBtn.classList.remove('hover:bg-red-500/20', 'hover:text-red-300', 'hover:border-red-500/30', 'cursor-pointer');
      }
    }

    syncCommonSlotControls(card, slot);

    const unselected = card.querySelector('[data-role="pokemon-unselected"]');
    const selected = card.querySelector('[data-role="pokemon-selected"]');
    const badge = card.querySelector('[data-role="speed-badge"]');
    const img = card.querySelector<HTMLImageElement>('[data-role="selected-img"]');

    if (slot.pokemon) {
      unselected?.classList.add('hidden');
      selected?.classList.remove('hidden');
      selected?.classList.add('flex');

      const isEn = locale === 'en';
      const primaryName = isEn ? slot.pokemon.nameEn : slot.pokemon.nameZh;
      const secondaryName = isEn ? slot.pokemon.nameZh : slot.pokemon.nameEn;
      const nextSrc = sanitizeUrl(slot.pokemon.sprite, DEFAULT_SUBSTITUTE_SPRITE);

      if (img && img.getAttribute('src') !== nextSrc) img.src = nextSrc;
      const primaryEl = card.querySelector('[data-role="selected-name-primary"]');
      if (primaryEl && primaryEl.textContent !== primaryName) primaryEl.textContent = primaryName;
      const secondaryEl = card.querySelector('[data-role="selected-name-secondary"]');
      if (secondaryEl && secondaryEl.textContent !== secondaryName) secondaryEl.textContent = secondaryName;
      const baseEl = card.querySelector('[data-role="selected-base"]');
      const nextBaseText = `${dict.common.searchSpeedLabel} ${slot.pokemon.baseSpeed}`;
      if (baseEl && baseEl.textContent !== nextBaseText) baseEl.textContent = nextBaseText;

      if (badge) {
        const speed = calcFinalSpeed(slot.pokemon.baseSpeed, slot);
        const nextBadgeText = dict.drawer.realSpeedBadge(speed);
        if (badge.textContent !== nextBadgeText) badge.textContent = nextBadgeText;
      }
    } else {
      unselected?.classList.remove('hidden');
      selected?.classList.add('hidden');
      selected?.classList.remove('flex');
      if (img && img.getAttribute('src') !== DEFAULT_SUBSTITUTE_SPRITE) {
        img.src = DEFAULT_SUBSTITUTE_SPRITE;
      }
      if (badge) {
        const nextBadgeText = dict.drawer.realSpeedBadge('--');
        if (badge.textContent !== nextBadgeText) badge.textContent = nextBadgeText;
      }
    }
  }

  let lastSyncedLocale: SupportedLocale = initialLocale;

  /**
   * Keyed DOM reconciliation: mounts new slot cards, removes deleted slot cards,
   * and incrementally updates existing cards without destroying slider focus or forcing reflow.
   */
  function syncDrawerUI() {
    const state = battleStore.get();
    const locale = getLocale();
    const dict = t(locale);
    const localeChanged = locale !== lastSyncedLocale;
    lastSyncedLocale = locale;

    // 1. Update enemy section
    const enemyCard = slotsContainer.querySelector<HTMLElement>('#enemy-section');
    if (enemyCard) {
      syncCommonSlotControls(enemyCard, state.enemy);
      if (localeChanged) {
        syncCardTranslations(enemyCard, dict);
      }
    }

    // 2. Reconcile comparison slot cards by slot.id
    const existingCards = new Map<string, HTMLElement>();
    slotsContainer.querySelectorAll<HTMLElement>('[data-slot-kind="comparison"]').forEach(el => {
      const id = el.dataset.slotId;
      if (id) existingCards.set(id, el);
    });

    const activeIds = new Set(state.comparisonSlots.map(s => s.id));
    existingCards.forEach((el, id) => {
      if (!activeIds.has(id)) {
        el.remove();
        cancelSlotSearch(id);
        slotSearchMatches.delete(id);
        slotSearchDebouncers.delete(id);
      }
    });

    const canRemove = state.comparisonSlots.length > AppConfig.battle.minComparisonSlots;

    state.comparisonSlots.forEach((slot, idx) => {
      const displayIndex = idx + 1;
      let card = existingCards.get(slot.id);
      if (!card) {
        const temp = document.createElement('div');
        temp.innerHTML = renderComparisonSlotHTML(slot, displayIndex, canRemove, dict).trim();
        card = temp.firstElementChild as HTMLElement;
        slotsContainer.appendChild(card);

        if (lastAddedSlotId === slot.id) {
          lastAddedSlotId = null;
          if (typeof card.scrollIntoView === 'function') {
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      } else if (localeChanged) {
        syncCardTranslations(card, dict);
      }

      syncComparisonSlotCard(card, slot, displayIndex, canRemove, locale, dict);
    });
  }

  const updateHeaderTranslations = (_locale: SupportedLocale, dict: TranslationSchema) => {
    const titleText = drawer.querySelector('#drawer-title-text');
    if (titleText) titleText.textContent = dict.drawer.title;

    const closeText = drawer.querySelector('#close-drawer-text');
    if (closeText) closeText.textContent = dict.drawer.close;
    closeBtn.title = dict.drawer.close;
    closeBtn.setAttribute('aria-label', dict.drawer.close);

    const addText = drawer.querySelector('#add-slot-btn-text');
    if (addText) addText.textContent = dict.drawer.addSlot;

    syncDrawerUI();
  };

  const unsubscribeLocale = subscribeLocale(updateHeaderTranslations);
  const unsubscribeStore = battleStore.subscribe(syncDrawerUI);

  syncDrawerUI();
  updateDrawerBounds();

  const cleanup = () => {
    clearTimeout(backdropHideTimer);
    slotSearchDebouncers.forEach(fn => fn.cancel());
    slotSearchDebouncers.clear();
    slotSearchMatches.clear();
    unsubscribeLocale();
    unsubscribeStore();
    window.removeEventListener('resize', scheduleUpdateDrawerBounds);
    window.removeEventListener('scroll', scheduleUpdateDrawerBounds);
    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', onDocumentClick);
    if (drawerController === controller) {
      drawerController = null;
    }
    if (activeDrawerCleanup === cleanup) {
      activeDrawerCleanup = null;
    }
  };
  activeDrawerCleanup = cleanup;
  return cleanup;
}

export function updateDrawerBounds() {
  const drawer = document.getElementById('settings-drawer');
  if (!drawer) return;

  const dynamicCol = document.querySelector('.speed-table-header .col-dynamic') as HTMLElement | null;
  const dynamicRect = dynamicCol?.getBoundingClientRect();
  let effectiveWidth = drawer.offsetWidth || window.innerWidth;

  if (dynamicRect && dynamicRect.width > 0 && window.innerWidth >= 640) {
    const availableWidth = Math.max(280, Math.floor(window.innerWidth - dynamicRect.right));
    drawer.style.width = `${availableWidth}px`;
    drawer.style.maxWidth = `${availableWidth}px`;
    effectiveWidth = availableWidth;
  } else {
    drawer.style.width = '';
    drawer.style.maxWidth = '';
    effectiveWidth = Math.min(window.innerWidth * 0.92, drawer.offsetWidth || window.innerWidth * 0.92);
  }

  // Collapse "Close" button text to icon-only on narrow drawers to avoid header wrapping
  if (effectiveWidth < 380) {
    drawer.classList.add('drawer-compact-header');
  } else {
    drawer.classList.remove('drawer-compact-header');
  }
}
