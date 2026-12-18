import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Filter,
  LayoutGrid,
  List,
  Search,
  Table2,
} from 'lucide-react';
import { Button, Modal, PageHeading, Tag } from '../components/ui';
import {
  businessScenarios,
  businessFeatures,
  scenarioFeatureLinks,
  scenarioGroups,
  featureGroups,
  businessReferenceSources,
  type BusinessFeature,
  type BusinessScenario,
} from '../../shared/business-catalog';
import { businessLabDefinitions } from '../../shared/business-labs';
import { lessons } from '../data/curriculum';
import { hybridTechnologies } from '../data/hybrid';
import type { PageProps } from '../types';
import '../business-map.css';

type BusinessTab = 'scenarios' | 'features' | 'mapping';
const implementationLabels = {
  existing: '已有应用能力',
  lab: '代表实战',
  conditional: '需要运行条件',
  guide: '参考需求',
};
const roleLabels = { core: '核心', support: '支撑', advanced: '进阶' };
const featureById = new Map(businessFeatures.map((item) => [item.id, item]));
const scenarioById = new Map(businessScenarios.map((item) => [item.id, item]));
const pageSize = 20;
const normalized = (value: string) => value.trim().toLocaleLowerCase();
const matches = (query: string, values: (string | undefined)[]) =>
  !query || values.filter(Boolean).join(' ').toLocaleLowerCase().includes(normalized(query));
function csv(rows: unknown[][]): string {
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((value) => {
            let text = Array.isArray(value) ? value.join(' / ') : String(value ?? '');
            if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
            return '"' + text.replace(/"/g, '""') + '"';
          })
          .join(','),
      )
      .join('\r\n')
  );
}

export function Business({ run, navigate, scenarioId }: PageProps & { scenarioId?: string }) {
  const [tab, setTab] = useState<BusinessTab>('scenarios');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [implementation, setImplementation] = useState('all');
  const [scenarioFilter, setScenarioFilter] = useState(
    scenarioById.has(scenarioId ?? '') ? scenarioId! : 'all',
  );
  const [featureFilter, setFeatureFilter] = useState('all');
  const [role, setRole] = useState('all');
  const [page, setPage] = useState(1);
  const [matrix, setMatrix] = useState(false);
  const [compared, setCompared] = useState(businessScenarios.slice(0, 5).map((item) => item.id));
  const [feature, setFeature] = useState<BusinessFeature>();
  const [scenario, setScenario] = useState<BusinessScenario>();
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  useEffect(() => {
    if (!scenarioId || !scenarioById.has(scenarioId)) return;
    setScenarioFilter(scenarioId);
    setFeatureFilter('all');
    setGroup('all');
    setQuery('');
    setTab('scenarios');
    setPage(1);
  }, [scenarioId]);
  const reset = () => setPage(1);
  const switchTab = (next: BusinessTab) => {
    setTab(next);
    setGroup('all');
    setQuery('');
    setPage(1);
    if (next === 'mapping' && matrix) setScenarioFilter('all');
  };
  const linkedFeatures = (id: string) =>
    scenarioFeatureLinks.filter((item) => item.scenarioId === id);
  const linkedScenarios = (id: string) =>
    scenarioFeatureLinks.filter((item) => item.featureId === id);
  const scenarios = useMemo(
    () =>
      businessScenarios.filter(
        (item) =>
          (group === 'all' || item.group === group) &&
          (scenarioFilter === 'all' || item.id === scenarioFilter) &&
          (featureFilter === 'all' ||
            scenarioFeatureLinks.some(
              (link) => link.scenarioId === item.id && link.featureId === featureFilter,
            )) &&
          matches(query, [
            item.id,
            item.title,
            item.description,
            ...item.personas,
            ...item.typicalJourney,
          ]),
      ),
    [query, group, scenarioFilter, featureFilter],
  );
  const features = useMemo(
    () =>
      businessFeatures.filter(
        (item) =>
          (tab !== 'features' || group === 'all' || item.group === group) &&
          (implementation === 'all' || item.implementation === implementation) &&
          (featureFilter === 'all' || item.id === featureFilter) &&
          (scenarioFilter === 'all' ||
            scenarioFeatureLinks.some(
              (link) => link.featureId === item.id && link.scenarioId === scenarioFilter,
            )) &&
          matches(query, [item.id, item.title, item.description, ...item.flow]),
      ),
    [query, tab, group, implementation, scenarioFilter, featureFilter],
  );
  const relations = useMemo(
    () =>
      scenarioFeatureLinks.filter((item) => {
        const s = scenarioById.get(item.scenarioId),
          f = featureById.get(item.featureId);
        return (
          s &&
          f &&
          (scenarioFilter === 'all' || item.scenarioId === scenarioFilter) &&
          (featureFilter === 'all' || item.featureId === featureFilter) &&
          (role === 'all' || item.role === role) &&
          (implementation === 'all' || f.implementation === implementation) &&
          (group === 'all' || s.group === group) &&
          matches(query, [s.title, s.description, f.title, f.description, item.reason])
        );
      }),
    [query, scenarioFilter, featureFilter, role, implementation, group],
  );
  const activeScenarios = compared
    .map((id) => scenarioById.get(id))
    .filter(
      (item): item is BusinessScenario => !!item && (group === 'all' || item.group === group),
    );
  const matrixFeatures = features.filter((item) =>
    scenarioFeatureLinks.some(
      (link) =>
        link.featureId === item.id &&
        activeScenarios.some((scenario) => scenario.id === link.scenarioId) &&
        (role === 'all' || link.role === role),
    ),
  );
  const total =
    tab === 'scenarios'
      ? scenarios.length
      : tab === 'features'
        ? features.length
        : matrix
          ? matrixFeatures.length
          : relations.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, pages);
  const offset = (currentPage - 1) * pageSize;
  const groupTitle = (id: string, kind: 'scenario' | 'feature') =>
    (kind === 'scenario' ? scenarioGroups : featureGroups).find((item) => item.id === id)?.title ??
    id;
  const relatedLesson = (item: BusinessFeature) =>
    item.lessonIds.find((id) => lessons.some((lesson) => lesson.id === id));
  async function exportTable(all = false) {
    setExporting(true);
    setExportMessage('');
    try {
      let content: string, fileName: string;
      if (all) {
        fileName = 'electron-lab-business-map.json';
        content = JSON.stringify(
          {
            schemaVersion: 1,
            generatedAt: new Date().toISOString(),
            scenarios: businessScenarios,
            features: businessFeatures,
            mappings: scenarioFeatureLinks,
            labs: businessLabDefinitions,
            scenarioGroups,
            featureGroups,
            sources: businessReferenceSources,
          },
          null,
          2,
        );
      } else if (tab === 'scenarios') {
        fileName = 'electron-lab-scenarios.csv';
        content = csv([
          ['场景ID', '产品场景', '分类', '使用目的', '用户', '典型路径', '功能数量', '代表实验'],
          ...scenarios.map((item) => [
            item.id,
            item.title,
            groupTitle(item.group, 'scenario'),
            item.description,
            item.personas,
            item.typicalJourney,
            linkedFeatures(item.id).length,
            item.labIds,
          ]),
        ]);
      } else if (tab === 'features') {
        fileName = 'electron-lab-features.csv';
        content = csv([
          [
            '功能ID',
            '规范功能',
            '分类',
            '说明',
            '实现范围',
            '场景数量',
            '实验ID',
            'Electron课程',
            '技术路线',
          ],
          ...features.map((item) => [
            item.id,
            item.title,
            groupTitle(item.group, 'feature'),
            item.description,
            implementationLabels[item.implementation],
            linkedScenarios(item.id).length,
            item.labId,
            item.lessonIds,
            item.technologyIds,
          ]),
        ]);
      } else if (matrix) {
        fileName = 'electron-lab-scenario-feature-matrix.csv';
        content = csv([
          ['功能ID', '规范功能', '实现范围', ...activeScenarios.map((item) => item.title)],
          ...matrixFeatures.map((item) => [
            item.id,
            item.title,
            implementationLabels[item.implementation],
            ...activeScenarios.map((scenario) => {
              const relation = scenarioFeatureLinks.find(
                (link) =>
                  link.scenarioId === scenario.id &&
                  link.featureId === item.id &&
                  (role === 'all' || link.role === role),
              );
              return relation ? roleLabels[relation.role] : '';
            }),
          ]),
        ]);
      } else {
        fileName = 'electron-lab-scenario-features.csv';
        content = csv([
          ['场景ID', '场景', '功能ID', '功能', '关系', '实现范围', '用途说明'],
          ...relations.map((item) => [
            item.scenarioId,
            scenarioById.get(item.scenarioId)?.title,
            item.featureId,
            featureById.get(item.featureId)?.title,
            roleLabels[item.role],
            implementationLabels[featureById.get(item.featureId)!.implementation],
            item.reason ?? featureById.get(item.featureId)?.description,
          ]),
        ]);
      }
      const response = await run(
        'file.export',
        { fileName, content, format: all ? 'json' : 'csv' },
        true,
      );
      setExportMessage(
        response.ok
          ? (response.data as { canceled?: boolean })?.canceled
            ? '已取消导出。'
            : '表格已导出。'
          : (response.error ?? '导出失败。'),
      );
    } finally {
      setExporting(false);
    }
  }
  function showScenarioFeatures(id: string) {
    setScenario(undefined);
    setFeature(undefined);
    setScenarioFilter(id);
    setFeatureFilter('all');
    switchTab('features');
  }
  function showFeatureScenarios(id: string) {
    setScenario(undefined);
    setFeature(undefined);
    setFeatureFilter(id);
    setScenarioFilter('all');
    switchTab('scenarios');
  }
  function openLab(id: string) {
    setFeature(undefined);
    setScenario(undefined);
    navigate('businessLab', id);
  }
  return (
    <div className="page-enter business-page">
      <PageHeading
        eyebrow="PRODUCT PURPOSE → CAPABILITIES → IMPLEMENTATION"
        title="业务场景地图"
        description="先理解用户要完成的事情，再对照功能、技术与实现。三张表使用同一份可追溯的数据。"
      >
        <Button onClick={() => navigate('businessLab')}>
          <BriefcaseBusiness size={15} />
          进入业务实战
        </Button>
      </PageHeading>
      <div className="business-summary">
        <div>
          <BriefcaseBusiness size={18} />
          <strong>{businessScenarios.length}</strong>
          <span>产品使用场景</span>
        </div>
        <div>
          <List size={18} />
          <strong>{businessFeatures.length}</strong>
          <span>去重规范功能</span>
        </div>
        <div>
          <Table2 size={18} />
          <strong>{scenarioFeatureLinks.length}</strong>
          <span>场景功能关系</span>
        </div>
        <div>
          <Check size={18} />
          <strong>{businessLabDefinitions.length}</strong>
          <span>代表性实战</span>
        </div>
      </div>
      <p className="business-note">
        这是常见桌面产品的需求地图。核心、支撑和进阶表示功能在场景中的作用；已有能力、代表实战、条件能力和参考需求表示本项目的实现范围。远程协作、账号、设备、付费服务等条件会单独标明。
      </p>
      <div className="business-toolbar">
        <div className="business-tabs" role="tablist" aria-label="业务地图表格">
          {(
            [
              { id: 'scenarios', title: '场景表' },
              { id: 'features', title: '功能表' },
              { id: 'mapping', title: '场景与功能对照表' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'active' : ''}
              onClick={() => switchTab(item.id)}
            >
              {item.title}
            </button>
          ))}
        </div>
        {tab === 'mapping' && (
          <Button
            onClick={() => {
              setMatrix(!matrix);
              setScenarioFilter('all');
              reset();
            }}
          >
            {matrix ? <List size={14} /> : <LayoutGrid size={14} />}
            {matrix ? '关系明细' : '并排矩阵'}
          </Button>
        )}
        <Button busy={exporting} onClick={() => void exportTable()}>
          <Download size={14} />
          导出筛选表
        </Button>
        <Button disabled={exporting} onClick={() => void exportTable(true)}>
          全量 JSON
        </Button>
      </div>
      <div className="business-filters">
        <label>
          <Search size={15} />
          <input
            aria-label="搜索业务地图"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              reset();
            }}
            placeholder="搜索场景、功能、用户目的或实现路径"
          />
        </label>
        <select
          aria-label="业务分类"
          value={group}
          onChange={(event) => {
            setGroup(event.target.value);
            reset();
          }}
        >
          <option value="all">全部分类</option>
          {(tab === 'features' ? featureGroups : scenarioGroups).map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        {!(tab === 'mapping' && matrix) && (
          <select
            aria-label="筛选场景"
            value={scenarioFilter}
            onChange={(event) => {
              setScenarioFilter(event.target.value);
              reset();
            }}
          >
            <option value="all">全部场景</option>
            {businessScenarios.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="筛选功能"
          value={featureFilter}
          onChange={(event) => {
            setFeatureFilter(event.target.value);
            reset();
          }}
        >
          <option value="all">全部功能</option>
          {businessFeatures.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
        {tab !== 'scenarios' && (
          <select
            aria-label="功能实现范围"
            value={implementation}
            onChange={(event) => {
              setImplementation(event.target.value);
              reset();
            }}
          >
            <option value="all">全部实现范围</option>
            {Object.entries(implementationLabels).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        )}
        {tab === 'mapping' && (
          <select
            aria-label="场景功能关系"
            value={role}
            onChange={(event) => {
              setRole(event.target.value);
              reset();
            }}
          >
            <option value="all">全部关系</option>
            {Object.entries(roleLabels).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="ghost"
          onClick={() => {
            setGroup('all');
            setScenarioFilter('all');
            setFeatureFilter('all');
            setImplementation('all');
            setRole('all');
            setQuery('');
            reset();
          }}
        >
          <Filter size={14} />
          重置
        </Button>
      </div>
      {exportMessage && (
        <p className="business-note" role="status">
          {exportMessage}
        </p>
      )}
      {tab === 'mapping' && matrix && (
        <>
          <p className="business-note">
            选择最多 8 个场景并排比较。点击关系单元格可查看该功能的业务流程、验收条件与源码入口。
          </p>
          <div className="business-matrix-controls">
            {businessScenarios.map((item) => (
              <label key={item.id}>
                <input
                  type="checkbox"
                  aria-label={'比较' + item.title}
                  checked={compared.includes(item.id)}
                  disabled={!compared.includes(item.id) && compared.length >= 8}
                  onChange={(event) => {
                    setCompared(
                      event.target.checked
                        ? [...compared, item.id]
                        : compared.filter((id) => id !== item.id),
                    );
                    reset();
                  }}
                />
                {item.title}
              </label>
            ))}
          </div>
        </>
      )}
      <div className="business-table-wrap">
        {tab === 'scenarios' ? (
          <table className="business-table" aria-label="客户端场景表">
            <thead>
              <tr>
                <th>产品场景与目的</th>
                <th>分类 / 用户</th>
                <th>典型使用路径</th>
                <th>功能范围</th>
                <th>对照学习</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.slice(offset, offset + pageSize).map((item) => (
                <tr key={item.id}>
                  <td>
                    <button className="business-title-button" onClick={() => setScenario(item)}>
                      {item.title}
                    </button>
                    <p>{item.description}</p>
                    <small>{item.id}</small>
                  </td>
                  <td>
                    <Tag>{groupTitle(item.group, 'scenario')}</Tag>
                    <p>{item.personas.join(' · ')}</p>
                  </td>
                  <td>
                    <p>{item.typicalJourney.join(' → ')}</p>
                  </td>
                  <td>
                    {linkedFeatures(item.id).length} 项
                    <p>
                      {linkedFeatures(item.id).filter((link) => link.role === 'core').length} 核心 ·{' '}
                      {linkedFeatures(item.id).filter((link) => link.role === 'support').length}{' '}
                      支撑
                    </p>
                  </td>
                  <td>
                    <div className="business-row-actions">
                      <Button onClick={() => showScenarioFeatures(item.id)}>查看功能</Button>
                      {item.labIds.slice(0, 2).map((id) => (
                        <Button key={id} onClick={() => openLab(id)}>
                          <ArrowRight size={12} />
                          {businessLabDefinitions.find((lab) => lab.id === id)?.title ?? id}
                        </Button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : tab === 'features' ? (
          <table className="business-table" aria-label="客户端功能表">
            <thead>
              <tr>
                <th>规范功能与说明</th>
                <th>功能类别</th>
                <th>实现范围</th>
                <th>场景数量</th>
                <th>对照学习</th>
              </tr>
            </thead>
            <tbody>
              {features.slice(offset, offset + pageSize).map((item) => (
                <tr key={item.id}>
                  <td>
                    <button className="business-title-button" onClick={() => setFeature(item)}>
                      {item.title}
                    </button>
                    <p>{item.description}</p>
                    <small>{item.id}</small>
                  </td>
                  <td>
                    <Tag>{groupTitle(item.group, 'feature')}</Tag>
                  </td>
                  <td>
                    <Tag
                      tone={
                        ['lab', 'existing'].includes(item.implementation)
                          ? 'mint'
                          : item.implementation === 'conditional'
                            ? 'orange'
                            : ''
                      }
                    >
                      {implementationLabels[item.implementation]}
                    </Tag>
                  </td>
                  <td>
                    <button
                      className="business-title-button"
                      onClick={() => showFeatureScenarios(item.id)}
                    >
                      {linkedScenarios(item.id).length} 个场景
                    </button>
                  </td>
                  <td>
                    <div className="business-row-actions">
                      <Button onClick={() => setFeature(item)}>实现流程</Button>
                      {item.labId && <Button onClick={() => openLab(item.labId!)}>进入实战</Button>}
                      {relatedLesson(item) && (
                        <Button onClick={() => navigate('lessons', relatedLesson(item))}>
                          Electron 课程
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : matrix ? (
          <table className="business-table business-matrix" aria-label="场景功能对照矩阵">
            <thead>
              <tr>
                <th>规范功能 / 实现范围</th>
                {activeScenarios.map((item) => (
                  <th key={item.id}>{item.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrixFeatures.slice(offset, offset + pageSize).map((item) => (
                <tr key={item.id}>
                  <td>
                    <button className="business-title-button" onClick={() => setFeature(item)}>
                      {item.title}
                    </button>
                    <p>{implementationLabels[item.implementation]}</p>
                  </td>
                  {activeScenarios.map((s) => {
                    const relation = scenarioFeatureLinks.find(
                      (link) =>
                        link.scenarioId === s.id &&
                        link.featureId === item.id &&
                        (role === 'all' || link.role === role),
                    );
                    return (
                      <td key={s.id}>
                        {relation ? (
                          <button
                            className={'business-role-' + relation.role}
                            onClick={() => setFeature(item)}
                            aria-label={
                              s.title + ' / ' + item.title + ' / ' + roleLabels[relation.role]
                            }
                          >
                            {roleLabels[relation.role]}
                          </button>
                        ) : (
                          <small>—</small>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="business-table" aria-label="场景功能关系明细">
            <thead>
              <tr>
                <th>产品场景</th>
                <th>规范功能</th>
                <th>作用</th>
                <th>用途说明</th>
                <th>实现与学习</th>
              </tr>
            </thead>
            <tbody>
              {relations.slice(offset, offset + pageSize).map((item) => {
                const s = scenarioById.get(item.scenarioId)!,
                  f = featureById.get(item.featureId)!;
                return (
                  <tr key={s.id + '/' + f.id}>
                    <td>
                      <button className="business-title-button" onClick={() => setScenario(s)}>
                        {s.title}
                      </button>
                    </td>
                    <td>
                      <button className="business-title-button" onClick={() => setFeature(f)}>
                        {f.title}
                      </button>
                    </td>
                    <td>
                      <Tag
                        tone={
                          item.role === 'core' ? 'mint' : item.role === 'advanced' ? 'orange' : ''
                        }
                      >
                        {roleLabels[item.role]}
                      </Tag>
                    </td>
                    <td>
                      <p>{item.reason ?? f.description}</p>
                    </td>
                    <td>
                      <Tag>{implementationLabels[f.implementation]}</Tag>
                      <div className="business-row-actions">
                        {f.labId && <Button onClick={() => openLab(f.labId!)}>进入实战</Button>}
                        <Button onClick={() => setFeature(f)}>实现流程</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {!total && <div className="business-empty">没有匹配的项目，请调整筛选条件。</div>}
      </div>
      <div className="business-pagination">
        <span>
          筛选到 {total} 项 · 每页 {pageSize} 项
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
      <div className="business-lab-grid">
        {businessLabDefinitions.map((item) => (
          <div className="business-lab-card" key={item.id}>
            <Tag tone="mint">代表性实战</Tag>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <Button onClick={() => openLab(item.id)}>
              对照学习
              <ArrowRight size={13} />
            </Button>
          </div>
        ))}
      </div>
      {feature && (
        <Modal title="功能的业务与实现" wide onClose={() => setFeature(undefined)}>
          <div className="business-detail">
            <Tag>{implementationLabels[feature.implementation]}</Tag>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
            <h3>业务流程</h3>
            <ol>
              {feature.flow.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            <h3>验收与失败分支</h3>
            <ul>
              {feature.acceptance.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3>在哪些场景使用</h3>
            <div className="business-detail-links">
              {linkedScenarios(feature.id).map((item) => (
                <button
                  key={item.scenarioId}
                  onClick={() => {
                    setScenario(scenarioById.get(item.scenarioId));
                    setFeature(undefined);
                  }}
                >
                  {scenarioById.get(item.scenarioId)?.title} · {roleLabels[item.role]}
                </button>
              ))}
            </div>
            <h3>对照学习</h3>
            <div className="business-row-actions">
              {feature.labId && (
                <Button variant="primary" onClick={() => openLab(feature.labId!)}>
                  打开代表实战
                </Button>
              )}
              {feature.lessonIds
                .filter((id) => lessons.some((item) => item.id === id))
                .map((id) => (
                  <Button
                    key={id}
                    onClick={() => {
                      setFeature(undefined);
                      navigate('lessons', id);
                    }}
                  >
                    <BookOpen size={13} />
                    {lessons.find((item) => item.id === id)?.title}
                  </Button>
                ))}
              {feature.technologyIds.map((id) => (
                <Button
                  key={id}
                  onClick={() => {
                    setFeature(undefined);
                    navigate('hybrid', id);
                  }}
                >
                  技术融合 · {hybridTechnologies.find((item) => item.id === id)?.title ?? id}
                </Button>
              ))}
              {feature.actions?.map((item) => (
                <Button key={item.action} onClick={() => void run(item.action, item.payload)}>
                  {item.label}
                </Button>
              ))}
            </div>
            <h3>源码入口</h3>
            <div className="business-detail-links">
              {feature.sourceFiles.map((item) => (
                <button
                  key={item}
                  onClick={() =>
                    void run(
                      'shell.external',
                      { url: 'https://github.com/morinyan/electron-lab/blob/main/' + item },
                      true,
                    )
                  }
                >
                  <ExternalLink size={12} /> {item}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
      {scenario && (
        <Modal title="产品场景与功能" wide onClose={() => setScenario(undefined)}>
          <div className="business-detail">
            <Tag>{groupTitle(scenario.group, 'scenario')}</Tag>
            <h2>{scenario.title}</h2>
            <p>{scenario.description}</p>
            <h3>典型使用路径</h3>
            <ol>
              {scenario.typicalJourney.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            <h3>场景约束</h3>
            <ul>
              {scenario.constraints.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3>功能对照</h3>
            <div className="business-detail-links">
              {linkedFeatures(scenario.id).map((item) => (
                <button
                  key={item.featureId}
                  onClick={() => {
                    setFeature(featureById.get(item.featureId));
                    setScenario(undefined);
                  }}
                >
                  {featureById.get(item.featureId)?.title} · {roleLabels[item.role]}
                </button>
              ))}
            </div>
            <h3>代表产品与资料</h3>
            <div className="business-detail-links">
              {scenario.examples.map((item) => (
                <button
                  key={item.url}
                  onClick={() => void run('shell.external', { url: item.url }, true)}
                >
                  <ExternalLink size={13} /> {item.name}
                </button>
              ))}
            </div>
            <h3>动手实践</h3>
            <div className="business-row-actions">
              {scenario.labIds.map((id) => (
                <Button key={id} onClick={() => openLab(id)}>
                  {businessLabDefinitions.find((item) => item.id === id)?.title ?? id}
                </Button>
              ))}
              <Button onClick={() => showScenarioFeatures(scenario.id)}>查看完整功能表</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
