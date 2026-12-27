import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Eraser } from 'lucide-react';

interface SignaturePadProps {
  label: string;
  required?: boolean;
  onChange: (dataUrl: string | null) => void;
}

export function SignaturePad({ label, required = false, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const hasStrokeRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#F8FAFB';
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#10303B';
  }, []);

  useEffect(() => {
    setupCanvas();
  }, [setupCanvas]);

  const getPoint = (event: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawingRef.current = true;
    hasStrokeRef.current = true;
    setHasStroke(true);
    canvas.setPointerCapture(event.pointerId);

    const [x, y] = getPoint(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const [x, y] = getPoint(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current) return;
    onChange(canvas.toDataURL('image/png'));
  };

  const handleClear = () => {
    hasStrokeRef.current = false;
    setHasStroke(false);
    setupCanvas();
    onChange(null);
  };

  return (
    <div className="field-label">
      <div className="flex items-center justify-between gap-2">
        <span>
          {label}
          {required ? ' *' : ''}
        </span>
        <button
          type="button"
          onClick={handleClear}
          className="btn ghost sm"
          style={{ padding: '4px 10px', fontSize: '12px' }}
        >
          <Eraser className="w-3.5 h-3.5" />
          Limpiar
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="sig-canvas"
        aria-label={label}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
      <span className="text-xs font-normal" style={{ color: 'var(--muted)' }}>
        {hasStroke
          ? 'Firma capturada correctamente.'
          : 'Dibuja la firma con el dedo o puntero dentro del recuadro.'}
      </span>
    </div>
  );
}
