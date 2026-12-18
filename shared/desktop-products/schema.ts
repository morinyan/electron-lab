/** Research records are independent of installed user applications and the business workspace. */
export type CompanyCountry = 'CN' | 'US';
export type CompanyKind = 'internet' | 'software' | 'hardware' | 'industrial' | 'finance' | 'media';
export type DesktopPlatform = 'Windows' | 'macOS' | 'Linux';
export type ProductDomain =
  | 'office'
  | 'communication'
  | 'creation'
  | 'media'
  | 'development'
  | 'ai'
  | 'files'
  | 'security'
  | 'gaming'
  | 'system'
  | 'industry'
  | 'finance';
export type ProductDelivery = 'desktop' | 'suite-component' | 'pwa' | 'cli';
export type ProductStatus =
  'available' | 'limited' | 'discontinued' | 'historical' | 'needs-verification';
export type SourceKind =
  | 'official-product'
  | 'official-doc'
  | 'official-engineering'
  | 'official-source'
  | 'release-notes'
  | 'secondary';
export type SourceVerification = 'read' | 'search' | 'unverified';
export type StackConfidence = 'confirmed' | 'source' | 'reported' | 'unknown';
export interface DesktopCompany {
  id: string;
  name: string;
  country: CompanyCountry;
  kind: CompanyKind;
  description: string;
  website: string;
  aliases?: string[];
  /** Explain subsidiaries, cross-border ownership, or the reason for this country grouping. */
  ownershipNote?: string;
}
export interface DesktopResearchSource {
  id: string;
  title: string;
  url: string;
  kind: SourceKind;
  supports: ('existence' | 'features' | 'platforms' | 'stack' | 'ownership' | 'status')[];
  verification: SourceVerification;
  checkedAt: string;
  /** A read confirms only the recorded passage, rather than every future product version. */
  note: string;
}
export interface DesktopStackClaim {
  name: string;
  category: 'shell' | 'language' | 'ui' | 'engine' | 'service';
  confidence: StackConfidence;
  /** Identify platform, version, historical evidence, or explicitly unknown scope. */
  scope: string;
  sourceIds: string[];
}
export interface DesktopProduct {
  id: string;
  companyId: string;
  name: string;
  aliases?: string[];
  description: string;
  domain: ProductDomain;
  productType: string;
  platforms: DesktopPlatform[];
  delivery: ProductDelivery;
  status: ProductStatus;
  features: string[];
  stack: DesktopStackClaim[];
  sourceIds: string[];
  website: string;
  /** A dated inventory is not a claim that an installer was executed or reverse engineered. */
  checkedAt: string;
  notes: string;
  /** Stable business-map IDs let learners compare public product needs with this project's labs. */
  scenarioIds: string[];
}
export const DESKTOP_RESEARCH_DATE = '2026-12-18';
export const companyCountryLabels = { CN: '中国', US: '美国' } as const;
export const companyKindLabels: Record<CompanyKind, string> = {
  internet: '互联网企业',
  software: '软件企业',
  hardware: '硬件与设备',
  industrial: '工业与工程',
  finance: '金融企业',
  media: '媒体与娱乐',
};
export const productDomainLabels: Record<ProductDomain, string> = {
  office: '办公与知识',
  communication: '通信与协作',
  creation: '设计与创作',
  media: '影音与阅读',
  development: '开发与数据',
  ai: 'AI 与 Agent',
  files: '文件与云同步',
  security: '安全与隐私',
  gaming: '游戏与平台',
  system: '系统与设备',
  industry: '工业与工程',
  finance: '金融与交易',
};
export const deliveryLabels: Record<ProductDelivery, string> = {
  desktop: '独立桌面应用',
  'suite-component': '套件桌面组件',
  pwa: 'PWA / 网页安装',
  cli: '命令行工具',
};
export const productStatusLabels: Record<ProductStatus, string> = {
  available: '官网提供',
  limited: '条件提供',
  discontinued: '已停止服务',
  historical: '历史产品',
  'needs-verification': '需进一步核实',
};
export const sourceVerificationLabels: Record<SourceVerification, string> = {
  read: '已读取资料',
  search: '检索线索',
  unverified: '待读取核实',
};
export const stackConfidenceLabels: Record<StackConfidence, string> = {
  confirmed: '官方说明',
  source: '公开源码',
  reported: '公开报道',
  unknown: '未确认',
};
