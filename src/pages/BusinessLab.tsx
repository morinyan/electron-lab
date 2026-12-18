import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Code2, RefreshCw } from 'lucide-react';
import type { BusinessState } from '../../shared/business-contracts';
import type { LabResult } from '../../shared/contracts';
import { bridge, isDesktop } from '../bridge';
import { Button, PageHeading, ResultView, Tag } from '../components/ui';
import { CanvasLab, MediaLab } from '../business/CanvasMedia';
import { AgentLab, BrowserLab, CalendarLab, ChatLab, TerminalLab } from '../business/ConnectedLabs';
import { GameLab } from '../business/GameLab';
import { EditorLab, SpreadsheetLab } from '../business/SpreadsheetEditor';
import { labGuides, labIds, type BusinessLabContext, type BusinessLabId } from '../business/labs';
import type { PageProps } from '../types';
import '../business/business-labs.css';

const tabLabels: Record<BusinessLabId, string> = {
  spreadsheet: '电子表格',
  chat: '即时消息',
  calendar: '日历',
  editor: '文本编辑器',
  browser: '浏览器',
  canvas: '画板与图片',
  media: '音视频播放器',
  game: '翻牌游戏',
  terminal: '诊断终端',
  agent: '受控 Agent',
};
function validLab(value: string | undefined): BusinessLabId {
  return labIds.includes(value as BusinessLabId) ? (value as BusinessLabId) : 'spreadsheet';
}

export function BusinessLab({ run, navigate, labId }: PageProps & { labId?: string }) {
  const [selected, setSelected] = useState<BusinessLabId>(() => validLab(labId));
  const [state, setState] = useState<BusinessState>(),
    [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [result, setResult] = useState<{ action: string; value: LabResult }>();
  const mounted = useRef(false);
  const guide = labGuides[selected];
  const refresh = useCallback(async () => {
    if (!isDesktop) return;
    setLoading(true);
    try {
      const response = await bridge.invoke<BusinessState>('business.get');
      if (!mounted.current) return;
      if (response.ok && response.data) {
        const snapshot = response.data;
        setState((current) =>
          current && current.revision > snapshot.revision ? current : snapshot,
        );
        setLoadError('');
      } else setLoadError(response.error ?? '业务工作区加载失败。');
    } catch (error) {
      if (mounted.current)
        setLoadError(error instanceof Error ? error.message : '工作区加载失败。');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    setSelected(validLab(labId));
    setResult(undefined);
  }, [labId]);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const unsubscribe = bridge.onEvent((event) => {
      if (event.topic === 'business:changed') void refresh();
    });
    return () => {
      mounted.current = false;
      unsubscribe();
    };
  }, [refresh]);
  async function execute<T = unknown>(
    action: string,
    payload: Record<string, unknown> = {},
  ): Promise<LabResult<T>> {
    const response = (await run(action, payload, true)) as LabResult<T>;
    if (mounted.current) setResult({ action, value: response });
    return response;
  }
  const context: BusinessLabContext = { state, execute, refresh, navigate };
  const labs = {
    spreadsheet: <SpreadsheetLab {...context} />,
    chat: <ChatLab {...context} />,
    calendar: <CalendarLab {...context} />,
    editor: <EditorLab {...context} />,
    browser: <BrowserLab {...context} />,
    canvas: <CanvasLab {...context} />,
    media: <MediaLab {...context} />,
    game: <GameLab />,
    terminal: <TerminalLab {...context} />,
    agent: <AgentLab {...context} />,
  };
  return (
    <div className="page-enter business-labs">
      <PageHeading
        eyebrow="BUSINESS SCENARIO LAB"
        title="业务场景实验室"
        description="从真实产品任务出发，把场景、业务状态、Electron 能力和技术实现串起来。"
      >
        <Button onClick={() => navigate('business')}>
          <ArrowLeft size={15} />
          场景与功能表
        </Button>
        <Button disabled={!isDesktop} busy={loading} onClick={() => void refresh()}>
          <RefreshCw size={15} />
          刷新本机数据
        </Button>
      </PageHeading>
      <div className="biz-lab-tabs" role="tablist" aria-label="选择业务场景实验">
        {labIds.map((id) => (
          <button
            key={id}
            role="tab"
            id={'biz-tab-' + id}
            aria-controls="biz-lab-panel"
            aria-selected={selected === id}
            className={selected === id ? 'active' : ''}
            onClick={() => {
              setSelected(id);
              setResult(undefined);
            }}
          >
            {tabLabels[id]}
          </button>
        ))}
      </div>
      {!isDesktop && (
        <p className="biz-preview-note">
          浏览器预览可体验表格计算、文本、画板、媒体和游戏；主进程持久化、窗口通信、日历导出与原生浏览器需在
          Electron 中运行。
        </p>
      )}
      {loadError && (
        <p className="biz-error" role="alert">
          {loadError}
        </p>
      )}
      <section className="biz-lab-intro">
        <div>
          <div className="biz-eyebrow">代表业务 · 可操作样例</div>
          <h2>{guide.title}</h2>
          <p>{guide.purpose}</p>
        </div>
        <div>
          <Tag>{isDesktop ? 'Electron 桌面运行' : 'Web 预览'}</Tag>
          <p>
            <strong>实际产出：</strong>
            {guide.result}
          </p>
        </div>
      </section>
      <div
        role="tabpanel"
        id="biz-lab-panel"
        aria-labelledby={'biz-tab-' + selected}
        key={selected}
      >
        {labs[selected]}
      </div>
      <section className="biz-teaching biz-card">
        <div className="biz-toolbar">
          <h2>
            <BookOpen size={18} />
            接入与教学流程
          </h2>
          <Tag>{tabLabels[selected]}</Tag>
        </div>
        <ol className="biz-learning-steps">
          {guide.steps.map((step, index) => (
            <li key={step}>
              <span>{index + 1}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
        <div className="biz-source">
          <Code2 size={16} />
          <code>{guide.entry}</code>
        </div>
        <p className="biz-hint">
          <strong>实现范围：</strong>
          {guide.limits}
        </p>
      </section>
      {result && <ResultView action={result.action} value={result.value} />}
    </div>
  );
}
