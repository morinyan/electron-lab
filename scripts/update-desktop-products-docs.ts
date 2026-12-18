import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { format, resolveConfig } from 'prettier';
import {
  desktopCompanies,
  desktopProducts,
  desktopSources,
  desktopCompanyById,
  desktopSourceById,
  desktopProductStats,
  companyCountryLabels,
  companyKindLabels,
  productDomainLabels,
  deliveryLabels,
  productStatusLabels,
  stackConfidenceLabels,
  sourceVerificationLabels,
  productEvidenceLevel,
  DESKTOP_RESEARCH_DATE,
} from '../shared/desktop-products';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const docPath = path.join(projectRoot, 'docs/DESKTOP_PRODUCTS.md');
const nl = String.fromCharCode(10),
  slash = String.fromCharCode(92),
  tick = String.fromCharCode(96);
const e = (value: unknown) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll(slash, slash + slash)
    .replaceAll(String.fromCharCode(13), ' ')
    .replaceAll(nl, ' ')
    .replaceAll('|', slash + '|')
    .replaceAll('[', slash + '[')
    .replaceAll(tick, slash + tick)
    .replaceAll(String.fromCharCode(0), '');
const code = (id: string) => tick + id + tick;
const link = (label: string, url: string) => '[' + e(label) + '](<' + url + '>)';
const table = (headers: string[], rows: string[][]) =>
  '| ' +
  headers.join(' | ') +
  ' |' +
  nl +
  '| ' +
  headers.map(() => '---').join(' | ') +
  ' |' +
  nl +
  rows.map((row) => '| ' + row.join(' | ') + ' |').join(nl) +
  nl;
const sourceKinds: Record<string, string> = {
  'official-product': '官方产品',
  'official-doc': '官方文档',
  'official-engineering': '官方工程文章',
  'official-source': '官方源码',
  'release-notes': '发行说明',
  secondary: '公开报道',
};
const claimCategories: Record<string, string> = {
  shell: '外壳',
  language: '语言',
  ui: '界面',
  engine: '引擎',
  service: '服务',
};
const supportLabels: Record<string, string> = {
  existence: '产品存在',
  features: '功能',
  platforms: '平台',
  stack: '技术',
  ownership: '主体归属',
  status: '产品状态',
};
const countries = ['CN', 'US'] as const;
const count = <T>(entries: T[], selector: (entry: T) => string) => {
  const result: Record<string, number> = {};
  for (const entry of entries) {
    const key = selector(entry);
    result[key] = (result[key] ?? 0) + 1;
  }
  return result;
};
const deliveryCounts = count(desktopProducts, (entry) => entry.delivery),
  stateCounts = count(desktopProducts, (entry) => entry.status),
  claimCounts = count(desktopProducts, productEvidenceLevel),
  readCounts = count(desktopSources, (entry) => entry.verification);
let content =
  '研究日期 **' +
  DESKTOP_RESEARCH_DATE +
  '**；本快照包含 **' +
  desktopProductStats.companies +
  ' 个企业研究分组、' +
  desktopProductStats.products +
  ' 条产品记录、' +
  desktopProductStats.sources +
  ' 条来源**。中国 ' +
  desktopProductStats.chinaCompanies +
  ' 个企业分组 / ' +
  desktopProductStats.chinaProducts +
  ' 条产品，美国 ' +
  desktopProductStats.usCompanies +
  ' 个企业分组 / ' +
  desktopProductStats.usProducts +
  ' 条产品。企业分组、品牌、套件、组件与安装包使用不同计数口径。' +
  nl +
  nl;
content += table(
  ['维度', '分类', '记录数'],
  [
    ...Object.entries(deliveryLabels).map(([id, title]) => [
      '交付形式',
      e(title),
      String(deliveryCounts[id] ?? 0),
    ]),
    ...Object.entries(productStatusLabels).map(([id, title]) => [
      '产品状态',
      e(title),
      String(stateCounts[id] ?? 0),
    ]),
    ...Object.entries(stackConfidenceLabels).map(([id, title]) => [
      '产品技术证据',
      e(title),
      String(claimCounts[id] ?? 0),
    ]),
    ...Object.entries(sourceVerificationLabels).map(([id, title]) => [
      '来源读取级别',
      e(title),
      String(readCounts[id] ?? 0),
    ]),
  ],
);
content +=
  nl +
  '技术证据按每个产品已有声明的最高类别归类；“具有技术栈资料”只表示至少一条声明有依据，不表示完整技术栈、所有平台或当前所有发行版已确认。来源读取数量也不表示下载或安装验证数量。' +
  nl +
  nl;
content += '### 企业覆盖表' + nl + nl;
content += table(
  [
    '企业 ID',
    '企业 / 集团',
    '国家',
    '企业类型',
    '简介',
    '集团、品牌与主体说明',
    '产品记录数',
    '官网',
  ],
  desktopCompanies.map((company) => [
    code(company.id),
    e(company.name) +
      ((company.aliases?.length ?? 0) > 0 ? '<br>别名：' + company.aliases!.map(e).join('、') : ''),
    companyCountryLabels[company.country],
    companyKindLabels[company.kind],
    e(company.description),
    e(company.ownershipNote || '按本目录开发运营主体归组；未另列集团说明。'),
    String(desktopProducts.filter((product) => product.companyId === company.id).length),
    link('官网', company.website),
  ]),
);
for (const country of countries) {
  content += nl + '### ' + companyCountryLabels[country] + '企业产品表' + nl + nl;
  const products = desktopProducts.filter(
    (product) => desktopCompanyById.get(product.companyId)?.country === country,
  );
  content += table(
    [
      '产品 ID',
      '企业 / 产品',
      '简介',
      '领域 / 产品类型',
      '平台 / 交付 / 状态',
      '主要功能',
      '技术栈、证据与范围',
      '研究备注 / 关联场景',
      '官网与证据',
    ],
    products.map((product) => [
      code(product.id),
      e(desktopCompanyById.get(product.companyId)!.name) +
        '<br>**' +
        e(product.name) +
        '**' +
        ((product.aliases?.length ?? 0) > 0
          ? '<br>别名：' + product.aliases!.map(e).join('、')
          : ''),
      e(product.description),
      productDomainLabels[product.domain] + '<br>' + e(product.productType),
      product.platforms.join(' / ') +
        '<br>' +
        deliveryLabels[product.delivery] +
        '；' +
        productStatusLabels[product.status],
      product.features.map(e).join('；'),
      product.stack
        .map(
          (claim) =>
            e(claim.name) +
            ' [' +
            claimCategories[claim.category] +
            ' / ' +
            stackConfidenceLabels[claim.confidence] +
            ']<br>' +
            e(claim.scope) +
            (claim.sourceIds.length
              ? '<br>技术证据：' +
                claim.sourceIds.map((id) => link(id, desktopSourceById.get(id)!.url)).join('、')
              : ''),
        )
        .join('<br><br>'),
      e(product.notes) + '<br>场景：' + product.scenarioIds.map(code).join('、'),
      link('产品官网', product.website) +
        '<br>' +
        product.sourceIds.map((id) => link(id, desktopSourceById.get(id)!.url)).join('<br>'),
    ]),
  );
}
content +=
  nl +
  '### 完整来源与核查索引' +
  nl +
  nl +
  '以下条目的核查日期均为 ' +
  DESKTOP_RESEARCH_DATE +
  '。产品表中的来源 ID 对应此表；读取级别、支持字段与证据范围单独保留，便于离线审阅和继续复核。' +
  nl +
  nl;
content += table(
  ['来源 ID', '资料与 URL', '来源类型', '读取级别', '支持字段', '已记录的内容与适用范围'],
  desktopSources.map((source) => [
    code(source.id),
    link(source.title, source.url),
    sourceKinds[source.kind],
    sourceVerificationLabels[source.verification],
    source.supports.map((field) => supportLabels[field]).join('、'),
    e(source.note),
  ]),
);
const start = '<!-- desktop-catalog-snapshot:start -->',
  end = '<!-- desktop-catalog-snapshot:end -->';
const original = readFileSync(docPath, 'utf8'),
  startIndex = original.indexOf(start),
  endIndex = original.indexOf(end);
if (startIndex < 0 || endIndex <= startIndex) throw new Error('Snapshot markers missing');
const document =
  original.slice(0, startIndex + start.length) + nl + nl + content + nl + original.slice(endIndex);
async function writeDocument() {
  writeFileSync(
    docPath,
    await format(document, { ...(await resolveConfig(docPath)), parser: 'markdown' }),
  );
  process.stdout.write(JSON.stringify(desktopProductStats) + nl);
}
void writeDocument().catch((error: unknown) => {
  process.stderr.write(String(error) + nl);
  process.exitCode = 1;
});
