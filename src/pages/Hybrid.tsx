import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Cpu,
  ExternalLink,
  FlaskConical,
  Layers3,
  Play,
  RefreshCw,
  Search,
  Square,
} from 'lucide-react';
import { bridge, isDesktop } from '../bridge';
import { Button, CodeBlock, PageHeading, ResultView, Tag } from '../components/ui';
import { hybridCategories, hybridTechnologies } from '../data/hybrid';
import { runGpuDemo, runWasmDemo } from '../hybrid/compute';
import type { LabResult } from '../../shared/contracts';
import type { PageProps } from '../types';

interface RuntimeInfo {
  state?: string;
  available?: boolean;
  reason?: string;
  message?: string;
  version?: string;
}
interface RuntimeStatus {
  runtimes?: Record<string, RuntimeInfo>;
}
interface HybridProgress {
  jobId?: string;
  kind?: string;
  state?: string;
  message?: string;
}
const implementationLabels = {
  bundled: '随应用提供',
  optional: '需要本机运行时',
  guide: '接入参考路线',
};
const sampleText =
  'Electron connects Python with JSON. Electron keeps the interface responsive. Python analyzes local text.';

export function Hybrid({ run, technologyId }: PageProps & { technologyId?: string }) {
  const [selectedId, setSelectedId] = useState(() =>
    hybridTechnologies.some((item) => item.id === technologyId) ? technologyId! : 'sqlite',
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState<RuntimeStatus>();
  const [nativeStatus, setNativeStatus] = useState<RuntimeInfo>();
  const [busy, setBusy] = useState<string>();
  const [results, setResults] = useState<Record<string, { action: string; result: LabResult }>>({});
  const [valuesText, setValuesText] = useState('1, 2, 3, 4, 5');
  const [searchText, setSearchText] = useState('Electron');
  const [pythonText, setPythonText] = useState(sampleText);
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [prompt, setPrompt] = useState(
    '用三句话说明 Electron 主进程与 Python 子进程怎样通过 JSON 协作。',
  );
  const [audioUrl, setAudioUrl] = useState<string>();
  const [progress, setProgress] = useState<HybridProgress>();
  const [visited, setVisited] = useState<string[]>([]);
  const audioReference = useRef<string | undefined>(undefined);
  const mounted = useRef(true);
  const selected =
    hybridTechnologies.find((item) => item.id === selectedId) ?? hybridTechnologies[0];
  const displayed = hybridTechnologies.filter(
    (item) =>
      (category === 'all' || item.category === category) &&
      (!query ||
        [item.title, item.summary, ...item.useCases]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const result = results[selected.id];
  const runtimeKey = selected.id === 'ffmpeg' ? 'ffmpeg' : selected.id;
  const runtime = selected.id === 'node-api' ? nativeStatus : status?.runtimes?.[runtimeKey];
  useEffect(() => {
    if (technologyId && hybridTechnologies.some((item) => item.id === technologyId)) {
      setSelectedId(technologyId);
      setQuery('');
      setCategory('all');
    }
  }, [technologyId]);

  async function refresh() {
    if (!isDesktop) return;
    const responses = await Promise.all([
      bridge.invoke<RuntimeStatus>('hybrid.status'),
      bridge.invoke<RuntimeInfo>('hybrid.native.status'),
    ]);
    if (!mounted.current) return;
    if (responses[0].ok) {
      setStatus(responses[0].data);
      const ollama = responses[0].data?.runtimes?.ollama as
        (RuntimeInfo & { models?: { name: string }[] }) | undefined;
      if (ollama?.state === 'available') {
        const detected = (ollama.models ?? []).map((item) => item.name);
        setModels(detected);
        setModel((current) => (detected.includes(current) ? current : (detected[0] ?? '')));
      } else {
        setModels([]);
        setModel('');
      }
    }
    if (responses[1].ok) setNativeStatus(responses[1].data);
  }
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic === 'hybrid:progress') setProgress(event.data as HybridProgress);
    });
    return () => {
      mounted.current = false;
      unsubscribe();
      if (audioReference.current) URL.revokeObjectURL(audioReference.current);
      if (isDesktop) void bridge.invoke('hybrid.cancel');
    };
  }, []);

  function numbers(): number[] {
    const tokens = valuesText
      .trim()
      .split(/[，,\s]+/)
      .filter(Boolean);
    if (!tokens.length || tokens.length > 100_000) throw new Error('请输入 1～100000 个数字。');
    const values = tokens.map(Number);
    if (values.some((value) => !Number.isFinite(value) || Math.abs(value) > 1e9))
      throw new Error('输入需要有限数字，绝对值最多 1e9。');
    return values;
  }
  async function execute(action: string, originalPayload: Record<string, unknown> = {}) {
    const id = selected.id;
    setBusy(action);
    let response: LabResult;
    try {
      const payload = { ...originalPayload };
      if (['hybrid.native.run', 'hybrid.wasm.run', 'hybrid.wasm.renderer'].includes(action))
        payload.values = numbers();
      if (action === 'hybrid.sqlite.search') payload.query = searchText;
      if (action === 'hybrid.python.analyze') payload.text = pythonText;
      if (action === 'hybrid.ai.generate') Object.assign(payload, { model, prompt });
      if (action === 'hybrid.gpu.run') response = { ok: true, data: await runGpuDemo() };
      else if (action === 'hybrid.wasm.renderer')
        response = { ok: true, data: await runWasmDemo(payload.values) };
      else response = await run(action, payload, true);
      if (response.ok && action === 'hybrid.ai.models') {
        const data = response.data as { models?: { name: string }[] };
        const detected = (data.models ?? []).map((item) => item.name);
        if (mounted.current) {
          setModels(detected);
          setModel((current) => (detected.includes(current) ? current : (detected[0] ?? '')));
        }
      }
      if (!response.ok && action === 'hybrid.ai.models' && mounted.current) {
        setModels([]);
        setModel('');
      }
      if (response.ok && action === 'hybrid.media.generate') {
        const data = response.data as { audioBase64?: string };
        if (data.audioBase64 && mounted.current) {
          const binary = atob(data.audioBase64);
          const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
          const next = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
          if (audioReference.current) URL.revokeObjectURL(audioReference.current);
          audioReference.current = next;
          setAudioUrl(next);
        }
      }
    } catch (error) {
      response = { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
    if (mounted.current) {
      setResults((previous) => ({ ...previous, [id]: { action, result: response } }));
      const data = response.data as { available?: boolean; verified?: boolean } | undefined;
      if (
        response.ok &&
        data?.available !== false &&
        data?.verified !== false &&
        !['hybrid.native.status', 'hybrid.ai.models'].includes(action)
      )
        setVisited((previous) => (previous.includes(id) ? previous : [...previous, id]));
      setBusy(undefined);
      if (action === 'hybrid.ai.models') void refresh();
    }
  }
  const hasComputeInput = ['node-api', 'wasm'].includes(selected.id);
  return (
    <div className="page-enter hybrid-page">
      <PageHeading
        eyebrow="ONE DESKTOP. MANY ENGINES."
        title="技术融合"
        description="Electron 管理桌面与权限，把数据库、原生算法、媒体和多语言能力接到同一个客户端。"
      >
        <Button onClick={() => void refresh()} disabled={!isDesktop}>
          <RefreshCw size={15} />
          检测本机运行条件
        </Button>
      </PageHeading>
      <div className="hybrid-summary">
        <div>
          <Layers3 size={19} />
          <strong>{hybridTechnologies.length}</strong>
          <span>技术接入路线</span>
        </div>
        <div>
          <FlaskConical size={19} />
          <strong>
            {hybridTechnologies.filter((item) => item.implementation !== 'guide').length}
          </strong>
          <span>可运行实验</span>
        </div>
        <div>
          <Cpu size={19} />
          <strong>4</strong>
          <span>随应用提供</span>
        </div>
      </div>
      {!isDesktop && (
        <p className="hybrid-notice">
          浏览器可以学习接入步骤、运行 WASM 与 WebGL；数据库、Python、FFmpeg
          和原生模块实验需要桌面客户端。
        </p>
      )}
      <div className="hybrid-layout">
        <aside className="panel hybrid-catalog">
          <label className="hybrid-search">
            <Search size={16} />
            <input
              aria-label="搜索融合技术"
              placeholder="搜索技术或使用场景"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select
            aria-label="融合技术分类"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">全部接入路线</option>
            {hybridCategories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <nav aria-label="技术接入路线">
            {displayed.map((item) => (
              <button
                key={item.id}
                className={selected.id === item.id ? 'active' : ''}
                onClick={() => {
                  setSelectedId(item.id);
                  setProgress(undefined);
                }}
              >
                <div>
                  <strong>{item.title}</strong>
                  {visited.includes(item.id) && <Check size={13} />}
                </div>
                <span>{implementationLabels[item.implementation]}</span>
              </button>
            ))}
            {!displayed.length && <p className="hybrid-muted">没有匹配的路线，请换个关键词。</p>}
          </nav>
        </aside>
        <section className="hybrid-detail" aria-label="技术接入详情">
          <div className="panel hybrid-intro">
            <Tag
              tone={
                selected.implementation === 'bundled'
                  ? 'mint'
                  : selected.implementation === 'optional'
                    ? 'orange'
                    : ''
              }
            >
              {implementationLabels[selected.implementation]}
            </Tag>
            <h2>{selected.title}</h2>
            <p>{selected.summary}</p>
            <div className="hybrid-use-cases">
              {selected.useCases.map((item) => (
                <Tag key={item}>{item}</Tag>
              ))}
            </div>
            <p className="hybrid-runtime">{selected.runtime}</p>
            {runtime && (
              <div className="hybrid-runtime-state">
                <span className="status-dot" />
                <strong>
                  {runtime.state === 'available' || runtime.available
                    ? '运行条件已检测'
                    : runtime.state === 'not-checked'
                      ? '等待手动检测'
                      : '当前条件未满足'}
                </strong>
                <span>{runtime.reason ?? runtime.message ?? runtime.version}</span>
              </div>
            )}
          </div>
          <div className="panel hybrid-lab">
            <div className="panel-title">
              <FlaskConical size={17} />
              <h2>动手接入</h2>
              <Tag>{selected.implementation === 'guide' ? '参考实现' : '真实运行'}</Tag>
            </div>
            {selected.implementation === 'guide' ? (
              <p className="hybrid-muted">
                这条路线提供接入方法与官方参考。需要你准备对应
                SDK、设备、账号或运行时后实现，当前应用不会返回模拟的成功结果。
              </p>
            ) : (
              <>
                {selected.id === 'sqlite' && (
                  <label className="hybrid-field">
                    全文搜索
                    <input
                      aria-label="SQLite 查询"
                      value={searchText}
                      onChange={(event) => setSearchText(event.target.value)}
                      placeholder="先索引当前笔记，再输入查询"
                    />
                  </label>
                )}
                {hasComputeInput && (
                  <label className="hybrid-field">
                    数值输入
                    <input
                      aria-label="计算数值"
                      value={valuesText}
                      onChange={(event) => setValuesText(event.target.value)}
                      placeholder="用逗号或空格分隔有限数字"
                    />
                  </label>
                )}
                {selected.id === 'python' && (
                  <label className="hybrid-field">
                    分析文本
                    <textarea
                      aria-label="Python 分析文本"
                      value={pythonText}
                      onChange={(event) => setPythonText(event.target.value)}
                      maxLength={80_000}
                      rows={4}
                    />
                  </label>
                )}
                {selected.id === 'ollama' && (
                  <>
                    <label className="hybrid-field">
                      已检测的本机模型
                      <select
                        aria-label="Ollama 模型"
                        value={model}
                        onChange={(event) => setModel(event.target.value)}
                        disabled={!models.length}
                      >
                        <option value="">先检测本机已安装模型</option>
                        {models.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="hybrid-field">
                      生成内容
                      <textarea
                        aria-label="本地模型提示词"
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        rows={3}
                        maxLength={8000}
                      />
                    </label>
                  </>
                )}
                <div className="hybrid-actions">
                  {selected.actions?.map((item, index) => (
                    <Button
                      key={item.action + index}
                      variant={index === 0 ? 'primary' : 'default'}
                      busy={busy === item.action}
                      disabled={
                        !!busy ||
                        (!isDesktop &&
                          !['hybrid.gpu.run', 'hybrid.wasm.renderer'].includes(item.action))
                      }
                      onClick={() => void execute(item.action, item.payload)}
                    >
                      <Play size={14} />
                      {item.label}
                    </Button>
                  ))}
                  {selected.id === 'wasm' && (
                    <Button
                      disabled={!!busy}
                      busy={busy === 'hybrid.wasm.renderer'}
                      onClick={() => void execute('hybrid.wasm.renderer')}
                    >
                      <Play size={14} />
                      在渲染进程运行 WASM
                    </Button>
                  )}
                  {selected.id === 'ollama' && (
                    <Button
                      disabled={!model || !prompt.trim() || !!busy || !isDesktop}
                      busy={busy === 'hybrid.ai.generate'}
                      onClick={() => void execute('hybrid.ai.generate')}
                    >
                      <Play size={14} />
                      使用选中模型生成
                    </Button>
                  )}
                  {!!busy && isDesktop && !['node-api', 'wasm', 'gpu'].includes(selected.id) && (
                    <Button onClick={() => void bridge.invoke('hybrid.cancel')}>
                      <Square size={13} />
                      取消当前任务
                    </Button>
                  )}
                </div>
                {progress?.message && (
                  <p className="hybrid-progress" role="status">
                    {progress.message}
                  </p>
                )}
                {selected.id === 'ffmpeg' && audioUrl && (
                  <audio controls src={audioUrl} aria-label="FFmpeg 生成的两秒音频" />
                )}
                {result && (
                  <div
                    className={result.result.ok ? 'hybrid-result' : 'hybrid-result failed'}
                    data-testid="hybrid-result"
                  >
                    <ResultView
                      action={result.action}
                      value={
                        result.result.ok
                          ? result.result.data
                          : { error: result.result.error, code: result.result.code }
                      }
                    />
                  </div>
                )}
              </>
            )}
          </div>
          <div className="panel hybrid-flow">
            <div className="panel-title">
              <Layers3 size={17} />
              <h2>请求怎样穿过技术边界</h2>
            </div>
            <ol>
              {selected.flow.map((item, index) => (
                <li key={item}>
                  <span>{index + 1}</span>
                  {item}
                  {index < selected.flow.length - 1 && <ArrowRight size={13} />}
                </li>
              ))}
            </ol>
          </div>
          <div className="panel hybrid-tutorial">
            <div className="panel-title">
              <BookOpen size={17} />
              <h2>接入教学流程</h2>
            </div>
            <ol>
              {selected.steps.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            {selected.actions?.length && selected.id !== 'gpu' ? (
              <CodeBlock
                label="受控调用示例"
                code={selected.actions
                  .map(
                    (item) =>
                      'await window.electronLab.invoke(' +
                      JSON.stringify(item.action) +
                      ', ' +
                      JSON.stringify(item.payload ?? {}, null, 2) +
                      ');',
                  )
                  .join('\n\n')}
              />
            ) : null}
            {selected.id === 'gpu' && (
              <CodeBlock
                label="渲染进程"
                code={
                  'import { runGpuDemo } from "../hybrid/compute";\nconst result = await runGpuDemo([1, 2, 3, 4]);\n// 检查实际回读像素与 verified，结束时释放 WebGL 资源。'
                }
              />
            )}
            <h3>常见问题与边界</h3>
            <ul>
              {selected.pitfalls.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="hybrid-exercise">
              <strong>继续练习</strong>
              <p>{selected.exercise}</p>
            </div>
            <h3>源码入口</h3>
            <div className="hybrid-source-files">
              {selected.sourceFiles.map((item) => (
                <code key={item}>{item}</code>
              ))}
            </div>
            <h3>官方参考</h3>
            <div className="hybrid-references">
              {selected.references.map((item) => (
                <a
                  key={item.url}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(event) => {
                    if (isDesktop) {
                      event.preventDefault();
                      void run('shell.external', { url: item.url }, true);
                    }
                  }}
                >
                  <ExternalLink size={13} />
                  {item.label}
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
