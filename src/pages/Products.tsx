import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Filter,
  Search,
  Table2,
} from 'lucide-react';
import { Button, Modal, PageHeading, Tag } from '../components/ui';
import {
  companiesForProducts,
  companyCountryLabels,
  companyKindLabels,
  deliveryLabels,
  desktopCompanies,
  desktopCompanyById,
  desktopProductStats,
  desktopProducts,
  desktopProductById,
  desktopSourceById,
  desktopTechnologyNames,
  DESKTOP_RESEARCH_DATE,
  desktopProductsCsv,
  desktopProductsSnapshot,
  filterDesktopProducts,
  productDomainLabels,
  productEvidenceLevel,
  productStatusLabels,
  sourceVerificationLabels,
  stackConfidenceLabels,
  type DesktopCompany,
  type DesktopProduct,
  type DesktopProductFilters,
} from '../../shared/desktop-products';
import { businessScenarios } from '../../shared/business-catalog';
import { isDesktop } from '../bridge';
import type { PageProps } from '../types';
import '../products.css';

const pageSize = 20;
const labelEntries = (values: Record<string, string>) => Object.entries(values);
const scenarioById = new Map(businessScenarios.map((scenario) => [scenario.id, scenario]));

export function Products({ run, navigate }: PageProps) {
  const [tab, setTab] = useState<'products' | 'companies'>('products');
  const [filters, setFilters] = useState<DesktopProductFilters>({ sort: 'company' });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<DesktopProduct>();
  const [company, setCompany] = useState<DesktopCompany>();
  const [compared, setCompared] = useState<string[]>([]);
  const [comparison, setComparison] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [methodology, setMethodology] = useState(false);
  const products = useMemo(() => filterDesktopProducts(filters), [filters]);
  const companies = useMemo(() => companiesForProducts(products), [products]);
  const total = tab === 'products' ? products.length : companies.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pages);
  const offset = (currentPage - 1) * pageSize;
  function update(key: keyof DesktopProductFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value || undefined }));
    setPage(1);
  }
  function openSource(url: string) {
    if (!isDesktop) window.open(url, '_blank', 'noopener,noreferrer');
    else void run('shell.external', { url });
  }
  async function exportData(format: 'csv' | 'json') {
    setExporting(true);
    setNotice('');
    try {
      const content =
        format === 'csv'
          ? desktopProductsCsv(products)
          : JSON.stringify(desktopProductsSnapshot(), null, 2);
      const result = await run(
        'file.export',
        {
          fileName:
            format === 'csv'
              ? 'electron-lab-desktop-products.csv'
              : 'electron-lab-desktop-products.json',
          format,
          content,
        },
        true,
      );
      setNotice(
        result.ok
          ? (result.data as { canceled?: boolean })?.canceled
            ? '已取消导出。'
            : '企业产品资料已导出。'
          : (result.error ?? '导出失败。'),
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '导出失败。');
    } finally {
      setExporting(false);
    }
  }
  function toggleCompare(id: string) {
    setCompared((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : current.length < 4
          ? [...current, id]
          : current,
    );
  }
  const comparedProducts = compared
    .map((id) => desktopProductById.get(id))
    .filter((item): item is DesktopProduct => !!item);
  function fieldSelect(
    key: keyof DesktopProductFilters,
    label: string,
    values: [string, string][],
    all: string,
  ) {
    return (
      <select
        aria-label={label}
        value={String(filters[key] ?? '')}
        onChange={(event) => update(key, event.target.value)}
      >
        <option value="">{all}</option>
        {values.map(([id, title]) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </select>
    );
  }
  const sourceLinks = (product: DesktopProduct) =>
    product.sourceIds.map((id) => desktopSourceById.get(id)).filter((item) => !!item);
  const stackSummary = (product: DesktopProduct) =>
    product.stack
      .filter((claim) => claim.confidence !== 'unknown')
      .map((claim) => claim.name)
      .join(' / ') || '技术栈未确认';
  const companyProducts = (id: string) =>
    desktopProducts.filter((product) => product.companyId === id);
  return (
    <div className="page-enter products-page">
      <PageHeading
        eyebrow="COMPANIES → DESKTOP PRODUCTS → EVIDENCE"
        title="企业桌面产品库"
        description="从中美知名企业的产品、功能和公开技术证据，研究桌面客户端的业务与实现。"
      >
        <Button onClick={() => navigate('business')}>
          <ArrowRight size={15} />
          业务场景地图
        </Button>
        <Button onClick={() => setMethodology(true)}>研究口径</Button>
      </PageHeading>
      <div className="products-summary">
        <div>
          <Building2 size={18} />
          <strong>{desktopProductStats.companies}</strong>
          <span>企业研究分组</span>
        </div>
        <div>
          <Table2 size={18} />
          <strong>{desktopProductStats.products}</strong>
          <span>桌面产品记录</span>
        </div>
        <div>
          <ExternalLink size={18} />
          <strong>{desktopProductStats.sources}</strong>
          <span>公开资料来源</span>
        </div>
        <div>
          <CheckCheck size={18} />
          <strong>{desktopProductStats.documentedStackProducts}</strong>
          <span>具有技术栈资料的产品</span>
        </div>
      </div>
      <p className="products-note">
        资料日期 {DESKTOP_RESEARCH_DATE} · 中国 {desktopProductStats.chinaCompanies} 家企业 /{' '}
        {desktopProductStats.chinaProducts} 款产品，美国 {desktopProductStats.usCompanies} 家企业 /{' '}
        {desktopProductStats.usProducts}{' '}
        款产品。技术栈按官方说明、公开源码、报道和未确认分别记录；版本、平台和历史范围在详情中注明。
      </p>
      <div className="products-toolbar">
        <div className="products-tabs" role="tablist" aria-label="企业产品研究表">
          <button
            role="tab"
            aria-selected={tab === 'products'}
            className={tab === 'products' ? 'active' : ''}
            onClick={() => {
              setTab('products');
              setPage(1);
            }}
          >
            桌面产品表
          </button>
          <button
            role="tab"
            aria-selected={tab === 'companies'}
            className={tab === 'companies' ? 'active' : ''}
            onClick={() => {
              setTab('companies');
              setPage(1);
            }}
          >
            企业覆盖表
          </button>
        </div>
        <Button disabled={!compared.length} onClick={() => setComparison(true)}>
          比较 {compared.length} / 4
        </Button>
        <Button busy={exporting} onClick={() => void exportData('csv')}>
          <Download size={14} />
          导出筛选 CSV
        </Button>
        <Button disabled={exporting} onClick={() => void exportData('json')}>
          完整资料 JSON
        </Button>
      </div>
      <div className="products-filters">
        <label>
          <Search size={15} />
          <input
            aria-label="搜索企业产品库"
            value={filters.query ?? ''}
            onChange={(event) => update('query', event.target.value)}
            placeholder="搜索公司、产品、功能、技术或场景"
          />
        </label>
        {fieldSelect('country', '企业国家归属', labelEntries(companyCountryLabels), '中美全部企业')}
        {fieldSelect('companyKind', '企业类型', labelEntries(companyKindLabels), '全部企业类型')}
        {fieldSelect(
          'companyId',
          '筛选企业',
          desktopCompanies
            .map((item): [string, string] => [item.id, item.name])
            .sort((a, b) => a[1].localeCompare(b[1], 'zh-CN')),
          '全部企业',
        )}
        {fieldSelect('domain', '产品领域', labelEntries(productDomainLabels), '全部产品领域')}
        {fieldSelect(
          'platform',
          '桌面平台',
          ['Windows', 'macOS', 'Linux'].map((id) => [id, id]),
          '全部平台',
        )}
        {fieldSelect('delivery', '产品形态', labelEntries(deliveryLabels), '全部产品形态')}
        {fieldSelect('status', '产品状态', labelEntries(productStatusLabels), '全部产品状态')}
        {fieldSelect(
          'stackConfidence',
          '技术证据等级',
          labelEntries(stackConfidenceLabels),
          '全部技术证据',
        )}
        {fieldSelect(
          'technology',
          '筛选技术栈',
          desktopTechnologyNames.map((name) => [name, name]),
          '全部已记录技术',
        )}
        {fieldSelect(
          'sourceVerification',
          '资料核实状态',
          labelEntries(sourceVerificationLabels),
          '全部资料状态',
        )}
        {fieldSelect(
          'sort',
          '产品排序',
          [
            ['company', '按企业与产品'],
            ['name', '按产品名称'],
            ['evidence', '按技术证据'],
          ],
          '默认排序',
        )}
        <Button
          variant="ghost"
          onClick={() => {
            setFilters({ sort: 'company' });
            setPage(1);
          }}
        >
          <Filter size={14} />
          重置筛选
        </Button>
      </div>
      {notice && (
        <p className="products-note" role="status">
          {notice}
        </p>
      )}
      <div className="products-table-wrap">
        {tab === 'products' ? (
          <table className="products-table" aria-label="中美企业桌面产品表">
            <thead>
              <tr>
                <th>产品与企业</th>
                <th>简介 / 领域 / 类型</th>
                <th>平台 / 状态</th>
                <th>主要功能</th>
                <th>技术栈与证据</th>
                <th>查阅与对照</th>
              </tr>
            </thead>
            <tbody>
              {products.slice(offset, offset + pageSize).map((product) => {
                const owner = desktopCompanyById.get(product.companyId)!;
                return (
                  <tr key={product.id}>
                    <td>
                      <button className="products-title" onClick={() => setSelected(product)}>
                        {product.name}
                      </button>
                      <button className="products-company" onClick={() => setCompany(owner)}>
                        {owner.name}
                      </button>
                      <Tag>
                        {companyCountryLabels[owner.country]} · {companyKindLabels[owner.kind]}
                      </Tag>
                      <small>{product.id}</small>
                    </td>
                    <td>
                      <p>{product.description}</p>
                      <Tag>{productDomainLabels[product.domain]}</Tag>
                      <p>
                        {product.productType} · {deliveryLabels[product.delivery]}
                      </p>
                    </td>
                    <td>
                      <p>{product.platforms.join(' / ') || '平台待核实'}</p>
                      <Tag tone={product.status === 'available' ? 'mint' : 'orange'}>
                        {productStatusLabels[product.status]}
                      </Tag>
                    </td>
                    <td>
                      <ul>
                        {product.features.slice(0, 5).map((feature) => (
                          <li key={feature}>{feature}</li>
                        ))}
                      </ul>
                    </td>
                    <td>
                      <strong>{stackSummary(product)}</strong>
                      <p>
                        <Tag tone={productEvidenceLevel(product) === 'unknown' ? '' : 'mint'}>
                          {stackConfidenceLabels[productEvidenceLevel(product)]}
                        </Tag>
                      </p>
                      <p>{product.stack[0]?.scope ?? '公开资料尚未确认实现细节。'}</p>
                    </td>
                    <td>
                      <div className="products-actions">
                        <Button onClick={() => setSelected(product)}>产品与证据</Button>
                        <label>
                          <input
                            type="checkbox"
                            aria-label={'比较产品 ' + product.name}
                            checked={compared.includes(product.id)}
                            disabled={!compared.includes(product.id) && compared.length >= 4}
                            onChange={() => toggleCompare(product.id)}
                          />
                          比较
                        </label>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="products-table" aria-label="中美桌面企业覆盖表">
            <thead>
              <tr>
                <th>企业与归属</th>
                <th>企业介绍 / 归属说明</th>
                <th>收录产品与领域</th>
                <th>查阅</th>
              </tr>
            </thead>
            <tbody>
              {companies.slice(offset, offset + pageSize).map((entry) => {
                const all = companyProducts(entry.id),
                  filtered = products.filter((product) => product.companyId === entry.id);
                return (
                  <tr key={entry.id}>
                    <td>
                      <button className="products-title" onClick={() => setCompany(entry)}>
                        {entry.name}
                      </button>
                      <p>
                        <Tag>
                          {companyCountryLabels[entry.country]} · {companyKindLabels[entry.kind]}
                        </Tag>
                      </p>
                    </td>
                    <td>
                      <p>{entry.description}</p>
                      {entry.ownershipNote && <p>{entry.ownershipNote}</p>}
                    </td>
                    <td>
                      <strong>
                        {all.length} 款收录 · {filtered.length} 款匹配
                      </strong>
                      <p>{all.map((product) => product.name).join(' / ')}</p>
                    </td>
                    <td>
                      <Button
                        onClick={() => {
                          update('companyId', entry.id);
                          setTab('products');
                        }}
                      >
                        查看产品
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!total && (
          <div className="products-empty">没有匹配的记录，请调整国家、企业、技术或产品条件。</div>
        )}
      </div>
      <div className="products-pagination">
        <span>
          筛选到 {total} 项 · 每页 {pageSize} 项 · CSV 包含全部筛选结果
        </span>
        <div>
          <Button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
            <ChevronLeft size={14} />
            上一页
          </Button>
          <span>
            {currentPage} / {pages}
          </span>
          <Button disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>
            下一页
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
      {selected && (
        <Modal title="桌面产品与技术证据" wide onClose={() => setSelected(undefined)}>
          <div className="products-detail">
            <Tag>
              {productDomainLabels[selected.domain]} · {deliveryLabels[selected.delivery]}
            </Tag>
            <h2>{selected.name}</h2>
            <p>{selected.description}</p>
            <p>
              {desktopCompanyById.get(selected.companyId)?.name} · {selected.platforms.join(' / ')}{' '}
              · {productStatusLabels[selected.status]}
            </p>
            <h3>主要功能与研究范围</h3>
            <ul>
              {selected.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <p>{selected.notes}</p>
            <h3>技术栈：来源、平台与版本</h3>
            {selected.stack.map((claim, index) => (
              <div className="products-evidence" key={claim.name + index}>
                <Tag tone={claim.confidence === 'unknown' ? '' : 'mint'}>
                  {stackConfidenceLabels[claim.confidence]}
                </Tag>
                <strong>{claim.name}</strong>
                <p>{claim.scope}</p>
                <div className="products-actions">
                  {claim.sourceIds.map((id) => {
                    const source = desktopSourceById.get(id);
                    return (
                      source && (
                        <Button key={id} onClick={() => openSource(source.url)}>
                          <ExternalLink size={12} />
                          {source.title}
                        </Button>
                      )
                    );
                  })}
                </div>
              </div>
            ))}
            <h3>资料来源</h3>
            {sourceLinks(selected).map((source) => (
              <div className="products-evidence" key={source.id}>
                <button className="products-title" onClick={() => openSource(source.url)}>
                  <ExternalLink size={13} /> {source.title}
                </button>
                <p>
                  <Tag>{sourceVerificationLabels[source.verification]}</Tag> · {source.checkedAt} ·{' '}
                  {source.kind}
                </p>
                <p>{source.note}</p>
                <code>{source.url}</code>
              </div>
            ))}
            <h3>对照业务场景</h3>
            <div className="products-actions">
              {selected.scenarioIds.map((id) => (
                <Button
                  key={id}
                  onClick={() => {
                    setSelected(undefined);
                    navigate('business', id);
                  }}
                >
                  <ArrowRight size={13} />
                  {scenarioById.get(id)?.title ?? id}
                </Button>
              ))}
            </div>
            <div className="products-actions">
              <Button onClick={() => openSource(selected.website)}>
                <ExternalLink size={13} />
                产品官网
              </Button>
              <Button
                onClick={() => {
                  setCompany(desktopCompanyById.get(selected.companyId));
                  setSelected(undefined);
                }}
              >
                同企业产品
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {company && (
        <Modal title="企业与桌面产品覆盖" wide onClose={() => setCompany(undefined)}>
          <div className="products-detail">
            <Tag>
              {companyCountryLabels[company.country]} · {companyKindLabels[company.kind]}
            </Tag>
            <h2>{company.name}</h2>
            <p>{company.description}</p>
            <p>{company.ownershipNote}</p>
            <div className="products-actions">
              {companyProducts(company.id).map((product) => (
                <Button
                  key={product.id}
                  onClick={() => {
                    setSelected(product);
                    setCompany(undefined);
                  }}
                >
                  {product.name}
                </Button>
              ))}
            </div>
            <Button onClick={() => openSource(company.website)}>
              <ExternalLink size={13} />
              企业官网
            </Button>
          </div>
        </Modal>
      )}
      {comparison && (
        <Modal title="桌面产品并排研究" wide onClose={() => setComparison(false)}>
          <div className="products-compare-wrap">
            <table className="products-table products-comparison" aria-label="桌面产品比较表">
              <thead>
                <tr>
                  <th>研究字段</th>
                  {comparedProducts.map((product) => (
                    <th key={product.id}>{product.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    '企业',
                    (product: DesktopProduct) => desktopCompanyById.get(product.companyId)?.name,
                  ],
                  [
                    '领域与类型',
                    (product: DesktopProduct) =>
                      productDomainLabels[product.domain] + ' / ' + product.productType,
                  ],
                  [
                    '平台与状态',
                    (product: DesktopProduct) =>
                      product.platforms.join(' / ') + ' / ' + productStatusLabels[product.status],
                  ],
                  ['主要功能', (product: DesktopProduct) => product.features.join(' · ')],
                  ['技术栈', (product: DesktopProduct) => stackSummary(product)],
                  [
                    '证据与范围',
                    (product: DesktopProduct) =>
                      product.stack
                        .map(
                          (claim) => stackConfidenceLabels[claim.confidence] + '：' + claim.scope,
                        )
                        .join(' / '),
                  ],
                  ['研究说明', (product: DesktopProduct) => product.notes],
                ].map(([label, render]) => (
                  <tr key={String(label)}>
                    <th>{String(label)}</th>
                    {comparedProducts.map((product) => (
                      <td key={product.id}>
                        {(render as (product: DesktopProduct) => string | undefined)(product)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setCompared([]);
              setComparison(false);
            }}
          >
            清空比较
          </Button>
        </Modal>
      )}
      {methodology && (
        <Modal title="企业产品库的研究口径" wide onClose={() => setMethodology(false)}>
          <div className="products-detail">
            <h2>按证据查阅产品</h2>
            <p>
              企业归属按主要来源国与产品经营主体分组，母公司、收购品牌和跨境关系在企业说明中记录。产品表收录实际桌面客户端；PWA、命令行、套件组件和历史产品各自标明形态与状态。
            </p>
            <p>
              官网提供不等于已经下载安装；已读取资料只确认来源中的记录，不代表所有平台和未来版本。搜索结果只作为线索，未读页面会保留待核实状态。
            </p>
            <p>
              技术栈分别记录外壳、语言、界面、引擎与服务。官方确认或公开源码也需要核对平台、版本和时间；某组件使用
              Electron、Qt 或 CEF，不代表整个公司或所有版本都采用该技术。未确认不代表没有使用。
            </p>
            <p>
              完整资料 JSON 包含企业、产品、来源、技术栈与研究说明；筛选 CSV
              可用于后续研究。目录是有日期的公开资料索引，可以继续扩展，并非企业全部产品的穷尽清单。
            </p>
            <Button
              onClick={() =>
                openSource(
                  'https://github.com/morinyan/electron-lab/blob/main/docs/DESKTOP_PRODUCTS.md',
                )
              }
            >
              <ExternalLink size={13} />
              完整研究文档
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
