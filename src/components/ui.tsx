import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, Copy, ExternalLink, Loader2, X } from 'lucide-react';
import { bridge, isDesktop } from '../bridge';
export function Button({
  children,
  variant = 'default',
  className = '',
  busy = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  busy?: boolean;
}) {
  return (
    <button
      className={'button ' + variant + ' ' + className}
      {...props}
      disabled={busy || props.disabled}
    >
      {busy && <Loader2 size={15} className="spin" />}
      {children}
    </button>
  );
}
export function Tag({ children, tone = '' }: { children: ReactNode; tone?: string }) {
  return <span className={'tag ' + tone}>{children}</span>;
}
export function Empty({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={'switch ' + (checked ? 'checked' : '')}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function CodeBlock({ code, label = 'TypeScript' }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      if (isDesktop) {
        const result = await bridge.invoke('clipboard.write', { text: code });
        if (!result.ok) throw new Error(result.error);
      } else await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="code-block">
      <div className="code-header">
        <span>
          <i />
          {label}
        </span>
        <button aria-label="复制代码" onClick={copy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre>
        <code>
          {code.split(String.fromCharCode(10)).map((line, i) => (
            <span className="code-line" key={i}>
              <span className="line-number">{i + 1}</span>
              <span className={line.trim().startsWith('//') ? 'code-comment' : ''}>
                {line || ' '}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
export function simplify(value: unknown, depth = 0): unknown {
  if (typeof value === 'string')
    return value.startsWith('data:image')
      ? '[图像数据，可在下方预览]'
      : value.length > 2200
        ? value.slice(0, 2200) + ' …'
        : value;
  if (depth > 6) return '[嵌套数据]';
  if (Array.isArray(value)) return value.slice(0, 24).map((item) => simplify(item, depth + 1));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, simplify(item, depth + 1)]),
    );
  return value;
}
export function imagesIn(value: unknown): string[] {
  if (typeof value === 'string')
    return /^data:image[/](png|jpeg|webp);base64,/.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(imagesIn).slice(0, 8);
  if (value && typeof value === 'object') return Object.values(value).flatMap(imagesIn).slice(0, 8);
  return [];
}
export function ResultView({ value, action }: { value: unknown; action?: string }) {
  return (
    <div className="result-view">
      <div className="result-heading">
        <span className="status-dot" />
        {action || '执行结果'}
      </div>
      <pre>{JSON.stringify(simplify(value), null, 2)}</pre>
      {imagesIn(value).map((img, i) => (
        <img className="result-image" key={i} src={img} alt={'原生实验图像 ' + (i + 1)} />
      ))}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={'modal ' + (wide ? 'wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon-button" aria-label="关闭弹窗" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
export function Select({
  value,
  onChange,
  children,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <div className="select-wrap">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {children}
      </select>
      <ChevronDown size={14} />
    </div>
  );
}
export function ExternalButton({
  label = '官方文档',
  onClick,
}: {
  label?: string;
  onClick: () => void;
}) {
  return (
    <Button variant="ghost" onClick={onClick}>
      {label}
      <ExternalLink size={14} />
    </Button>
  );
}
