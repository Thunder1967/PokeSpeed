export interface PokemonSpeedData {
  id: number;                // 全國圖鑑編號
  formId: string;            // 形態唯一代號
  nameZh: string;            // 繁體中文名稱
  nameEn: string;            // 英文名稱
  baseSpeed: number;         // 該形態專屬速度種族值
  sprite: string;            // 官方點陣/圖標檔名或 URL
  usageRankSingle: number;   // 單打環境使用率排名
  usageRankDouble: number;   // 雙打環境使用率排名
}

export type SpeedTableData = Record<number, PokemonSpeedData[]>;

export type RankingMode = 'single' | 'double';

export interface SlotColorTheme {
  /** 色票代號（如 'emerald', 'violet', ..., 'hsl-...'） */
  id: string;
  /** 主色（用於 --slot-color，線條、圓點、滑桿 accent） */
  hex: string;
  /** 柔光色（用於 --slot-glow，圖釘頭像與分水嶺光暈） */
  glowRgba: string;
  /** 淺底背景（用於 --slot-bg-soft，徽章與啟用按鈕） */
  softBgRgba: string;
  /** 邊框色（用於 --slot-border，卡片與選取框邊框） */
  borderRgba: string;
  /** 文字強調色（用於 --slot-text，標題與實數徽章文字） */
  textHex: string;
}

export interface SlotState {
  evs: number; // 0 ~ 32
  nature: 1.1 | 1.0 | 0.9;
  stages: number; // -6 to +6
  isTailwind: boolean;
  isScarf: boolean;
  isAbilityBoost: boolean; // e.g. Swift Swim
  abilityMultiplier: number; // e.g. 2.0 or 1.5
  isParalyzed: boolean;
  baseSpeed?: number;
  pokemon?: PokemonSpeedData | null;
}

export interface ComparisonSlot extends SlotState {
  /** 唯一識別碼（如 'slot-1', 'slot-2'...），作為 Keyed DOM 比對鍵值 */
  id: string;
  /** 建立時分配的固定色票（刪除其他槽位時原色維持不變） */
  color: SlotColorTheme;
}

export interface BattleState {
  /** 僅控制使用率排名排序（速線表同種族值排序、搜尋下拉建議排序） */
  rankingMode: RankingMode;
  activeFormat: string;
  /** 敵方基準設定（套用至表格所有種族值列） */
  enemy: SlotState;
  /** 動態我方比較槽位清單（預設 1 個、至少 1 個、不設上限） */
  comparisonSlots: ComparisonSlot[];
  /** 手動點擊標色的基準種族值（null 代表未標色；標色範圍為 baseSpeed >= highlightedBaseSpeed） */
  highlightedBaseSpeed: number | null;
}
