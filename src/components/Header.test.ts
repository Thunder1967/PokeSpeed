import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHeader } from './Header';
import { battleStore } from '../store/battleState';
import { AppConfig } from '../config/appConfig';
import { setLocale, t } from '../i18n';

describe('Header Component & Season Switcher', () => {
  let container: HTMLElement;
  let cleanup: (() => void) | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    localStorage.clear();
    setLocale('zh-TW');
    battleStore.reset();
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    container.remove();
    vi.restoreAllMocks();
  });

  it('renders season dropdowns with all available seasons', () => {
    cleanup = renderHeader(container);

    const selectDesktop = container.querySelector('#season-select') as HTMLSelectElement | null;
    const selectMobile = container.querySelector('#season-select-m') as HTMLSelectElement | null;

    expect(selectDesktop).not.toBeNull();
    expect(selectMobile).not.toBeNull();

    const expectedCount = AppConfig.season.availableSeasons.length;
    expect(selectDesktop?.options.length).toBe(expectedCount);
    expect(selectMobile?.options.length).toBe(expectedCount);
    expect(selectDesktop?.value).toBe(AppConfig.season.currentSeason);
  });

  it('updates battleStore activeFormat when season selector changes', () => {
    cleanup = renderHeader(container);

    const selectDesktop = container.querySelector('#season-select') as HTMLSelectElement;
    expect(selectDesktop).not.toBeNull();

    selectDesktop.value = 'champion-m-b';
    selectDesktop.dispatchEvent(new Event('change'));

    expect(battleStore.get().activeFormat).toBe('champion-m-b');
  });

  it('synchronizes select value when battleStore activeFormat changes externally', async () => {
    cleanup = renderHeader(container);

    const selectDesktop = container.querySelector('#season-select') as HTMLSelectElement;
    const selectMobile = container.querySelector('#season-select-m') as HTMLSelectElement;

    battleStore.setActiveFormat('champion-m-b');

    await new Promise(resolve => requestAnimationFrame(resolve));

    expect(selectDesktop.value).toBe('champion-m-b');
    expect(selectMobile.value).toBe('champion-m-b');
  });

  it('updates season dropdown text and ranking mode tooltip when locale changes', () => {
    cleanup = renderHeader(container);

    const selectDesktop = container.querySelector('#season-select') as HTMLSelectElement;
    const btnSingle = container.querySelector('#btn-mode-single') as HTMLButtonElement;
    expect(selectDesktop.options[0].textContent).toBe(AppConfig.season.availableSeasons[0].nameZh);
    expect(btnSingle.title).toBe(t('zh-TW').common.rankingModeTooltip);

    setLocale('en');
    expect(selectDesktop.options[0].textContent).toBe(AppConfig.season.availableSeasons[0].nameEn);
    expect(btnSingle.title).toBe(t('en').common.rankingModeTooltip);
  });

  it('toggles rankingMode without altering comparison slots', () => {
    battleStore.addComparisonSlot();
    cleanup = renderHeader(container);

    const btnDouble = container.querySelector('#btn-mode-double') as HTMLButtonElement;
    expect(btnDouble).not.toBeNull();

    btnDouble.click();
    expect(battleStore.get().rankingMode).toBe('double');
    expect(battleStore.get().comparisonSlots.length).toBe(2);

    const btnSingle = container.querySelector('#btn-mode-single') as HTMLButtonElement;
    btnSingle.click();
    expect(battleStore.get().rankingMode).toBe('single');
    expect(battleStore.get().comparisonSlots.length).toBe(2);
  });
});
