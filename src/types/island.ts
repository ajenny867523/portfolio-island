export type IslandWorkType =
  | 'hub'
  | 'gemini-game'
  | 'kodu-game'
  | 'gas-app'
  | 'google-sites';

export type LandmarkStyle =
  | 'hub'
  | 'arcade'
  | 'christmas'
  | 'kodu'
  | 'english'
  | 'music'
  | 'lightbulb'
  | 'gallery'
  | 'maze'
  | 'recycle'
  | 'observatory';

export interface EmbedTab {
  label: string;
  url: string;
  toolbarTitle: string;
  kind?: 'iframe' | 'pdf' | 'external-card' | 'document-preview';
  externalUrl?: string;
  externalText?: string;
  previewImage?: string;
  previewCaption?: string;
  downloadFileName?: string;
  scopeBadge?: string;
  cardHeadline?: string;
  cardSummary?: string;
  flowSteps?: { emoji: string; title: string; subtitle: string }[];
}

export interface KoduRule {
  when: string;
  doAction: string;
  badge: string;
}

export interface SitePreviewPage {
  title: string;
  path: string;
  summary: string;
  accent: string;
  blocks: string[];
  imageUrl?: string;
}

export interface GalleryPhoto {
  url: string;
  caption: string;
}

export interface IslandWork {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  type: IslandWorkType;
  landmark: LandmarkStyle;
  accentColor: string;
  grassTint?: string;
  treeStyle?: 'pine' | 'round' | 'sakura' | 'mixed';
  year: string;
  tags: string[];
  description: string;
  highlights: string[];
  npcQuote: string;
  /** 內嵌網址（單一作品直接內嵌） */
  embedUrl?: string;
  /** 多分頁內嵌作品（例如：解謎遊戲＋密碼鎖＋簡報 PDF，或 WebAR＋GAS 課程頁） */
  embedTabs?: EmbedTab[];
  /** 外連網址（Google Sites、GAS 網頁應用程式或完整實機影片連結） */
  externalUrl?: string;
  /** 右上角外連按鈕文字（預設「開啟正式網站」） */
  externalLabel?: string;
  /** GAS 作品是否嘗試使用 iframe 內嵌顯示 */
  allowEmbed?: boolean;
  /** Kodu 遊戲實機錄影（MP4 或 YouTube 嵌入連結）；留空則顯示示範預覽動畫 */
  videoUrl?: string;
  /** Kodu 遊戲精選宣傳照集（可輪播吸引訪客下載） */
  gallery?: GalleryPhoto[];
  /** 內建 Three.js 3D 網頁試玩版 ID */
  playable3dId?: 'jenny-world-3d';
  /** Gemini 2D 網頁試玩版網址（例如 ./games/jenny-world-2d.html） */
  playable2dUrl?: string;
  /** Kodu 專案檔下載連結（如 ./downloads/my-game.Kodu2） */
  downloadUrl?: string;
  downloadLabel?: string;
  /** Kodu 程式邏輯積木（When / Do）展示 */
  koduRules?: KoduRule[];
  /** 操作提示標籤 */
  controlsHint?: string[];
  /** Google Sites 模擬瀏覽器分頁預覽（可填入 imageUrl 換成真實截圖） */
  sitePages?: SitePreviewPage[];
}

export interface OwnerProfile {
  islandBrand: string;
  islandSubtitle: string;
  ownerName: string;
  ownerTitle: string;
  bio: string;
  skills: string[];
  motto: string;
  contactHint: string;
}

export const WORK_TYPE_META: Record<
  IslandWorkType,
  { label: string; shortLabel: string; color: string; bg: string; emoji: string }
> = {
  hub: {
    label: '島主廣場',
    shortLabel: '主島',
    color: '#d97706',
    bg: '#fef3c7',
    emoji: '🏝️',
  },
  'gemini-game': {
    label: 'Gemini 互動遊戲',
    shortLabel: 'Gemini 遊戲',
    color: '#7c3aed',
    bg: '#ede9fe',
    emoji: '🎮',
  },
  'kodu-game': {
    label: 'Kodu 3D 遊戲',
    shortLabel: 'Kodu 遊戲',
    color: '#059669',
    bg: '#d1fae5',
    emoji: '🤖',
  },
  'gas-app': {
    label: 'GAS 網頁工具',
    shortLabel: 'GAS 作品',
    color: '#2563eb',
    bg: '#dbeafe',
    emoji: '⚙️',
  },
  'google-sites': {
    label: 'Google Sites 網站',
    shortLabel: 'Google Sites',
    color: '#e11d48',
    bg: '#ffe4e6',
    emoji: '🌐',
  },
};
