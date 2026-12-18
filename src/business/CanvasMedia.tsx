import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Download, Pause, Play, Redo2, RotateCw, Undo2 } from 'lucide-react';
import { isDesktop } from '../bridge';
import { Button, Tag } from '../components/ui';
import { createToneWav, grayscalePixels } from './engines';
import { downloadBlob, type BusinessLabContext } from './labs';

function blobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('无法读取图片导出内容。'));
    reader.readAsDataURL(blob);
  });
}

export function CanvasLab({ execute }: BusinessLabContext) {
  const canvas = useRef<HTMLCanvasElement>(null),
    snapshots = useRef<ImageData[]>([]),
    cursor = useRef(-1);
  const drawing = useRef<{ pointer: number; x: number; y: number } | null>(null);
  const [color, setColor] = useState('#197563'),
    [pen, setPen] = useState(5);
  const [width, setWidth] = useState(640),
    [height, setHeight] = useState(360);
  const [history, setHistory] = useState({ index: -1, count: 0 });
  const [notice, setNotice] = useState('拖动画笔或导入本机图片。'),
    [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  function remember() {
    const target = canvas.current,
      context = target?.getContext('2d');
    if (!target || !context) return;
    snapshots.current = [
      ...snapshots.current.slice(0, cursor.current + 1),
      context.getImageData(0, 0, target.width, target.height),
    ].slice(-20);
    cursor.current = snapshots.current.length - 1;
    setHistory({ index: cursor.current, count: snapshots.current.length });
  }
  useEffect(() => {
    mounted.current = true;
    const target = canvas.current,
      context = target?.getContext('2d');
    if (target && context) {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, target.width, target.height);
      remember();
    }
    return () => {
      mounted.current = false;
      snapshots.current = [];
      cursor.current = -1;
      drawing.current = null;
    };
  }, []);
  function undo(delta: number) {
    const index = cursor.current + delta,
      image = snapshots.current[index],
      target = canvas.current;
    if (!image || !target) return;
    drawing.current = null;
    target.width = image.width;
    target.height = image.height;
    target.getContext('2d')?.putImageData(image, 0, 0);
    cursor.current = index;
    setWidth(image.width);
    setHeight(image.height);
    setHistory({ index, count: snapshots.current.length });
  }
  function coordinates(event: PointerEvent<HTMLCanvasElement>) {
    const target = event.currentTarget,
      rectangle = target.getBoundingClientRect();
    return {
      x: ((event.clientX - rectangle.left) * target.width) / rectangle.width,
      y: ((event.clientY - rectangle.top) * target.height) / rectangle.height,
    };
  }
  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (busy || drawing.current || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = coordinates(event),
      context = event.currentTarget.getContext('2d');
    drawing.current = { pointer: event.pointerId, ...point };
    if (context) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(point.x, point.y, pen / 2, 0, Math.PI * 2);
      context.fill();
    }
  }
  function draw(event: PointerEvent<HTMLCanvasElement>) {
    const previous = drawing.current;
    if (!previous || previous.pointer !== event.pointerId) return;
    const point = coordinates(event),
      context = event.currentTarget.getContext('2d');
    if (context) {
      context.strokeStyle = color;
      context.lineWidth = pen;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      context.moveTo(previous.x, previous.y);
      context.lineTo(point.x, point.y);
      context.stroke();
    }
    drawing.current = { pointer: event.pointerId, ...point };
  }
  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (drawing.current?.pointer !== event.pointerId) return;
    drawing.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    remember();
  }
  function transform(kind: 'resize' | 'crop' | 'rotate' | 'gray' | 'clear') {
    const target = canvas.current,
      context = target?.getContext('2d');
    if (!target || !context || busy) return;
    drawing.current = null;
    if (kind === 'gray') {
      const image = context.getImageData(0, 0, target.width, target.height);
      image.data.set(grayscalePixels(image.data));
      context.putImageData(image, 0, 0);
    } else if (kind === 'clear') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, target.width, target.height);
    } else {
      const copy = document.createElement('canvas');
      copy.width = target.width;
      copy.height = target.height;
      copy.getContext('2d')?.drawImage(target, 0, 0);
      if (kind === 'resize') {
        if (
          !Number.isInteger(width) ||
          !Number.isInteger(height) ||
          width < 64 ||
          width > 1024 ||
          height < 64 ||
          height > 1024
        ) {
          setNotice('输出尺寸需为 64～1024 的整数像素。');
          return;
        }
        target.width = width;
        target.height = height;
      }
      const output = target.getContext('2d')!;
      output.fillStyle = '#ffffff';
      output.fillRect(0, 0, target.width, target.height);
      if (kind === 'rotate') {
        const scale = Math.min(target.width / copy.height, target.height / copy.width);
        output.save();
        output.translate(target.width / 2, target.height / 2);
        output.rotate(Math.PI / 2);
        output.scale(scale, scale);
        output.drawImage(copy, -copy.width / 2, -copy.height / 2);
        output.restore();
      } else if (kind === 'crop')
        output.drawImage(
          copy,
          copy.width * 0.15,
          copy.height * 0.15,
          copy.width * 0.7,
          copy.height * 0.7,
          0,
          0,
          target.width,
          target.height,
        );
      else output.drawImage(copy, 0, 0, target.width, target.height);
    }
    remember();
    setNotice(
      '已执行 ' +
        {
          resize: '缩放',
          crop: '中心 70% 裁剪',
          rotate: '90° 旋转并适配画布',
          gray: '灰度',
          clear: '清空',
        }[kind] +
        '；可撤销。',
    );
  }
  async function importImage(file: File | undefined) {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice('请选择不超过 5 MB 的 PNG/JPEG 图片。');
      return;
    }
    setBusy(true);
    let image: ImageBitmap | undefined;
    try {
      image = await createImageBitmap(file);
      if (!mounted.current) return;
      if (image.width * image.height > 16_000_000) throw new Error('解码后图片最多 1600 万像素。');
      const target = canvas.current,
        context = target?.getContext('2d');
      if (!target || !context) return;
      const scale = Math.min(target.width / image.width, target.height / image.height);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, target.width, target.height);
      context.drawImage(
        image,
        (target.width - image.width * scale) / 2,
        (target.height - image.height * scale) / 2,
        image.width * scale,
        image.height * scale,
      );
      remember();
      setNotice(
        '已导入 ' +
          file.name +
          '，原图 ' +
          image.width +
          '×' +
          image.height +
          '，等比适配当前画布。',
      );
    } catch (error) {
      if (mounted.current) setNotice(error instanceof Error ? error.message : '图片无法解码。');
    } finally {
      image?.close();
      if (mounted.current) setBusy(false);
    }
  }
  async function exportPng() {
    const target = canvas.current;
    if (!target) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob>((resolve, reject) =>
        target.toBlob(
          (image) => (image ? resolve(image) : reject(new Error('PNG 编码失败。'))),
          'image/png',
        ),
      );
      if (isDesktop) {
        const url = await blobDataUrl(blob);
        const response = await execute<{ saved?: boolean; canceled?: boolean }>(
          'file.exportBinary',
          {
            base64: url.split(',')[1],
            mime: 'image/png',
            fileName: 'electron-lab-canvas.png',
          },
        );
        if (mounted.current)
          setNotice(
            !response.ok
              ? (response.error ?? 'PNG 已编码，保存失败。')
              : response.data?.canceled
                ? 'PNG 已编码，你取消了本次保存。'
                : response.data?.saved
                  ? '真实 PNG 图像已保存到所选位置。'
                  : 'PNG 已编码，请查看下方导出结果。',
          );
      } else {
        downloadBlob(blob, 'electron-lab-canvas.png');
        if (mounted.current) setNotice('真实 PNG 已交给浏览器下载。');
      }
    } catch (error) {
      if (mounted.current) setNotice(error instanceof Error ? error.message : '导出失败。');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>像素工作台</h2>
        <Tag>最多 20 步历史</Tag>
        <label className="biz-compact">
          画笔颜色
          <input
            type="color"
            aria-label="画笔颜色"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />
        </label>
        <label className="biz-compact">
          线宽
          <input
            type="range"
            aria-label="画笔线宽"
            min="1"
            max="30"
            value={pen}
            onChange={(event) => setPen(Number(event.target.value))}
          />
          {pen}px
        </label>
        <Button disabled={busy || history.index <= 0} onClick={() => undo(-1)}>
          <Undo2 size={15} />
          撤销画板
        </Button>
        <Button disabled={busy || history.index >= history.count - 1} onClick={() => undo(1)}>
          <Redo2 size={15} />
          重做画板
        </Button>
        <Button disabled={busy} onClick={() => transform('clear')}>
          清空
        </Button>
      </div>
      <div className="biz-canvas-wrap">
        <canvas
          ref={canvas}
          width="640"
          height="360"
          aria-label="可绘制的像素画板"
          onPointerDown={start}
          onPointerMove={draw}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        />
      </div>
      <div className="biz-toolbar">
        <label className="biz-field">
          导入本机图片
          <input
            type="file"
            accept="image/png,image/jpeg"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void importImage(file);
            }}
          />
        </label>
        <Button disabled={busy} onClick={() => transform('crop')}>
          中心裁剪 70%
        </Button>
        <Button disabled={busy} onClick={() => transform('rotate')}>
          <RotateCw size={15} />
          旋转 90°
        </Button>
        <Button disabled={busy} onClick={() => transform('gray')}>
          灰度
        </Button>
      </div>
      <div className="biz-toolbar">
        <label className="biz-field">
          输出宽度
          <input
            type="number"
            aria-label="画布输出宽度"
            min="64"
            max="1024"
            value={width}
            onChange={(event) => setWidth(Number(event.target.value))}
          />
        </label>
        <label className="biz-field">
          输出高度
          <input
            type="number"
            aria-label="画布输出高度"
            min="64"
            max="1024"
            value={height}
            onChange={(event) => setHeight(Number(event.target.value))}
          />
        </label>
        <Button disabled={busy} onClick={() => transform('resize')}>
          应用缩放
        </Button>
        <Button variant="primary" busy={busy} onClick={() => void exportPng()}>
          <Download size={15} />
          导出 PNG
        </Button>
      </div>
      <p className="biz-hint" role="status">
        {notice}
      </p>
    </section>
  );
}

type MediaItem = {
  id: string;
  title: string;
  kind: 'audio' | 'video';
  url: string;
  bytes: number;
  generated?: boolean;
};
export function MediaLab({ navigate }: BusinessLabContext) {
  const [items, setItems] = useState<MediaItem[]>([]),
    [selectedId, setSelectedId] = useState('');
  const [playing, setPlaying] = useState(false),
    [time, setTime] = useState(0),
    [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.5),
    [speed, setSpeed] = useState(1),
    [loop, setLoop] = useState(false);
  const [notice, setNotice] = useState('样例为本机生成的 440 Hz / 2 秒 PCM WAV。');
  const element = useRef<HTMLMediaElement | null>(null),
    urls = useRef(new Set<string>()),
    autoPlay = useRef(false);
  const lastElement = useRef<HTMLMediaElement | null>(null);
  const assignMedia = useCallback((value: HTMLMediaElement | null) => {
    if (!value) element.current?.pause();
    element.current = value;
    if (value) lastElement.current = value;
  }, []);
  const active = items.find((item) => item.id === selectedId) ?? items[0];
  function sample(): MediaItem {
    const bytes = createToneWav(),
      url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' }));
    urls.current.add(url);
    return {
      id: crypto.randomUUID(),
      title: '内置 440 Hz 音调 · 2 秒 WAV',
      kind: 'audio',
      url,
      bytes: bytes.byteLength,
      generated: true,
    };
  }
  useEffect(() => {
    const item = sample();
    setItems([item]);
    setSelectedId(item.id);
    return () => {
      lastElement.current?.pause();
      lastElement.current?.removeAttribute('src');
      lastElement.current?.load();
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current.clear();
    };
  }, []);
  useEffect(() => {
    setTime(0);
    setDuration(0);
    setPlaying(false);
  }, [active?.id]);
  useEffect(() => {
    if (element.current) {
      element.current.volume = volume;
      element.current.playbackRate = speed;
      element.current.loop = loop;
    }
  }, [volume, speed, loop, active?.id]);
  async function toggle() {
    const media = element.current;
    if (!media) return;
    try {
      if (media.paused) await media.play();
      else media.pause();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '当前格式无法播放。');
    }
  }
  function choose(id: string, autoplay = false) {
    element.current?.pause();
    autoPlay.current = autoplay;
    setSelectedId(id);
  }
  function selectFiles(files: FileList | null) {
    if (!files) return;
    const added: MediaItem[] = [];
    let rejected = 0;
    for (const file of Array.from(files)) {
      const kind = file.type.startsWith('video/')
        ? 'video'
        : file.type.startsWith('audio/')
          ? 'audio'
          : null;
      if (!kind || file.size > 200 * 1024 * 1024 || items.length + added.length >= 20) {
        rejected++;
        continue;
      }
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      added.push({ id: crypto.randomUUID(), title: file.name, kind, url, bytes: file.size });
    }
    setItems((current) => [...current, ...added]);
    if (added[0]) choose(added[0].id);
    setNotice(
      '已添加 ' +
        added.length +
        ' 个本机文件；' +
        (rejected ? rejected + ' 个文件超出格式、200 MB 或 20 项限制。' : '没有复制或上传文件。'),
    );
  }
  function remove(item: MediaItem) {
    if (active?.id === item.id) element.current?.pause();
    const remaining = items.filter((entry) => entry.id !== item.id);
    setItems(remaining);
    if (selectedId === item.id) setSelectedId(remaining[0]?.id ?? '');
    URL.revokeObjectURL(item.url);
    urls.current.delete(item.url);
  }
  const mediaProps = {
    src: active?.url,
    controls: true,
    loop,
    preload: 'metadata' as const,
    onTimeUpdate: () => setTime(element.current?.currentTime ?? 0),
    onDurationChange: () =>
      setDuration(Number.isFinite(element.current?.duration) ? element.current!.duration : 0),
    onLoadedMetadata: () => {
      const media = element.current;
      if (media) {
        media.volume = volume;
        media.playbackRate = speed;
        if (autoPlay.current) {
          autoPlay.current = false;
          void media.play().catch(() => setNotice('自动播放被阻止，请点击播放。'));
        }
      }
    },
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => {
      setPlaying(false);
      const index = items.findIndex((item) => item.id === active?.id);
      if (!loop && items[index + 1]) choose(items[index + 1].id, true);
    },
    onError: () =>
      setNotice('媒体无法解码。请尝试其他格式；支持程度由 Electron/Chromium 的解码器决定。'),
  };
  return (
    <section className="biz-card">
      <div className="biz-toolbar">
        <h2>本机播放列表</h2>
        <Tag>{items.length} 项 · 不上传</Tag>
        <label className="biz-field">
          选择音视频
          <input
            type="file"
            accept="audio/*,video/*"
            multiple
            onChange={(event) => {
              selectFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
        <Button
          disabled={items.length >= 20}
          onClick={() => {
            const item = sample();
            setItems((current) => [...current, item]);
            choose(item.id);
          }}
        >
          生成 WAV 音调
        </Button>
      </div>
      <div className="biz-media-layout">
        <div className="biz-media-stage">
          <h3>{active?.title || '选择一项媒体开始播放'}</h3>
          {active &&
            (active.kind === 'video' ? (
              <video
                key={active.id}
                ref={assignMedia}
                {...mediaProps}
                aria-label="本地视频播放器"
              />
            ) : (
              <div className="biz-audio-stage">
                <span>♪</span>
                <audio
                  key={active.id}
                  ref={assignMedia}
                  {...mediaProps}
                  aria-label="本地音频播放器"
                />
              </div>
            ))}
          <div className="biz-toolbar">
            <Button disabled={!active} onClick={() => void toggle()}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? '暂停媒体' : '播放媒体'}
            </Button>
            <label className="biz-compact">
              循环当前
              <input
                type="checkbox"
                checked={loop}
                onChange={(event) => setLoop(event.target.checked)}
              />
            </label>
            <label className="biz-compact">
              倍速
              <select
                aria-label="媒体播放倍速"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
              >
                {[0.5, 1, 1.25, 1.5, 2].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="biz-compact">
            播放进度
            <input
              type="range"
              aria-label="媒体播放进度"
              min="0"
              max={duration || 1}
              step="0.05"
              disabled={!duration}
              value={Math.min(time, duration || 1)}
              onChange={(event) => {
                if (element.current) element.current.currentTime = Number(event.target.value);
              }}
            />
            {time.toFixed(1)} / {duration.toFixed(1)} 秒
          </label>
          <label className="biz-compact">
            音量
            <input
              type="range"
              aria-label="媒体音量"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
            />
            {Math.round(volume * 100)}%
          </label>
        </div>
        <aside className="biz-playlist">
          {items.map((item) => (
            <div key={item.id} className={item.id === active?.id ? 'active' : ''}>
              <button onClick={() => choose(item.id)} aria-pressed={item.id === active?.id}>
                {item.title}
                <small>
                  {item.kind} · {(item.bytes / 1024).toFixed(1)} KB
                </small>
              </button>
              <button aria-label={'移除媒体 ' + item.title} onClick={() => remove(item)}>
                ×
              </button>
            </div>
          ))}
        </aside>
      </div>
      <p className="biz-hint" role="status">
        {notice}
      </p>
      <Button onClick={() => navigate('hybrid', 'ffmpeg')}>学习 FFmpeg 转码与视频剪辑接入</Button>
    </section>
  );
}
