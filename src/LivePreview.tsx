import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import type { Mode, Portfolio } from './portfolio';
import { initialMode } from './theme';
import './preview.css';

const devices = {
  mobile: { label: 'Celular', width: 375, height: 812 },
  tablet: { label: 'Tablet', width: 768, height: 1024 },
  desktop: { label: 'Escritorio', width: 1440, height: 900 },
} as const;

export default function LivePreview({ content }: { content: Portfolio }) {
  const [device, setDevice] = useState<keyof typeof devices>('mobile');
  const [mode, setMode] = useState<Mode>(initialMode);
  const [availableWidth, setAvailableWidth] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const draft = useDeferredValue(content);
  const dimensions = devices[device];
  const scale = availableWidth ? Math.min(1, availableWidth / dimensions.width) : 0;

  const sendDraft = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: 'portfolio-preview-update', content: draft, mode }, window.location.origin);
  }, [draft, mode]);

  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => setAvailableWidth(entry.contentRect.width));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const ready = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow
        && event.data?.type === 'portfolio-preview-ready') sendDraft();
    };
    window.addEventListener('message', ready);
    sendDraft();
    return () => window.removeEventListener('message', ready);
  }, [sendDraft]);

  return <div className="live-preview">
    <div className="preview-toolbar">
      <div className="preview-devices" role="group" aria-label="Tamaño de la vista previa">
        {(Object.entries(devices) as [keyof typeof devices, typeof devices[keyof typeof devices]][]).map(([key, item]) =>
          <button key={key} type="button" className="secondary" aria-pressed={device === key} onClick={() => setDevice(key)}>{item.label}</button>)}
      </div>
      <label>Tema de la vista previa<select value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
        <option value="light">Día</option><option value="dark">Noche</option>
      </select></label>
    </div>
    <p className="preview-caption">{dimensions.width} × {dimensions.height} · Los cambios se muestran sin guardarlos. Los enlaces externos están desactivados.</p>
    <div className="preview-stage" ref={stage}>
      <div className="preview-screen" style={{ width: dimensions.width * scale, height: dimensions.height * scale }}>
        <iframe ref={frame} title="Vista previa del portfolio" src="/preview" onLoad={sendDraft}
          style={{ width: dimensions.width, height: dimensions.height, transform: `scale(${scale})` }} />
      </div>
    </div>
  </div>;
}
