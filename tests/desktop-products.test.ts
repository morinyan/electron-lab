import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { businessScenarios } from '../shared/business-catalog';
import {
  DESKTOP_RESEARCH_DATE,
  desktopCompanies,
  desktopProducts,
  desktopSources,
  desktopCompanyById,
  desktopSourceById,
  desktopProductStats,
  desktopResearchHosts,
  filterDesktopProducts,
  desktopProductsCsv,
  desktopProductsSnapshot,
  productDomainLabels,
  type DesktopProduct,
} from '../shared/desktop-products';

const scenarioIds = new Set(businessScenarios.map((entry) => entry.id));
const platforms = new Set(['Windows', 'macOS', 'Linux']);
const deliveries = new Set(['desktop', 'suite-component', 'pwa', 'cli']);
const statuses = new Set([
  'available',
  'limited',
  'discontinued',
  'historical',
  'needs-verification',
]);
const primaryKinds = new Set([
  'official-product',
  'official-doc',
  'official-engineering',
  'official-source',
  'release-notes',
]);

function uniqueIds(entries: { id: string }[], label: string) {
  assert.equal(
    new Set(entries.map((entry) => entry.id)).size,
    entries.length,
    label + ': duplicate ID',
  );
  for (const entry of entries)
    assert.match(entry.id, /^(cn|us)-[a-z0-9][a-z0-9-]*$/, label + ': ' + entry.id);
}

function publicHttpsUrl(value: string, label: string) {
  assert.ok(!/[\u0000-\u0020\u007f]/.test(value), label + ': URL has control characters or spaces');
  const url = new URL(value);
  assert.equal(url.protocol, 'https:', label);
  assert.equal(url.username + url.password, '', label + ': credentials in URL');
  assert.ok(
    url.hostname.includes('.') && !url.hostname.includes('*'),
    label + ': public hostname required',
  );
  assert.ok(
    !/^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
      url.hostname,
    ),
    label + ': local network URL',
  );
  assert.ok(!/\.(local|localhost|internal)$/.test(url.hostname), label + ': private hostname');
}

function parseCsv(value: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const text = value.replace(/^\uFEFF/, '');
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else quoted = !quoted;
    } else if (!quoted && character === ',') {
      row.push(cell);
      cell = '';
    } else if (!quoted && character === '\r' && text[index + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      index++;
    } else cell += character;
  }
  assert.equal(quoted, false, 'Unclosed CSV quote');
  row.push(cell);
  rows.push(row);
  return rows;
}

test('desktop research remains a broad two-country catalogue with distinct entity identifiers', () => {
  uniqueIds(desktopCompanies, 'companies');
  uniqueIds(desktopProducts, 'products');
  uniqueIds(desktopSources, 'sources');
  const allIds = [...desktopCompanies, ...desktopProducts, ...desktopSources].map(
    (entry) => entry.id,
  );
  assert.equal(new Set(allIds).size, allIds.length, 'IDs must not overlap between entity types');
  for (const country of ['CN', 'US'] as const) {
    const companies = desktopCompanies.filter((entry) => entry.country === country);
    const companyIds = new Set(companies.map((entry) => entry.id));
    const products = desktopProducts.filter((entry) => companyIds.has(entry.companyId));
    assert.ok(companies.length >= 25, country + ': enterprise coverage accidentally truncated');
    assert.ok(products.length >= 60, country + ': product coverage accidentally truncated');
    assert.ok(
      companies.some((entry) => entry.kind === 'internet'),
      country + ': missing internet companies',
    );
    assert.ok(
      companies.some((entry) => entry.kind !== 'internet'),
      country + ': missing supplementary industries',
    );
    for (const company of companies)
      assert.ok(company.id.startsWith(country.toLowerCase() + '-'), company.id);
  }
  const domains = new Set(desktopProducts.map((entry) => entry.domain));
  for (const domain of Object.keys(productDomainLabels))
    assert.ok(domains.has(domain as DesktopProduct['domain']), 'Missing product domain ' + domain);
});

test('products have meaningful records, real companies and valid desktop/scenario relationships', () => {
  const coveredCompanies = new Set<string>();
  const canonicalProducts = new Set<string>();
  for (const company of desktopCompanies) {
    assert.ok(company.name.trim() && company.description.trim(), company.id);
    assert.ok(['CN', 'US'].includes(company.country), company.id);
    assert.ok(
      ['internet', 'software', 'hardware', 'industrial', 'finance', 'media'].includes(company.kind),
      company.id,
    );
    publicHttpsUrl(company.website, company.id);
  }
  for (const product of desktopProducts) {
    const company = desktopCompanyById.get(product.companyId);
    assert.ok(company, product.id + ': unknown company ' + product.companyId);
    assert.ok(
      product.id.startsWith(company.country.toLowerCase() + '-'),
      product.id + ': country mismatch',
    );
    coveredCompanies.add(product.companyId);
    const canonical =
      product.companyId + ':' + product.name.trim().toLocaleLowerCase() + ':' + product.delivery;
    assert.ok(
      !canonicalProducts.has(canonical),
      'Duplicate product or unmerged platform edition: ' + canonical,
    );
    canonicalProducts.add(canonical);
    assert.ok(product.name.trim() && product.productType.trim(), product.id);
    assert.ok(product.description.trim().length >= 8, product.id + ': missing product description');
    assert.ok(product.notes.trim().length >= 8, product.id + ': missing research scope');
    assert.ok(Object.hasOwn(productDomainLabels, product.domain), product.id);
    assert.ok(deliveries.has(product.delivery) && statuses.has(product.status), product.id);
    assert.ok(product.platforms.length > 0, product.id + ': missing platform');
    assert.equal(
      new Set(product.platforms).size,
      product.platforms.length,
      product.id + ': duplicate platform',
    );
    for (const platform of product.platforms)
      assert.ok(platforms.has(platform), product.id + ': ' + platform);
    assert.ok(
      product.features.length >= 2 && product.features.every((feature) => feature.trim()),
      product.id + ': missing features',
    );
    assert.ok(product.scenarioIds.length > 0, product.id + ': missing learning relationship');
    assert.equal(
      new Set(product.scenarioIds).size,
      product.scenarioIds.length,
      product.id + ': duplicate scenario',
    );
    for (const id of product.scenarioIds)
      assert.ok(scenarioIds.has(id), product.id + ': unknown scenario ' + id);
    publicHttpsUrl(product.website, product.id);
    assert.equal(
      product.checkedAt,
      DESKTOP_RESEARCH_DATE,
      product.id + ': inconsistent snapshot date',
    );
  }
  for (const company of desktopCompanies)
    assert.ok(coveredCompanies.has(company.id), 'Company has no product: ' + company.id);
});

test('sources and technical claims preserve evidence level, platform/version scope and referential integrity', () => {
  const referencedSources = new Set<string>();
  for (const source of desktopSources) {
    publicHttpsUrl(source.url, source.id);
    assert.ok(
      source.title.trim() && source.note.trim().length >= 8,
      source.id + ': missing evidence note',
    );
    assert.ok(['read', 'search', 'unverified'].includes(source.verification), source.id);
    assert.ok(primaryKinds.has(source.kind) || source.kind === 'secondary', source.id);
    assert.ok(source.supports.length > 0, source.id + ': missing supported fields');
    assert.equal(
      new Set(source.supports).size,
      source.supports.length,
      source.id + ': duplicate support fields',
    );
    for (const support of source.supports)
      assert.ok(
        ['existence', 'features', 'platforms', 'stack', 'ownership', 'status'].includes(support),
        source.id,
      );
    assert.equal(
      source.checkedAt,
      DESKTOP_RESEARCH_DATE,
      source.id + ': inconsistent snapshot date',
    );
  }
  for (const product of desktopProducts) {
    assert.ok(product.sourceIds.length > 0, product.id + ': no product evidence');
    assert.equal(
      new Set(product.sourceIds).size,
      product.sourceIds.length,
      product.id + ': repeated source',
    );
    const sources = product.sourceIds.map((id) => {
      const source = desktopSourceById.get(id);
      assert.ok(source, product.id + ': unknown source ' + id);
      referencedSources.add(id);
      return source;
    });
    assert.ok(
      sources.some((source) => source.supports.includes('existence')),
      product.id + ': no existence evidence',
    );
    if (['available', 'limited'].includes(product.status))
      assert.ok(
        sources.some(
          (source) =>
            primaryKinds.has(source.kind) &&
            source.verification === 'read' &&
            source.supports.includes('existence'),
        ),
        product.id + ': current offering needs a read primary source',
      );
    assert.ok(
      product.stack.length > 0,
      product.id + ': explicit unknown or technical claims required',
    );
    for (const claim of product.stack) {
      assert.ok(
        claim.name.trim() && claim.scope.trim().length >= 8,
        product.id + ': technical claim has no scope',
      );
      assert.ok(
        ['shell', 'language', 'ui', 'engine', 'service'].includes(claim.category),
        product.id,
      );
      assert.ok(
        ['confirmed', 'source', 'reported', 'unknown'].includes(claim.confidence),
        product.id,
      );
      assert.equal(
        new Set(claim.sourceIds).size,
        claim.sourceIds.length,
        product.id + ': repeated claim source',
      );
      const evidence = claim.sourceIds.map((id) => {
        const source = desktopSourceById.get(id);
        assert.ok(source, product.id + ': unknown technical source ' + id);
        assert.ok(
          product.sourceIds.includes(id),
          product.id + ': technical source omitted from product evidence',
        );
        assert.ok(
          source.supports.includes('stack'),
          product.id + ': source does not support technology ' + id,
        );
        referencedSources.add(id);
        return source;
      });
      if (claim.confidence !== 'unknown')
        assert.ok(evidence.length > 0, product.id + ': unsupported technology ' + claim.name);
      if (claim.confidence === 'confirmed')
        assert.ok(
          evidence.some(
            (source) => primaryKinds.has(source.kind) && source.verification === 'read',
          ),
          product.id + ': official technical claim requires a read primary source',
        );
      if (claim.confidence === 'source')
        assert.ok(
          evidence.some(
            (source) => source.kind === 'official-source' && source.verification === 'read',
          ),
          product.id + ': source-code claim needs read official repository',
        );
      if (claim.confidence === 'reported')
        assert.ok(
          evidence.some((source) => source.verification === 'read'),
          product.id + ': reported claim must be read',
        );
    }
  }
  for (const source of desktopSources)
    assert.ok(
      referencedSources.has(source.id) || source.supports.includes('ownership'),
      'Unreferenced research source: ' + source.id,
    );
});

test('CSV preserves multilingual fields and multiline quotes while neutralizing spreadsheet formulas', () => {
  assert.ok(desktopProducts.length > 0);
  const special = {
    ...desktopProducts[0],
    name: '表格,"桌面"\n第二行',
    description: '  =HYPERLINK("https://example.com")',
    aliases: ['+SUM(1,2)'],
    productType: '@IMPORTDATA("https://example.com")',
    notes: '\t-1+1',
  };
  const csv = desktopProductsCsv([special]);
  assert.equal(
    csv.codePointAt(0),
    0xfeff,
    'CSV must start with UTF-8 BOM for Chinese spreadsheet text',
  );
  assert.ok(!csv.includes('\0'), 'CSV contains NUL placeholders');
  assert.ok(csv.includes('\r\n'), 'CSV rows must use CRLF');
  const rows = parseCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].length, rows[1].length);
  const field = (name: string) => rows[1][rows[0].indexOf(name)];
  assert.equal(field('产品名称'), special.name);
  assert.equal(field('简介'), "'" + special.description);
  assert.equal(field('别名'), "'" + special.aliases[0]);
  assert.equal(field('产品类型'), "'" + special.productType);
  assert.equal(field('研究说明'), "'" + special.notes);
  const completeRows = parseCsv(desktopProductsCsv(desktopProducts));
  assert.equal(completeRows.length, desktopProducts.length + 1);
  for (const row of completeRows) assert.equal(row.length, completeRows[0].length);
});

test('filtered JSON export retains all related companies and technical sources for offline review', () => {
  const selected = desktopProducts
    .filter((entry) => entry.stack.some((claim) => claim.confidence !== 'unknown'))
    .slice(0, 3);
  assert.ok(selected.length > 0, 'Catalogue needs examples with documented technology');
  const snapshot = JSON.parse(JSON.stringify(desktopProductsSnapshot(selected)));
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.researchDate, DESKTOP_RESEARCH_DATE);
  assert.deepEqual(snapshot.products, JSON.parse(JSON.stringify(selected)));
  assert.deepEqual(
    new Set(snapshot.companies.map((entry: { id: string }) => entry.id)),
    new Set(selected.map((entry) => entry.companyId)),
  );
  const expectedSources = new Set(
    selected.flatMap((entry) => [
      ...entry.sourceIds,
      ...entry.stack.flatMap((claim) => claim.sourceIds),
    ]),
  );
  assert.deepEqual(
    new Set(snapshot.sources.map((entry: { id: string }) => entry.id)),
    expectedSources,
  );
});

test('research navigation only expands to explicit public source hosts', () => {
  assert.equal(new Set(desktopResearchHosts).size, desktopResearchHosts.length);
  const expectedHosts = new Set(
    [
      ...desktopCompanies.map((entry) => entry.website),
      ...desktopProducts.map((entry) => entry.website),
      ...desktopSources.map((entry) => entry.url),
    ].map((value) => new URL(value).hostname),
  );
  assert.deepEqual(new Set(desktopResearchHosts), expectedHosts);
  assert.ok(!desktopResearchHosts.some((host) => host.includes('*') || host === 'localhost'));
});

test('country, platform, alias and technology searches narrow the catalogue without changing records', () => {
  const before = desktopProducts.map((entry) => entry.id);
  const selected = filterDesktopProducts({ country: 'CN', platform: 'Windows' });
  assert.ok(selected.length > 0);
  for (const entry of selected) {
    assert.equal(desktopCompanyById.get(entry.companyId)?.country, 'CN');
    assert.ok(entry.platforms.includes('Windows'));
  }
  const aliased = desktopProducts.find((entry) => entry.aliases?.length);
  assert.ok(aliased?.aliases?.length);
  assert.ok(
    filterDesktopProducts({ query: aliased.aliases[0] }).some((entry) => entry.id === aliased.id),
  );
  const documented = desktopProducts.find((entry) =>
    entry.stack.some((claim) => claim.confidence !== 'unknown'),
  );
  assert.ok(documented);
  const technology = documented.stack.find((claim) => claim.confidence !== 'unknown')!.name;
  assert.ok(filterDesktopProducts({ technology }).some((entry) => entry.id === documented.id));
  const unconfirmed = desktopProducts.find((entry) => entry.id === 'cn-wechat');
  assert.ok(unconfirmed, 'WeChat should retain its explicit unconfirmed implementation');
  assert.ok(unconfirmed.stack.every((claim) => claim.confidence === 'unknown'));
  assert.equal(filterDesktopProducts({ query: 'Electron' }, [unconfirmed]).length, 0);
  assert.equal(filterDesktopProducts({ query: 'Qt' }, [unconfirmed]).length, 0);
  assert.equal(filterDesktopProducts({ query: '未确认' }, [unconfirmed]).length, 1);
  assert.equal(filterDesktopProducts({ query: '__no_such_desktop_product_91ff__' }).length, 0);
  assert.deepEqual(
    desktopProducts.map((entry) => entry.id),
    before,
  );
});

test('published statistics and the checked-in guide cover the actual catalogue and evidence records', () => {
  assert.equal(desktopProductStats.companies, desktopCompanies.length);
  assert.equal(desktopProductStats.products, desktopProducts.length);
  assert.equal(desktopProductStats.sources, desktopSources.length);
  assert.equal(
    desktopProductStats.chinaCompanies + desktopProductStats.usCompanies,
    desktopCompanies.length,
  );
  assert.equal(
    desktopProductStats.chinaProducts + desktopProductStats.usProducts,
    desktopProducts.length,
  );
  assert.equal(
    desktopProductStats.readSources,
    desktopSources.filter((entry) => entry.verification === 'read').length,
  );
  const guide = readFileSync(new URL('../docs/DESKTOP_PRODUCTS.md', import.meta.url), 'utf8');
  const tick = String.fromCharCode(96);
  for (const entry of [...desktopCompanies, ...desktopProducts, ...desktopSources])
    assert.ok(guide.includes(tick + entry.id + tick), 'Guide missing record ' + entry.id);
  for (const source of desktopSources)
    assert.ok(guide.includes(source.url), 'Guide missing source ' + source.id);
});
