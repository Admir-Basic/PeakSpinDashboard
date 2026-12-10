'use client';

import { geoEqualEarth, geoPath } from 'd3-geo';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from 'cn';
import { alpha2OfFeature } from '@/lib/countries';

/**
 * Mapa svijeta (PLAN A14.4): države obojene jednom bojom od svijetle (malo) do tamne (mnogo), siva = nema podataka.
 * Granice su Natural Earth 1:50m (`world-atlas`, javno vlasništvo), crtaju se ovdje (bez vanjskih servisa). Zum: Ctrl +
 * točkić miša ili dugmad, pomjeranje prevlačenjem; prelaz mišem pokaže brojke države, klik je izabere.
 */

const W = 960;
const H = 470;
const STEPS = 7;
const MIN_K = 1;
const MAX_K = 12;

type Shape = { code: string | null; name: string; d: string };
type View = { k: number; x: number; y: number };

/** Korak boje 0..6 (korijen, jer nekoliko država obično ima mnogo više od ostalih); null = nema vrijednosti. */
export function stepOf(value: number | undefined, max: number): number | null {
  if (!value || value <= 0 || max <= 0) return null;
  return Math.min(STEPS - 1, Math.floor(Math.sqrt(value / max) * STEPS));
}

let shapesCache: Promise<Shape[]> | null = null;
function loadShapes() {
  shapesCache ??= Promise.all([import('world-atlas/countries-50m.json'), import('topojson-client')]).then(([topo, { feature }]) => {
    const t = (topo.default ?? topo) as unknown as Parameters<typeof feature>[0] & { objects: { countries: Parameters<typeof feature>[1] } };
    const fc = feature(t, t.objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name?: string }>;
    // bez Antarktika (ISO 010): zauzima trećinu mape, a igrača tamo nema
    const features = fc.features.filter((f) => String(f.id) !== '010');
    const projection = geoEqualEarth().fitExtent(
      [
        [6, 6],
        [W - 6, H - 6],
      ],
      { type: 'FeatureCollection', features },
    );
    const path = geoPath(projection);
    return features.map((f) => ({ code: alpha2OfFeature(f.id as string | undefined, f.properties?.name), name: f.properties?.name ?? '', d: path(f) ?? '' })).filter((s) => s.d);
  });
  return shapesCache;
}

export function WorldMap({
  values,
  max,
  renderTip,
  selected,
  onSelect,
  label,
}: {
  /** alpha-2 → vrijednost izabrane mjere */
  values: Map<string, number>;
  max: number;
  renderTip: (code: string | null, name: string) => React.ReactNode;
  selected?: string | null;
  onSelect?: (code: string | null) => void;
  label: string;
}) {
  const [shapes, setShapes] = useState<Shape[] | null>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  // položaj tooltipa i veličina okvira se računaju u događaju (ne čitaju se ref-ovi pri crtanju)
  const [hover, setHover] = useState<{ code: string | null; name: string; x: number; y: number; w: number; h: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ px: number; py: number; vx: number; vy: number; moved: boolean } | null>(null);

  useEffect(() => {
    let live = true;
    void loadShapes().then((s) => live && setShapes(s));
    return () => {
      live = false;
    };
  }, []);

  /** Tačka ekrana → koordinate mape (viewBox), da zum ide oko kursora. */
  const toMap = (clientX: number, clientY: number) => {
    const r = svg.current!.getBoundingClientRect();
    return { mx: ((clientX - r.left) / r.width) * W, my: ((clientY - r.top) / r.height) * H };
  };
  const clamp = (v: View): View => {
    const k = Math.min(MAX_K, Math.max(MIN_K, v.k));
    // mapa ne smije pobjeći van okvira
    return { k, x: Math.min(0, Math.max(W - W * k, v.x)), y: Math.min(0, Math.max(H - H * k, v.y)) };
  };
  const zoomAt = (factor: number, mx = W / 2, my = H / 2) =>
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
      const f = k / v.k;
      return clamp({ k, x: mx - (mx - v.x) * f, y: my - (my - v.y) * f });
    });

  // točkić: ne smije skrolati stranicu, pa ručno sa passive: false
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    // samo Ctrl (Cmd) + točkić: običan točkić skrola stranicu
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const { mx, my } = toMap(e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.25 : 0.8, mx, my);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes]);

  const fill = useMemo(() => {
    const m = new Map<string, string>();
    for (const [code, v] of values) {
      const s = stepOf(v, max);
      if (s !== null) m.set(code, `var(--map-${s})`);
    }
    return m;
  }, [values, max]);

  // oblici se ne crtaju ponovo dok miš ide preko mape (mijenja se samo tooltip)
  const paths = useMemo(() => {
    if (!shapes) return null;
    const tipPos = (e: React.PointerEvent) => {
      const r = box.current!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    };
    return (
      <>
        {shapes.map((s, i) => {
          const c = s.code ? fill.get(s.code) : undefined;
          const sel = !!selected && s.code === selected;
          return (
            <path
              key={i}
              d={s.d}
              fill={c ?? 'var(--map-empty)'}
              stroke={sel ? 'var(--foreground)' : 'var(--map-border)'}
              strokeWidth={sel ? 1.6 : 0.5}
              vectorEffect="non-scaling-stroke"
              className="transition-[fill] duration-200 hover:brightness-110"
              onPointerMove={(e) => !drag.current?.moved && setHover({ code: s.code, name: s.name, ...tipPos(e) })}
              onPointerUp={() => {
                if (drag.current?.moved || !onSelect) return;
                onSelect(s.code && s.code !== selected ? s.code : null);
              }}
            />
          );
        })}
        {/* izabrana država preko susjeda, da se obrub vidi cijeli */}
        {selected && shapes.filter((s) => s.code === selected).map((s, i) => <path key={`sel${i}`} d={s.d} fill="none" stroke="var(--foreground)" strokeWidth={1.6} vectorEffect="non-scaling-stroke" pointerEvents="none" />)}
      </>
    );
  }, [shapes, fill, selected, onSelect]);

  return (
    <div ref={box} className="relative overflow-hidden rounded-lg border bg-card select-none">
      {!shapes && <div className="aspect-[960/470] w-full animate-pulse bg-muted/50" />}
      {shapes && (
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={label}
          className={cn('block h-auto w-full touch-none', view.k > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default')}
          onPointerDown={(e) => {
            drag.current = { px: e.clientX, py: e.clientY, vx: view.x, vy: view.y, moved: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const r = svg.current!.getBoundingClientRect();
            const dx = ((e.clientX - d.px) / r.width) * W;
            const dy = ((e.clientY - d.py) / r.height) * H;
            // tek pravo prevlačenje uzme pokazivač (inače klik ne bi stigao do države)
            if (!d.moved && Math.abs(e.clientX - d.px) + Math.abs(e.clientY - d.py) > 4) {
              d.moved = true;
              svg.current!.setPointerCapture(e.pointerId);
            }
            if (d.moved) {
              setHover(null);
              setView((v) => clamp({ ...v, x: d.vx + dx, y: d.vy + dy }));
            }
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerLeave={() => setHover(null)}
        >
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>{paths}</g>
        </svg>
      )}

      {hover && (
        <div
          className="pointer-events-none absolute z-10 w-60 rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
          style={{
            left: Math.max(4, Math.min(hover.x + 14, hover.w - 250)),
            top: hover.y + 14 + 200 > hover.h ? Math.max(4, hover.y - 210) : hover.y + 14,
          }}
        >
          {renderTip(hover.code, hover.name)}
        </div>
      )}

      <div className="absolute top-2 right-2 flex flex-col overflow-hidden rounded-md border bg-background/90 shadow-sm backdrop-blur">
        <button type="button" aria-label="Uvećaj" className="grid size-8 place-items-center hover:bg-muted" onClick={() => zoomAt(1.5)}>
          <Plus className="size-4" />
        </button>
        <button type="button" aria-label="Umanji" className="grid size-8 place-items-center border-t hover:bg-muted" onClick={() => zoomAt(1 / 1.5)}>
          <Minus className="size-4" />
        </button>
        <button type="button" aria-label="Cijela mapa" className="grid size-8 place-items-center border-t hover:bg-muted" onClick={() => setView({ k: 1, x: 0, y: 0 })}>
          <RotateCcw className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Legenda: 7 koraka od 0 do max (oznake na početku, sredini i kraju) i siva "nema podataka". */
export function MapLegend({ max, format, title }: { max: number; format: (n: number) => string; title: string }) {
  // gornja granica koraka i (korijenska skala): max * ((i+1)/7)^2
  const edge = (i: number) => max * ((i + 1) / STEPS) ** 2;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{title}</span>
      <div className="flex items-center gap-2">
        <span className="tabular-nums">{format(0)}</span>
        <div className="flex">
          {Array.from({ length: STEPS }, (_, i) => (
            <div key={i} title={`do ${format(edge(i))}`} className="h-3 w-7 first:rounded-l-sm last:rounded-r-sm" style={{ background: `var(--map-${i})` }} />
          ))}
        </div>
        <span className="tabular-nums">{format(max)}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="h-3 w-4 rounded-sm border" style={{ background: 'var(--map-empty)' }} />
        nema podataka
      </div>
    </div>
  );
}
