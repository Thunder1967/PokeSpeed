import { describe, it, expect, beforeEach } from 'vitest';
import { renderFooter, getAppVersion } from './Footer';
import { battleStore } from '../store/battleState';
import { setLocale } from '../i18n';

function nextFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

describe('Footer component', () => {
  beforeEach(async () => {
    localStorage.clear();
    setLocale('zh-TW');
    battleStore.set(s => {
      s.activeFormat = 'champion-m-d';
    });
    await nextFrame();
  });

  it('displays the injected app version and pending state for M-D', () => {
    const container = document.createElement('div');
    const cleanup = renderFooter(container);

    const versionEl = container.querySelector('#footer-app-version');
    expect(versionEl?.textContent).toBe(`v${getAppVersion()}`);
    expect(container.querySelector('#footer-season-name')?.textContent).toBe('Regulation M-D');
    expect(container.querySelector('#footer-ranking-updated')?.textContent).toContain('尚無統計資料');

    cleanup();
  });

  it('updates ranking date reactively when season changes', async () => {
    const container = document.createElement('div');
    const cleanup = renderFooter(container);

    battleStore.set(s => {
      s.activeFormat = 'champion-m-c';
    });
    await nextFrame();

    expect(container.querySelector('#footer-season-name')?.textContent).toBe('Regulation M-C');
    const rankingText = container.querySelector('#footer-ranking-updated')?.textContent || '';
    expect(rankingText).toContain('2026-12-06');
    expect(rankingText).toContain('2026-11');

    cleanup();
  });

  it('updates labels reactively when locale switches to en', async () => {
    battleStore.set(s => {
      s.activeFormat = 'champion-m-c';
    });
    await nextFrame();

    const container = document.createElement('div');
    const cleanup = renderFooter(container);

    setLocale('en');
    const rankingText = container.querySelector('#footer-ranking-updated')?.textContent || '';
    expect(rankingText).toContain('Rankings Updated');
    expect(rankingText).toContain('2026-11 data');

    battleStore.set(s => {
      s.activeFormat = 'champion-m-d';
    });
    await nextFrame();
    expect(container.querySelector('#footer-ranking-updated')?.textContent).toContain('Pending data');

    cleanup();
  });
});
