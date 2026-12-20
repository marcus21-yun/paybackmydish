import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export type CameraState = 'loading' | 'ready' | 'denied';

export type CameraHandle = {
  capture: () => Promise<Blob>;
  /** 움직임 감지용 32×24 그레이스케일 샘플 */
  sample: () => Uint8Array | null;
};

type Props = { onState: (s: CameraState) => void };

/** 후면 카메라 프리뷰 + 바코드 스캔형 가이드 프레임 */
const CameraFrame = forwardRef<CameraHandle, Props>(function CameraFrame({ onState }, ref) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sampleCanvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        onState('denied');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play().catch(() => undefined);
        onState('ready');
      } catch {
        if (!cancelled) onState('denied');
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    capture: () =>
      new Promise<Blob>((resolve, reject) => {
        const v = videoRef.current;
        if (!v || !v.videoWidth) return reject(new Error('카메라가 아직 준비되지 않았습니다'));
        const c = document.createElement('canvas');
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        c.getContext('2d')!.drawImage(v, 0, 0);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('촬영 실패'))), 'image/jpeg', 0.92);
      }),
    sample: () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return null;
      const c = (sampleCanvas.current ??= document.createElement('canvas'));
      c.width = 32;
      c.height = 24;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(v, 0, 0, 32, 24);
      const d = ctx.getImageData(0, 0, 32, 24).data;
      const g = new Uint8Array(32 * 24);
      for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
      return g;
    },
  }));

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <video ref={videoRef} playsInline muted autoPlay className="h-full w-full object-cover" />
      {/* 가이드 프레임: 용기 + 영수증 바코드 영역 */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 pb-5 pt-12">
        <div className="relative h-full w-full max-w-sm rounded-2xl border-2 border-dashed border-white/80">
          <div className="absolute inset-x-6 top-4 h-14 rounded-lg border border-orange-300/90">
            <span className="absolute -top-2.5 left-2 bg-black/60 px-1 text-[10px] text-orange-200">영수증 바코드</span>
          </div>
          <div className="absolute inset-x-6 bottom-6 top-24 rounded-lg border border-white/50">
            <span className="absolute -top-2.5 left-2 bg-black/60 px-1 text-[10px] text-white/80">용기</span>
          </div>
        </div>
      </div>
      <p className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-4 pb-4 pt-2 text-center text-[12px] font-medium leading-snug text-white">
        용기와 영수증을 네모 안에 두세요. 고객 이름·연락처는 가려 주세요.
      </p>
    </div>
  );
});

export default CameraFrame;
