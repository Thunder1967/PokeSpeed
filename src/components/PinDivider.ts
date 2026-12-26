import {
  PinDividerGroup,
  SlotPinEntry,
  formatEvs,
  formatNature,
  formatSlotBuffs
} from '../utils/pinDividerCalc';
import { Icons } from '../assets/icons';
import { DEFAULT_SUBSTITUTE_SPRITE } from '../config/appConfig';
import { escapeHtml, sanitizeUrl } from '../utils/security';
import { t, getLocale, getPokemonDisplayNames } from '../i18n';
import { getSlotColorStyle } from '../utils/slotColors';

function renderSlotDetailHTML(entry: SlotPinEntry): string {
  const locale = getLocale();
  const dict = t(locale);
  const { pokemon, slotState, speed, displayIndex, color } = entry;
  const { actualEv } = formatEvs(slotState.evs);
  const { natureText, colorClass: natureColorClass } = formatNature(slotState.nature, locale);
  const stageText = slotState.stages !== 0 ? `${dict.pinDivider.stageLabel}: ${slotState.stages > 0 ? '+' : ''}${slotState.stages}` : null;
  const buffStr = formatSlotBuffs(slotState, locale);

  const roleTitle = dict.pinDivider.slotLabel(displayIndex);
  const safeSprite = sanitizeUrl(pokemon.sprite, DEFAULT_SUBSTITUTE_SPRITE);
  const colorStyle = getSlotColorStyle(color);

  const { primary, secondary } = getPokemonDisplayNames(pokemon, locale);
  const safePrimary = escapeHtml(primary);
  const safeSecondary = escapeHtml(secondary);

  return `
    <div style="${colorStyle}">
      <div class="flex items-center gap-2.5 pb-2 border-b border-white/10 mb-2">
        <img src="${safeSprite}" alt="${safePrimary}" class="w-10 h-10 object-contain p-0.5 rounded-lg bg-black/50 border border-white/10 filter drop-shadow flex-shrink-0" />
        <div class="flex flex-col flex-1 min-w-0">
          <div class="flex items-center justify-between gap-1.5">
            <span class="font-bold text-sm text-white truncate">${safePrimary}</span>
            <span class="slot-badge-themed text-xs font-mono font-bold px-2 py-0.5 rounded border whitespace-nowrap">
              ${escapeHtml(dict.pinDivider.speedLabel(speed))}
            </span>
          </div>
          <div class="flex items-center justify-between text-[11px] text-gray-400 gap-2">
            <span class="truncate">${safeSecondary}</span>
            <span class="font-mono text-gray-400 whitespace-nowrap">${escapeHtml(dict.common.searchSpeedLabel)} ${pokemon.baseSpeed}</span>
          </div>
        </div>
      </div>

      <div class="space-y-1.5 text-xs">
        <div class="flex justify-between items-center text-gray-300">
          <span class="text-gray-400 font-medium">${escapeHtml(dict.pinDivider.slotPosition)}</span>
          <span class="slot-title-themed font-semibold">${escapeHtml(roleTitle)}</span>
        </div>
        <div class="flex justify-between items-center text-gray-300">
          <span class="text-gray-400 font-medium">${escapeHtml(dict.pinDivider.evsLabel)}</span>
          <span class="font-mono font-bold text-gray-200">${actualEv} (${slotState.evs})</span>
        </div>
        <div class="flex justify-between items-center text-gray-300">
          <span class="text-gray-400 font-medium">${escapeHtml(dict.pinDivider.natureLabel)}</span>
          <span class="font-medium ${natureColorClass}">${escapeHtml(natureText)}</span>
        </div>
        ${stageText ? `
        <div class="flex justify-between items-center text-gray-300">
          <span class="text-gray-400 font-medium">${escapeHtml(dict.pinDivider.stageLabel)}</span>
          <span class="font-mono font-bold ${slotState.stages > 0 ? 'text-emerald-400' : 'text-red-400'}">${slotState.stages > 0 ? '+' : ''}${slotState.stages}</span>
        </div>` : ''}
        <div class="flex justify-between items-center text-gray-300 pt-1 border-t border-white/5">
          <span class="text-gray-400 font-medium">${escapeHtml(dict.pinDivider.buffsLabel)}</span>
          <span class="text-[11px] text-amber-300 font-medium">${escapeHtml(buffStr)}</span>
        </div>
      </div>
    </div>
  `;
}

function renderMergedAvatarsHTML(entries: SlotPinEntry[], locale: ReturnType<typeof getLocale>): string {
  // Show up to 3 avatars directly; for 4+, show first 2 avatars + "+M" badge so it fits .col-dynamic (80px–112px)
  const overflow = entries.length >= 4 ? entries.length - 2 : 0;
  const visibleEntries = overflow > 0 ? entries.slice(0, 2) : entries;
  const overlapClass = visibleEntries.length >= 3 || overflow > 0 ? '-space-x-3' : '-space-x-2.5';

  const avatarHtml = visibleEntries
    .map((entry, idx) => {
      const name = getPokemonDisplayNames(entry.pokemon, locale).primary;
      const safeSprite = sanitizeUrl(entry.pokemon.sprite, DEFAULT_SUBSTITUTE_SPRITE);
      const colorStyle = getSlotColorStyle(entry.color);
      const zIndex = 10 + idx * 5;
      return `
        <img src="${safeSprite}" alt="${escapeHtml(name)}"
             style="${colorStyle} z-index: ${zIndex};"
             class="pin-avatar-img pin-avatar-themed w-8 h-8 sm:w-9 sm:h-9 rounded-full object-contain p-0.5 bg-black/80 border-2 filter drop-shadow" />
      `;
    })
    .join('');

  const overflowBadge = overflow > 0
    ? `<span style="z-index: 30;" class="pin-overflow-badge w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-900/95 border-2 border-amber-400 text-amber-200 text-[11px] font-mono font-bold flex items-center justify-center shadow-[0_0_10px_rgba(245,158,11,0.7)] flex-shrink-0">+${overflow}</span>`
    : '';

  return `<div class="flex items-center ${overlapClass} hover:space-x-0.5 transition-all">${avatarHtml}${overflowBadge}</div>`;
}

/**
 * Creates the HTML string for a Pokemon Avatar PinDivider element.
 */
export function createPinDividerHTML(group: PinDividerGroup): string {
  const locale = getLocale();
  const dict = t(locale);

  if (group.isMerged) {
    const detailsHtml = group.entries
      .map(entry => renderSlotDetailHTML(entry))
      .join('<div class="border-t border-white/10 my-2.5"></div>');

    return `
      <div class="speed-pin-divider pin-merged" data-pin="merged" data-pin-count="${group.entries.length}">
        <div class="divider-line line-merged"></div>
        <div class="col-base divider-cell"></div>
        <div class="col-sprites-container divider-cell"></div>
        <div class="col-dynamic divider-cell">
          <div class="pin-badge badge-merged group" tabindex="0">
            ${renderMergedAvatarsHTML(group.entries, locale)}
            <div class="pin-tooltip pin-tooltip-merged">
              <div class="text-xs font-bold text-amber-300 pb-1.5 mb-2 border-b border-amber-500/30 flex items-center justify-between gap-2">
                <span class="flex items-center gap-1.5">${Icons.pin} ${escapeHtml(dict.pinDivider.speedTieTitle)} (${group.entries.length})</span>
                <span class="font-mono text-amber-200 whitespace-nowrap">${escapeHtml(dict.pinDivider.speedLabel(group.speed))}</span>
              </div>
              ${detailsHtml}
            </div>
          </div>
        </div>
        <div class="col-benchmarks-container divider-cell"></div>
      </div>
    `;
  }

  const entry = group.entries[0];
  const primaryName = getPokemonDisplayNames(entry.pokemon, locale).primary;
  const colorStyle = getSlotColorStyle(entry.color);

  return `
    <div class="speed-pin-divider pin-themed" data-pin="${escapeHtml(entry.slotId)}" style="${colorStyle}">
      <div class="divider-line line-themed"></div>
      <div class="col-base divider-cell"></div>
      <div class="col-sprites-container divider-cell"></div>
      <div class="col-dynamic divider-cell">
        <div class="pin-badge badge-themed group" tabindex="0">
          <img src="${sanitizeUrl(entry.pokemon.sprite, DEFAULT_SUBSTITUTE_SPRITE)}" alt="${escapeHtml(primaryName)}"
               class="pin-avatar-img pin-avatar-themed w-9 h-9 sm:w-10 sm:h-10 rounded-full object-contain p-0.5 bg-black/80 border-2 filter drop-shadow cursor-pointer transition-transform hover:scale-115" />
          <div class="pin-tooltip">
            ${renderSlotDetailHTML(entry)}
          </div>
        </div>
      </div>
      <div class="col-benchmarks-container divider-cell"></div>
    </div>
  `;
}

let activeBadge: HTMLElement | null = null;
let pinnedBadge: HTMLElement | null = null;
let floatingTooltip: HTMLElement | null = null;
let floatingTooltipBody: HTMLElement | null = null;
let tooltipManagerInitialized = false;

/**
 * Forces the floating pin tooltip closed and clears pinned/active badge state.
 * Call before replacing or tearing down `.speed-pin-divider` elements so detached
 * badges never leave a stale tooltip frozen on screen.
 */
export function hidePinTooltip() {
  activeBadge = null;
  pinnedBadge = null;
  if (floatingTooltip) {
    floatingTooltip.classList.remove('is-visible', 'is-pinned');
  }
}

export function initPinTooltipManager() {
  if (typeof document === 'undefined' || tooltipManagerInitialized) return;
  tooltipManagerInitialized = true;

  function ensureFloatingTooltip(): { root: HTMLElement; body: HTMLElement } {
    let el = document.getElementById('floating-pin-tooltip');
    let body = el?.querySelector<HTMLElement>('.floating-pin-tooltip-body') ?? null;
    if (!el) {
      el = document.createElement('div');
      el.id = 'floating-pin-tooltip';
      el.className = 'floating-pin-tooltip';
      body = document.createElement('div');
      body.className = 'floating-pin-tooltip-body';
      el.appendChild(body);
      document.body.appendChild(el);
    } else if (!body) {
      body = document.createElement('div');
      body.className = 'floating-pin-tooltip-body';
      el.innerHTML = '';
      el.appendChild(body);
    }
    return { root: el, body };
  }

  function showTooltipForBadge(badge: HTMLElement, isPinned = false) {
    const template = badge.querySelector('.pin-tooltip');
    if (!template) return;

    const ensured = ensureFloatingTooltip();
    floatingTooltip = ensured.root;
    floatingTooltipBody = ensured.body;
    activeBadge = badge;
    if (isPinned) {
      pinnedBadge = badge;
    }
    floatingTooltipBody.innerHTML = template.innerHTML;

    if (badge.classList.contains('badge-merged')) {
      floatingTooltip.classList.add('pin-tooltip-merged');
    } else {
      floatingTooltip.classList.remove('pin-tooltip-merged');
    }

    if (pinnedBadge === badge) {
      floatingTooltip.classList.add('is-pinned');
    } else {
      floatingTooltip.classList.remove('is-pinned');
    }

    floatingTooltip.classList.add('is-visible');
    updatePosition();
  }

  function hideTooltip(force = false) {
    if (!force && pinnedBadge && activeBadge === pinnedBadge) {
      return;
    }
    activeBadge = null;
    if (force) {
      pinnedBadge = null;
    }
    if (floatingTooltip) {
      floatingTooltip.classList.remove('is-visible', 'is-pinned');
    }
  }

  function clearStalePinnedBadge() {
    if (pinnedBadge && !document.body.contains(pinnedBadge)) {
      hideTooltip(true);
    }
  }

  function updatePosition() {
    if (!activeBadge || !floatingTooltip || !floatingTooltipBody) return;
    if (!document.body.contains(activeBadge)) {
      hideTooltip(true);
      return;
    }
    const rect = activeBadge.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hideTooltip(true);
      return;
    }

    const viewportH = window.innerHeight || 800;
    const viewportW = window.innerWidth || 1280;
    const spaceAbove = Math.max(80, rect.top - 22);
    const spaceBelow = Math.max(80, viewportH - rect.bottom - 22);
    const preferBottom = spaceAbove < 220 && spaceBelow > spaceAbove;
    const availableSpace = preferBottom ? spaceBelow : spaceAbove;
    const maxBodyHeight = Math.max(80, Math.min(Math.floor(viewportH * 0.7), Math.floor(availableSpace)));
    floatingTooltipBody.style.maxHeight = `${maxBodyHeight}px`;

    const tipRect = floatingTooltip.getBoundingClientRect();
    const badgeCenter = rect.left + rect.width / 2;
    let left = badgeCenter - tipRect.width / 2;
    left = Math.max(12, Math.min(left, viewportW - tipRect.width - 12));

    const arrowOffset = Math.max(16, Math.min(badgeCenter - left, tipRect.width - 16));
    floatingTooltip.style.setProperty('--arrow-left', `${arrowOffset}px`);

    let top: number;
    if (preferBottom) {
      top = rect.bottom + 12;
      floatingTooltip.classList.add('tooltip-bottom');
    } else {
      top = rect.top - tipRect.height - 12;
      if (top < 10 && spaceBelow > spaceAbove) {
        top = rect.bottom + 12;
        floatingTooltip.classList.add('tooltip-bottom');
      } else {
        floatingTooltip.classList.remove('tooltip-bottom');
      }
    }

    // Clamp vertically within viewport so tall tooltips never overflow off-screen
    top = Math.max(10, Math.min(top, Math.max(10, viewportH - tipRect.height - 10)));

    floatingTooltip.style.left = `${left}px`;
    floatingTooltip.style.top = `${top}px`;
  }

  document.addEventListener('mouseover', (e) => {
    clearStalePinnedBadge();
    const target = e.target as HTMLElement | null;
    const badge = target?.closest('.pin-badge') as HTMLElement | null;
    if (badge && !pinnedBadge) {
      showTooltipForBadge(badge, false);
    }
  });

  document.addEventListener('mouseout', (e) => {
    const target = e.target as HTMLElement | null;
    const badge = target?.closest('.pin-badge') as HTMLElement | null;
    if (badge && activeBadge === badge && pinnedBadge !== badge) {
      const related = (e as MouseEvent).relatedTarget as HTMLElement | null;
      if (!badge.contains(related)) {
        hideTooltip(false);
      }
    }
  });

  document.addEventListener('click', (e) => {
    clearStalePinnedBadge();
    const target = e.target as HTMLElement | null;
    if (floatingTooltip && target && floatingTooltip.contains(target)) {
      return;
    }
    const badge = target?.closest('.pin-badge') as HTMLElement | null;
    if (badge) {
      e.stopPropagation();
      if (pinnedBadge === badge) {
        hideTooltip(true);
      } else {
        showTooltipForBadge(badge, true);
      }
      return;
    }
    if (pinnedBadge) {
      hideTooltip(true);
    }
  });

  document.addEventListener('focusin', (e) => {
    clearStalePinnedBadge();
    const target = e.target as HTMLElement | null;
    const badge = target?.closest('.pin-badge') as HTMLElement | null;
    if (badge && !pinnedBadge) {
      showTooltipForBadge(badge, false);
    }
  });

  document.addEventListener('focusout', (e) => {
    const target = e.target as HTMLElement | null;
    const badge = target?.closest('.pin-badge') as HTMLElement | null;
    if (badge && activeBadge === badge && pinnedBadge !== badge) {
      hideTooltip(false);
    }
  });

  // rAF-throttled position updates for scroll/resize to avoid layout thrashing
  let positionRafPending = false;
  const scheduleUpdatePosition = () => {
    if (!activeBadge || positionRafPending) return;
    positionRafPending = true;
    requestAnimationFrame(() => {
      positionRafPending = false;
      updatePosition();
    });
  };

  window.addEventListener('scroll', scheduleUpdatePosition, { passive: true });
  window.addEventListener('resize', scheduleUpdatePosition, { passive: true });
}

// Auto-init in browser environment
if (typeof window !== 'undefined') {
  initPinTooltipManager();
}
