import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';

export interface SketchPortraitHandle {
  /** Test whether viewport coordinates hit an opaque pixel of the portrait cutout */
  isOpaqueAt: (clientX: number, clientY: number) => {
    hit: boolean;
    localX: number;
    localY: number;
  };
  /** Update the GPU-composited radial spotlight lens (radius 0 hides cleanly) */
  setSpotlight: (localX: number, localY: number, radiusPx: number) => void;
}

interface SketchPortraitProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Generates an authentic hand-drawn graphite & charcoal art sketch on warm
 * cotton sketchbook paper using:
 *   1. Luminance lift so hair, skin planes & clothing folds separate cleanly
 *   2. 3x3 Sobel contour ink pass for crisp hand-inked pencil outlines
 *   3. Dual-radius Color Dodge tonal shading for soft graphite volume
 *   4. Tone-mapped directional 45°/-45° artist cross-hatching + paper tooth
 * Reveals under the drafting pencil cursor via a feathered radial brush mask.
 */
export const SketchPortrait = React.forwardRef<SketchPortraitHandle, SketchPortraitProps>(
  ({ src, alt, className = '' }, ref) => {
    const baseImgRef = useRef<HTMLImageElement | null>(null);
    const sketchImgRef = useRef<HTMLImageElement | null>(null);
    const alphaMapRef = useRef<{
      data: Uint8Array;
      width: number;
      height: number;
    } | null>(null);
    const spotHiddenRef = useRef(true);
    const rectRef = useRef<DOMRect | null>(null);
    const [sketchUrl, setSketchUrl] = useState<string | null>(null);

    useEffect(() => {
      const invalidateRect = () => {
        rectRef.current = null;
      };
      window.addEventListener('scroll', invalidateRect, { passive: true });
      window.addEventListener('resize', invalidateRect, { passive: true });
      return () => {
        window.removeEventListener('scroll', invalidateRect);
        window.removeEventListener('resize', invalidateRect);
      };
    }, []);

    useEffect(() => {
      if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        return;
      }

      let cancelled = false;
      let idleId: number | null = null;
      let timerId: number | null = null;

      const buildSketch = () => {
        if (cancelled) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (cancelled) return;
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) return;

          // 1. Source pixels & alpha hit-map
          const srcCanvas = document.createElement('canvas');
          srcCanvas.width = w;
          srcCanvas.height = h;
          const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
          if (!srcCtx) return;
          srcCtx.drawImage(img, 0, 0, w, h);
          const srcData = srcCtx.getImageData(0, 0, w, h).data;

          const gammaLut = new Float32Array(256);
          for (let v = 0; v < 256; v++) {
            gammaLut[v] = Math.min(255, Math.max(0, Math.pow(v / 255, 0.78) * 255));
          }

          const alpha = new Uint8Array(w * h);
          const lum = new Float32Array(w * h);
          for (let i = 0; i < w * h; i++) {
            const idx = i * 4;
            const a = srcData[idx + 3];
            alpha[i] = a;
            // Composite transparent area to bright paper so blur never bleeds dark fringes
            const rawLum =
              a > 8
                ? 0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2]
                : 248;
            // Gamma lift opens deep kurta/hair shadows so internal pencil folds stay crisp
            lum[i] = gammaLut[Math.min(255, Math.max(0, Math.round(rawLum)))];
          }
          alphaMapRef.current = { data: alpha, width: w, height: h };

          // 2. Inverted grayscale buffer for dual-radius Color Dodge tonal shading
          const invCanvas = document.createElement('canvas');
          invCanvas.width = w;
          invCanvas.height = h;
          const invCtx = invCanvas.getContext('2d', { willReadFrequently: true });
          if (!invCtx) return;
          const invImg = invCtx.createImageData(w, h);
          for (let i = 0; i < w * h; i++) {
            const idx = i * 4;
            const inv = 255 - lum[i];
            invImg.data[idx] = invImg.data[idx + 1] = invImg.data[idx + 2] = inv;
            invImg.data[idx + 3] = 255;
          }
          invCtx.putImageData(invImg, 0, 0);

          const blurFineCanvas = document.createElement('canvas');
          blurFineCanvas.width = w;
          blurFineCanvas.height = h;
          const blurFineCtx = blurFineCanvas.getContext('2d', { willReadFrequently: true });
          if (!blurFineCtx) return;
          blurFineCtx.filter = 'blur(2.6px)';
          blurFineCtx.drawImage(invCanvas, 0, 0);
          blurFineCtx.filter = 'none';
          const blurFine = blurFineCtx.getImageData(0, 0, w, h).data;

          const blurBroadCanvas = document.createElement('canvas');
          blurBroadCanvas.width = w;
          blurBroadCanvas.height = h;
          const blurBroadCtx = blurBroadCanvas.getContext('2d', { willReadFrequently: true });
          if (!blurBroadCtx) return;
          blurBroadCtx.filter = 'blur(8.5px)';
          blurBroadCtx.drawImage(invCanvas, 0, 0);
          blurBroadCtx.filter = 'none';
          const blurBroad = blurBroadCtx.getImageData(0, 0, w, h).data;

          // 3. Render true graphite-on-cream-paper art sketch with Sobel outlines + cross-hatching
          const outCanvas = document.createElement('canvas');
          outCanvas.width = w;
          outCanvas.height = h;
          const outCtx = outCanvas.getContext('2d');
          if (!outCtx) return;
          const outImg = outCtx.createImageData(w, h);
          const od = outImg.data;

          // Rich charcoal-graphite lead (#1a1c1b) on warm toothy cotton sketchbook paper (#f4efe2)
          const inkR = 26, inkG = 28, inkB = 27;
          const midR = 78, midG = 77, midB = 72;
          const paperR = 244, paperG = 239, paperB = 226;

          for (let y = 0; y < h; y++) {
            const ym = y > 0 ? y - 1 : 0;
            const yp = y < h - 1 ? y + 1 : h - 1;
            for (let x = 0; x < w; x++) {
              const i = y * w + x;
              const idx = i * 4;
              const a = alpha[i];
              if (a < 8) {
                od[idx + 3] = 0;
                continue;
              }

              const xm = x > 0 ? x - 1 : 0;
              const xp = x < w - 1 ? x + 1 : w - 1;

              // 3x3 Sobel contour line detector for authentic inked sketch outlines
              const tl = lum[ym * w + xm];
              const tc = lum[ym * w + x];
              const tr = lum[ym * w + xp];
              const ml = lum[y * w + xm];
              const mr = lum[y * w + xp];
              const bl = lum[yp * w + xm];
              const bc = lum[yp * w + x];
              const br = lum[yp * w + xp];

              const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
              const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
              const edgeMag = Math.min(1, Math.hypot(gx, gy) / 340);
              // Sharpen crisp pencil edges while keeping skin softly clean
              const contour = edgeMag > 0.11 ? Math.pow((edgeMag - 0.11) / 0.89, 0.72) : 0;

              // Dual-radius Color Dodge tonal shading
              const base = lum[i];
              const bf = blurFine[idx];
              const bb = blurBroad[idx];
              const dodgeFine = bf >= 254 ? 255 : Math.min(255, (base * 255) / (255 - bf));
              const dodgeBroad = bb >= 254 ? 255 : Math.min(255, (base * 255) / (255 - bb));
              const dodged = (dodgeFine * 0.62 + dodgeBroad * 0.38) / 255;

              // Paper tone brightness (1 = pure paper, 0 = dark charcoal ink)
              let tone = Math.pow(dodged, 1.55);

              // Mix in soft original shading so shadows feel dimensional like charcoal
              const shadeFactor = base / 255;
              if (shadeFactor < 0.62) {
                tone *= 0.66 + 0.34 * (shadeFactor / 0.62);
              }

              // Apply Sobel contour strokes
              tone = Math.min(tone, 1 - contour * 0.92);

              // Authentic hand-drawn diagonal cross-hatching scaled by darkness
              const wobble = Math.sin(x * 0.08 + y * 0.05) * 1.1;
              const p1 = Math.abs(((x + y * 1.04 + wobble) % 5.5) - 2.75) < 0.72;
              const p2 = Math.abs(((x - y * 0.96 - wobble + 4096) % 6.2) - 3.1) < 0.68;
              const p3 = Math.abs(((y + wobble * 0.6) % 7.5) - 3.75) < 0.52;

              if (shadeFactor < 0.68 && p1) {
                const hatchStrength = (0.68 - shadeFactor) * 0.42;
                tone -= hatchStrength;
              }
              if (shadeFactor < 0.42 && p2) {
                const crossStrength = (0.42 - shadeFactor) * 0.55;
                tone -= crossStrength;
              }
              if (shadeFactor < 0.24 && p3) {
                tone -= (0.24 - shadeFactor) * 0.38;
              }

              // Subtle cotton sketchbook paper tooth grain
              const n1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
              const grain = ((n1 - Math.floor(n1)) - 0.5) * 0.075;
              const t = Math.max(0, Math.min(1, tone + grain));

              // Two-stop graphite shading ramp: dark charcoal -> warm mid-graphite -> cream paper
              let r: number;
              let g: number;
              let b: number;
              if (t < 0.45) {
                const k = t / 0.45;
                r = inkR + (midR - inkR) * k;
                g = inkG + (midG - inkG) * k;
                b = inkB + (midB - inkB) * k;
              } else {
                const k = (t - 0.45) / 0.55;
                r = midR + (paperR - midR) * k;
                g = midG + (paperG - midG) * k;
                b = midB + (paperB - midB) * k;
              }

              od[idx] = Math.round(r);
              od[idx + 1] = Math.round(g);
              od[idx + 2] = Math.round(b);
              od[idx + 3] = a;
            }
          }

          outCtx.putImageData(outImg, 0, 0);
          try {
            setSketchUrl(outCanvas.toDataURL('image/png'));
          } catch {
            // Ignore unexpected taint errors
          }
        };

        img.src = src;
      };

      const wnd = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof wnd.requestIdleCallback === 'function') {
        idleId = wnd.requestIdleCallback(buildSketch, { timeout: 600 });
      } else {
        timerId = window.setTimeout(buildSketch, 180);
      }

      return () => {
        cancelled = true;
        if (idleId !== null && typeof wnd.cancelIdleCallback === 'function') {
          wnd.cancelIdleCallback(idleId);
        }
        if (timerId !== null) window.clearTimeout(timerId);
      };
    }, [src]);

    useImperativeHandle(ref, () => ({
      isOpaqueAt: (clientX: number, clientY: number) => {
        const el = baseImgRef.current;
        const map = alphaMapRef.current;
        if (!el || !map) return { hit: false, localX: 0, localY: 0 };

        const rect = rectRef.current ?? el.getBoundingClientRect();
        rectRef.current = rect;
        if (rect.width === 0 || rect.height === 0) {
          return { hit: false, localX: 0, localY: 0 };
        }

        const localX = clientX - rect.left;
        const localY = clientY - rect.top;
        if (localX < 0 || localY < 0 || localX > rect.width || localY > rect.height) {
          return { hit: false, localX, localY };
        }

        const px = Math.min(
          map.width - 1,
          Math.max(0, Math.floor((localX / rect.width) * map.width))
        );
        const py = Math.min(
          map.height - 1,
          Math.max(0, Math.floor((localY / rect.height) * map.height))
        );
        return {
          hit: map.data[py * map.width + px] > 30,
          localX,
          localY,
        };
      },
      setSpotlight: (localX: number, localY: number, radiusPx: number) => {
        const el = sketchImgRef.current;
        if (!el) return;
        if (radiusPx <= 0.5) {
          if (spotHiddenRef.current) return;
          spotHiddenRef.current = true;
          el.style.visibility = 'hidden';
          el.style.willChange = 'auto';
          el.style.webkitMaskImage =
            'radial-gradient(circle 0px at 0px 0px, #000 0px, transparent 0px)';
          el.style.maskImage =
            'radial-gradient(circle 0px at 0px 0px, #000 0px, transparent 0px)';
          return;
        }
        spotHiddenRef.current = false;
        el.style.willChange = 'mask-image';
        const core = (radiusPx * 0.58).toFixed(1);
        const soft = (radiusPx * 0.82).toFixed(1);
        const outer = radiusPx.toFixed(1);
        const grad = `radial-gradient(circle ${outer}px at ${localX.toFixed(1)}px ${localY.toFixed(1)}px, #000 ${core}px, rgba(0,0,0,0.72) ${soft}px, transparent ${outer}px)`;
        el.style.webkitMaskImage = grad;
        el.style.maskImage = grad;
        el.style.visibility = 'visible';
      },
    }));

    return (
      <>
        {/* Base full-color portrait */}
        <img
          ref={baseImgRef}
          src={src}
          alt={alt}
          width={355}
          height={623}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          draggable={false}
          className={className}
        />

        {/* Hand-drawn graphite & cross-hatched charcoal sketch revealed under drafting pencil */}
        {sketchUrl && (
          <img
            ref={sketchImgRef}
            src={sketchUrl}
            alt=""
            width={355}
            height={623}
            aria-hidden="true"
            draggable={false}
            className={`${className} pointer-events-none`}
            style={{
              visibility: 'hidden',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskImage:
                'radial-gradient(circle 0px at 0px 0px, #000 0px, transparent 0px)',
              maskImage:
                'radial-gradient(circle 0px at 0px 0px, #000 0px, transparent 0px)',
            }}
          />
        )}
      </>
    );
  }
);

SketchPortrait.displayName = 'SketchPortrait';
