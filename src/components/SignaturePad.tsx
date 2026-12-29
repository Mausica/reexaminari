import { useRef, useState, type PointerEvent } from 'react';
import { Check, Eraser, PenLine, PenTool } from 'lucide-react';
import { generateCalligraphicSignatureDataUrl } from '../shared/signatureUtils.ts';

interface SignaturePadProps {
  signatoryName: string;
  onApplySignature: (dataUrl: string) => void;
}

export function SignaturePad({
  signatoryName,
  onApplySignature,
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    drawingRef.current = true;
    setHasStroke(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSaveCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) return;
    onApplySignature(canvas.toDataURL('image/png'));
  };

  const handleAutoGenerate = () => {
    const url = generateCalligraphicSignatureDataUrl(signatoryName);
    if (url) {
      onApplySignature(url);
    }
  };

  return (
    <div className="space-y-2.5 pt-1">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-medium text-slate-700 inline-flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>Desenează semnătura</span>
        </span>
        <button
          type="button"
          onClick={handleAutoGenerate}
          className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Generează caligrafic ({signatoryName || 'Decan'})</span>
        </button>
      </div>

      <canvas
        ref={canvasRef}
        width={440}
        height={132}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-28 bg-slate-50 border border-slate-200 rounded-lg touch-none cursor-crosshair"
      />

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleClear}
          disabled={!hasStroke}
          className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
        >
          <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Șterge</span>
        </button>
        <button
          type="button"
          onClick={handleSaveCanvas}
          disabled={!hasStroke}
          className="px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#152a45] disabled:opacity-50 rounded-lg inline-flex items-center gap-1 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Aplică desenul</span>
        </button>
      </div>
    </div>
  );
}
