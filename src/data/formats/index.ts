import championMD from './champion-m-d.json';
import championMC from './champion-m-c.json';
import { SpeedTableData } from '../../types/pokemon';
import championMB from './champion-m-b.json';
import formatMetadataRaw from './metadata.json';
import { AppConfig } from '../../config/appConfig';

export { championMD, championMC, championMB };

export interface FormatRankingMetadata {
  /** 最近一次更新該賽季天梯排名的日期 (YYYY-MM-DD)，尚無資料為 null */
  rankingsUpdatedAt: string | null;
  /** 對應之 Smogon 統計月份 (YYYY-MM)，尚無資料為 null */
  smogonMonth: string | null;
}

export const formatMetadataRegistry: Record<string, FormatRankingMetadata> =
  formatMetadataRaw as Record<string, FormatRankingMetadata>;

export function getFormatMetadata(formatId: string): FormatRankingMetadata {
  return (
    formatMetadataRegistry[formatId] || {
      rankingsUpdatedAt: null,
      smogonMonth: null,
    }
  );
}

export const formatDataRegistry: Record<string, SpeedTableData> = {
  'champion-m-d': championMD as unknown as SpeedTableData,
  'champion-m-c': championMC as unknown as SpeedTableData,
  'champion-m-b': championMB as unknown as SpeedTableData,
};

/**
 * 依據 formatId 取得對應賽季之速線資料
 * 若未匹配則回退至預設賽季資料 (動態參照 AppConfig.season.currentSeason)
 */
export function getFormatData(
  formatId: string,
  fallbackId: string = AppConfig.season.currentSeason
): SpeedTableData {
  return (
    formatDataRegistry[formatId] ||
    formatDataRegistry[fallbackId] ||
    formatDataRegistry[AppConfig.season.currentSeason] ||
    (championMB as unknown as SpeedTableData)
  );
}
