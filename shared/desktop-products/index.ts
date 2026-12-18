import { cnCompanies, cnProducts, cnSources } from './china';
import { usCompanies, usProducts, usSources } from './us';
import type {
  CompanyCountry,
  CompanyKind,
  DesktopCompany,
  DesktopPlatform,
  DesktopProduct,
  ProductDelivery,
  ProductDomain,
  ProductStatus,
  SourceVerification,
  StackConfidence,
} from './schema';
import {
  companyCountryLabels,
  companyKindLabels,
  DESKTOP_RESEARCH_DATE,
  deliveryLabels,
  productDomainLabels,
  productStatusLabels,
  stackConfidenceLabels,
} from './schema';
export * from './schema';

export const desktopCompanies = [...cnCompanies, ...usCompanies];
export const desktopProducts = [...cnProducts, ...usProducts];
export const desktopSources = [...cnSources, ...usSources];
export const desktopCompanyById = new Map(desktopCompanies.map((entry) => [entry.id, entry]));
export const desktopProductById = new Map(desktopProducts.map((entry) => [entry.id, entry]));
export const desktopSourceById = new Map(desktopSources.map((entry) => [entry.id, entry]));

export interface DesktopProductFilters {
  query?: string;
  country?: CompanyCountry;
  companyId?: string;
  companyKind?: CompanyKind;
  domain?: ProductDomain;
  platform?: DesktopPlatform;
  status?: ProductStatus;
  delivery?: ProductDelivery;
  stackConfidence?: StackConfidence;
  sourceVerification?: SourceVerification;
  technology?: string;
  sort?: 'company' | 'name' | 'evidence';
}
const compareText = (a: string, b: string) => a.localeCompare(b, 'zh-CN');
const normal = (value: string) => value.trim().toLocaleLowerCase();
const includes = (needle: string, haystack: string) => normal(haystack).includes(normal(needle));

export function productEvidenceLevel(product: DesktopProduct): StackConfidence {
  for (const confidence of ['confirmed', 'source', 'reported'] as const)
    if (product.stack.some((claim) => claim.confidence === confidence)) return confidence;
  return 'unknown';
}

export function filterDesktopProducts(
  filters: DesktopProductFilters = {},
  products: DesktopProduct[] = desktopProducts,
): DesktopProduct[] {
  const result = products.filter((product) => {
    const company = desktopCompanyById.get(product.companyId);
    if (!company) return false;
    if (filters.country && company.country !== filters.country) return false;
    if (filters.companyId && company.id !== filters.companyId) return false;
    if (filters.companyKind && company.kind !== filters.companyKind) return false;
    if (filters.domain && product.domain !== filters.domain) return false;
    if (filters.platform && !product.platforms.includes(filters.platform)) return false;
    if (filters.status && product.status !== filters.status) return false;
    if (filters.delivery && product.delivery !== filters.delivery) return false;
    if (
      filters.stackConfidence &&
      !product.stack.some((claim) => claim.confidence === filters.stackConfidence)
    )
      return false;
    if (
      filters.sourceVerification &&
      !product.sourceIds.some(
        (id) => desktopSourceById.get(id)?.verification === filters.sourceVerification,
      )
    )
      return false;
    if (
      filters.technology &&
      !product.stack.some(
        (claim) => claim.confidence !== 'unknown' && includes(filters.technology!, claim.name),
      )
    )
      return false;
    if (filters.query) {
      const text = [
        product.id,
        product.name,
        ...(product.aliases ?? []),
        product.description,
        product.productType,
        company.name,
        ...(company.aliases ?? []),
        company.description,
        company.ownershipNote ?? '',
        companyCountryLabels[company.country],
        companyKindLabels[company.kind],
        productDomainLabels[product.domain],
        deliveryLabels[product.delivery],
        productStatusLabels[product.status],
        ...product.platforms,
        ...product.features,
        product.notes,
        ...product.scenarioIds,
        ...product.stack.flatMap((claim) =>
          claim.confidence === 'unknown'
            ? [stackConfidenceLabels[claim.confidence]]
            : [claim.name, claim.scope, stackConfidenceLabels[claim.confidence]],
        ),
      ].join(' ');
      if (!includes(filters.query, text)) return false;
    }
    return true;
  });
  const ranks: Record<StackConfidence, number> = {
    confirmed: 0,
    source: 1,
    reported: 2,
    unknown: 3,
  };
  return result.sort((a, b) => {
    if (filters.sort === 'evidence') {
      const rank = ranks[productEvidenceLevel(a)] - ranks[productEvidenceLevel(b)];
      if (rank) return rank;
    }
    if (filters.sort !== 'name') {
      const byCompany = compareText(
        desktopCompanyById.get(a.companyId)!.name,
        desktopCompanyById.get(b.companyId)!.name,
      );
      if (byCompany) return byCompany;
    }
    return compareText(a.name, b.name);
  });
}

export function companiesForProducts(products: DesktopProduct[]): DesktopCompany[] {
  const ids = new Set(products.map((product) => product.companyId));
  return desktopCompanies
    .filter((company) => ids.has(company.id))
    .sort((a, b) => compareText(a.name, b.name));
}

export const desktopProductStats = {
  companies: desktopCompanies.length,
  products: desktopProducts.length,
  sources: desktopSources.length,
  chinaCompanies: cnCompanies.length,
  chinaProducts: cnProducts.length,
  usCompanies: usCompanies.length,
  usProducts: usProducts.length,
  documentedStackProducts: desktopProducts.filter(
    (product) => productEvidenceLevel(product) !== 'unknown',
  ).length,
  readSources: desktopSources.filter((source) => source.verification === 'read').length,
};

export const desktopTechnologyNames = [
  ...new Set(
    desktopProducts.flatMap((product) =>
      product.stack.filter((claim) => claim.confidence !== 'unknown').map((claim) => claim.name),
    ),
  ),
].sort(compareText);

/** Only explicit research URLs extend the existing HTTPS policy; no wildcard hosts are added. */
export const desktopResearchHosts = [
  ...new Set(
    [
      ...desktopCompanies.map((company) => company.website),
      ...desktopProducts.map((product) => product.website),
      ...desktopSources.map((source) => source.url),
    ].map((value) => new URL(value).hostname),
  ),
];

export function desktopProductsCsv(products: DesktopProduct[]): string {
  const rows: unknown[][] = [
    [
      '产品ID',
      '企业',
      '企业归属',
      '企业类型',
      '产品名称',
      '别名',
      '简介',
      '领域',
      '产品类型',
      '形态',
      '平台',
      '状态',
      '主要功能',
      '技术栈及证据',
      '技术栈范围',
      '研究说明',
      '业务场景ID',
      '产品官网',
      '资料来源',
      '资料核实',
      '核查日期',
    ],
    ...products.map((product) => {
      const company = desktopCompanyById.get(product.companyId)!;
      return [
        product.id,
        company.name,
        companyCountryLabels[company.country],
        companyKindLabels[company.kind],
        product.name,
        (product.aliases ?? []).join(' / '),
        product.description,
        productDomainLabels[product.domain],
        product.productType,
        deliveryLabels[product.delivery],
        product.platforms.join(' / '),
        productStatusLabels[product.status],
        product.features.join(' / '),
        product.stack
          .map((claim) => claim.name + ' [' + stackConfidenceLabels[claim.confidence] + ']')
          .join(' / '),
        product.stack.map((claim) => claim.scope).join(' / '),
        product.notes,
        product.scenarioIds.join(' / '),
        product.website,
        product.sourceIds.map((id) => desktopSourceById.get(id)?.url ?? id).join(' / '),
        product.sourceIds.map((id) => desktopSourceById.get(id)?.verification ?? id).join(' / '),
        product.checkedAt,
      ];
    }),
  ];
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((value) => {
            let text = String(value ?? '');
            if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
            return '"' + text.replace(/"/g, '""') + '"';
          })
          .join(','),
      )
      .join('\r\n')
  );
}

export function desktopProductsSnapshot(products = desktopProducts) {
  const sourceIds = new Set(
    products.flatMap((product) => [
      ...product.sourceIds,
      ...product.stack.flatMap((claim) => claim.sourceIds),
    ]),
  );
  return {
    schemaVersion: 1,
    researchDate: DESKTOP_RESEARCH_DATE,
    methodology:
      '企业归属是研究分组；来源核实与技术栈可信度分别记录。未确认不代表未使用。安装器、PWA、CLI 和历史产品按形态与状态区分。',
    companies: companiesForProducts(products),
    products,
    sources:
      products === desktopProducts
        ? desktopSources
        : desktopSources.filter((source) => sourceIds.has(source.id)),
  };
}
