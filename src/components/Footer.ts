import { AppConfig } from '../config/appConfig';
import { getFormatMetadata } from '../data/formats';
import { getLocale, subscribeLocale, t } from '../i18n';
import { battleStore } from '../store/battleState';
import { escapeHtml } from '../utils/security';

export function getAppVersion(): string {
  return typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';
}

export function renderFooter(container: HTMLElement): () => void {
  let renderedFormat = '';

  const render = () => {
    const locale = getLocale();
    const dict = t(locale);
    const activeFormat = battleStore.get().activeFormat;
    renderedFormat = activeFormat;

    const season = AppConfig.season.availableSeasons.find(s => s.id === activeFormat);
    const seasonLabel = season
      ? locale === 'zh-TW'
        ? season.nameZh
        : season.nameEn
      : activeFormat;

    const meta = getFormatMetadata(activeFormat);
    const versionText = `v${escapeHtml(getAppVersion())}`;

    let rankingValueHtml: string;
    if (meta.rankingsUpdatedAt) {
      const dateStr = escapeHtml(meta.rankingsUpdatedAt);
      const monthPart = meta.smogonMonth
        ? ` <span class="text-gray-500">(${escapeHtml(dict.common.rankingsMonthSuffix(meta.smogonMonth))})</span>`
        : '';
      rankingValueHtml = `<span class="text-gray-300 font-mono">${dateStr}</span>${monthPart}`;
    } else {
      rankingValueHtml = `<span class="text-amber-400/80">${escapeHtml(dict.common.rankingsPending)}</span>`;
    }

    container.innerHTML = `
      <footer class="w-full border-t border-white/5 bg-black/20 mt-auto">
        <div class="w-full max-w-7xl mx-auto px-3 sm:px-4 py-3 flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1.5 text-xs text-gray-400">
          <div class="flex items-center gap-2">
            <span class="font-semibold text-gray-300">${escapeHtml(dict.common.appTitle)}</span>
            <span id="footer-app-version" class="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[11px] text-blue-300">${versionText}</span>
            <span class="text-gray-600" aria-hidden="true">·</span>
            <span id="footer-season-name" class="text-gray-300">${escapeHtml(seasonLabel)}</span>
          </div>
          <div id="footer-ranking-updated" class="flex items-center gap-1.5">
            <span>${escapeHtml(dict.common.rankingsUpdatedLabel)}:</span>
            ${rankingValueHtml}
          </div>
        </div>
      </footer>
    `;
  };

  render();

  const unsubscribeStore = battleStore.subscribe(state => {
    if (state.activeFormat !== renderedFormat) {
      render();
    }
  });

  const unsubscribeLocale = subscribeLocale(() => {
    render();
  });

  return () => {
    unsubscribeStore();
    unsubscribeLocale();
  };
}
