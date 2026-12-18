import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, History, Redo2, Save, Search, Undo2 } from 'lucide-react';
import type {
  BusinessEditor,
  BusinessEditorVersion,
  BusinessSheet,
} from '../../shared/business-contracts';
import { isDesktop } from '../bridge';
import { Button, Tag } from '../components/ui';
import { cellAddress, findText, initialSheet, recalculateSheet, sheetToCsv } from './engines';
import { downloadBlob, type BusinessLabContext } from './labs';

export function SpreadsheetLab({ state, execute, refresh }: BusinessLabContext) {
  const [cells, setCells] = useState(() => initialSheet.map((row) => [...row]));
  const [revision, setRevision] = useState<number>();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const hydrated = useRef(false);
  useEffect(() => {
    if (!state?.sheet) return;
    if (!hydrated.current) {
      if (!dirty) setCells(state.sheet.cells.map((row) => [...row]));
      setRevision(state.sheet.revision);
      hydrated.current = true;
    } else if (!dirty && state.sheet.revision > (revision ?? -1)) {
      setCells(state.sheet.cells.map((row) => [...row]));
      setRevision(state.sheet.revision);
    }
  }, [state?.sheet, dirty, revision]);
  const values = useMemo(() => recalculateSheet(cells), [cells]);
  const errors = values.flat().filter((value) => value.error).length;
  async function save() {
    setBusy(true);
    try {
      const response = await execute<BusinessSheet>('business.sheet.save', {
        cells,
        expectedRevision: revision,
      });
      if (response.ok && response.data) {
        setCells(response.data.cells.map((row) => [...row]));
        setRevision(response.data.revision);
        setDirty(false);
        await refresh();
      }
    } finally {
      setBusy(false);
    }
  }
  async function exportCsv() {
    const content = '\uFEFF' + sheetToCsv(cells);
    if (isDesktop) await execute('file.export', { content, fileName: 'electron-lab-quote.csv' });
    else
      downloadBlob(
        new Blob([content], { type: 'text/csv;charset=utf-8' }),
        'electron-lab-quote.csv',
      );
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>报价单</h2>
        <Tag>
          {dirty ? '未保存草稿' : '已载入'} · v{revision ?? 0}
        </Tag>
        <Button
          disabled={busy}
          onClick={() => {
            setCells(initialSheet.map((row) => [...row]));
            setDirty(true);
          }}
        >
          恢复示例
        </Button>
        <Button onClick={() => void exportCsv()}>
          <Download size={15} />
          导出 CSV
        </Button>
        <Button
          variant="primary"
          busy={busy}
          disabled={!isDesktop || revision === undefined}
          onClick={() => void save()}
        >
          <Save size={15} />
          保存报价表
        </Button>
      </div>
      <p className="biz-hint">
        修改 B2 或 C2，D2、F2 与汇总会立即重算。每格上方是输入，下方是结果；试试 =A2 或 =F9
        观察错误。
      </p>
      <div className="biz-table-scroll">
        <table className="biz-sheet">
          <caption>5 行 6 列可编辑报价表</caption>
          <thead>
            <tr>
              <th scope="col">行</th>
              {cells[0].map((_, column) => (
                <th key={column} scope="col">
                  {cellAddress(0, column).replace(/\d+$/, '')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <th scope="row">{rowIndex + 1}</th>
                {row.map((cell, column) => (
                  <td
                    key={column}
                    className={values[rowIndex][column].error ? 'biz-cell-error' : ''}
                  >
                    <input
                      aria-label={'单元格 ' + cellAddress(rowIndex, column)}
                      disabled={busy}
                      value={cell}
                      maxLength={500}
                      onChange={(event) => {
                        const text = event.target.value;
                        setCells((current) =>
                          current.map((entry, index) =>
                            index === rowIndex
                              ? entry.map((value, i) => (i === column ? text : value))
                              : entry,
                          ),
                        );
                        setDirty(true);
                      }}
                    />
                    <output aria-label={cellAddress(rowIndex, column) + ' 计算结果'}>
                      {String(values[rowIndex][column].value)}
                    </output>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="biz-hint" role="status">
        {errors
          ? errors + ' 格公式需要修正；其他单元格仍正常计算。'
          : '公式依赖已重新计算。CSV 导出为计算结果，并防护文本公式注入。'}
      </p>
    </section>
  );
}

type Draft = { title: string; text: string };
const defaultDraft: Draft = {
  title: '桌面编辑器学习笔记',
  text: '# 我的 Electron 编辑器\n\n主进程负责持久化，渲染进程负责文本交互。\n\n试着查找“进程”，替换、撤销，再保存一个版本。\n<script>这里只是文本，不会执行。</script>',
};
export function EditorLab({ state, execute, refresh }: BusinessLabContext) {
  const [draft, setDraft] = useState<Draft>(defaultDraft);
  const [revision, setRevision] = useState<number>();
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('进程'),
    [replacement, setReplacement] = useState('线程');
  const [notice, setNotice] = useState(''),
    [history, setHistory] = useState<BusinessEditorVersion[]>([]);
  const [undo, setUndo] = useState<Draft[]>([]),
    [redo, setRedo] = useState<Draft[]>([]);
  const input = useRef<HTMLTextAreaElement>(null),
    hydrated = useRef(false);
  useEffect(() => {
    if (state?.editor && !hydrated.current) {
      const { title, text, revision: savedRevision } = state.editor;
      if (!dirty) setDraft({ title, text });
      setRevision(savedRevision);
      hydrated.current = true;
    } else if (state?.editor && !dirty && state.editor.revision > (revision ?? -1)) {
      const { title, text, revision: savedRevision } = state.editor;
      setDraft({ title, text });
      setRevision(savedRevision);
      hydrated.current = true;
    }
  }, [state?.editor, dirty, revision]);
  function update(next: Draft) {
    if (next.text === draft.text && next.title === draft.title) return;
    setUndo((items) => [...items, draft].slice(-50));
    setRedo([]);
    setDraft(next);
    setDirty(true);
  }
  function travel(direction: 'undo' | 'redo') {
    const source = direction === 'undo' ? undo : redo,
      previous = source.at(-1);
    if (!previous) return;
    if (direction === 'undo') {
      setUndo(source.slice(0, -1));
      setRedo((items) => [...items, draft].slice(-50));
    } else {
      setRedo(source.slice(0, -1));
      setUndo((items) => [...items, draft].slice(-50));
    }
    setDraft(previous);
    setDirty(true);
  }
  function find() {
    const position = findText(draft.text, query, input.current?.selectionEnd ?? 0);
    if (position < 0) {
      setNotice('没有找到匹配文本。');
      return;
    }
    input.current?.focus();
    input.current?.setSelectionRange(position, position + query.length);
    setNotice('已选中第 ' + (position + 1) + ' 个字符处的匹配。');
  }
  function replace() {
    const area = input.current;
    if (!query || !area) return;
    const { selectionStart: start, selectionEnd: end } = area;
    if (draft.text.slice(start, end) !== query) {
      find();
      setNotice('请再次点击替换，以确认当前匹配。');
      return;
    }
    update({ ...draft, text: draft.text.slice(0, start) + replacement + draft.text.slice(end) });
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(start, start + replacement.length);
    });
    setNotice('已替换当前匹配；可撤销。');
  }
  async function versions() {
    const response = await execute<BusinessEditorVersion[]>('business.editor.history');
    if (response.ok) setHistory(response.data ?? []);
  }
  async function save() {
    setBusy(true);
    try {
      const response = await execute<BusinessEditor>('business.editor.save', {
        ...draft,
        expectedRevision: revision,
      });
      if (response.ok && response.data) {
        setDraft({ title: response.data.title, text: response.data.text });
        setRevision(response.data.revision);
        setDirty(false);
        await refresh();
        await versions();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>文本工作区</h2>
        <Tag>
          {dirty ? '未保存' : '已载入'} · v{revision ?? 0}
        </Tag>
        <Button
          aria-label="撤销文本编辑"
          disabled={busy || !undo.length}
          onClick={() => travel('undo')}
        >
          <Undo2 size={15} />
          撤销
        </Button>
        <Button
          aria-label="重做文本编辑"
          disabled={busy || !redo.length}
          onClick={() => travel('redo')}
        >
          <Redo2 size={15} />
          重做
        </Button>
        <Button disabled={!isDesktop} onClick={() => void versions()}>
          <History size={15} />
          版本历史
        </Button>
        <Button
          variant="primary"
          busy={busy}
          disabled={!isDesktop || revision === undefined}
          onClick={() => void save()}
        >
          <Save size={15} />
          保存文本版本
        </Button>
      </div>
      <label className="biz-field">
        文档标题
        <input
          disabled={busy}
          value={draft.title}
          maxLength={120}
          onChange={(event) => update({ ...draft, title: event.target.value })}
        />
      </label>
      <div className="biz-toolbar biz-find">
        <label className="biz-field">
          查找
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <Button disabled={!query} onClick={find}>
          <Search size={15} />
          查找下一处
        </Button>
        <label className="biz-field">
          替换为
          <input value={replacement} onChange={(event) => setReplacement(event.target.value)} />
        </label>
        <Button disabled={busy || !query} onClick={replace}>
          替换当前匹配
        </Button>
      </div>
      <div className="biz-editor-grid">
        <textarea
          ref={input}
          disabled={busy}
          aria-label="业务文本编辑器"
          spellCheck={false}
          value={draft.text}
          maxLength={40000}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
              event.preventDefault();
              travel(event.shiftKey ? 'redo' : 'undo');
            }
          }}
          onChange={(event) => update({ ...draft, text: event.target.value })}
        />
        <div className="biz-plain-preview">
          <h3>安全原文预览</h3>
          <pre>{draft.text}</pre>
        </div>
      </div>
      <p className="biz-hint" role="status">
        {draft.text.split('\n').length} 行 · {draft.text.length} 个字符 ·{' '}
        {notice || 'Cmd/Ctrl+Z 撤销，Shift+Cmd/Ctrl+Z 重做。预览不执行 HTML。'}
      </p>
      {history.length > 0 && (
        <div className="biz-history">
          <h3>磁盘版本 · 最近 {history.length} 条</h3>
          {history.map((version) => (
            <Button
              key={version.revision}
              disabled={busy}
              onClick={() => {
                update({ title: version.title, text: version.text });
                setNotice('历史版本已恢复为草稿，保存后才写入。');
              }}
            >
              v{version.revision} · {new Date(version.updatedAt).toLocaleString()} · 恢复草稿
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}
