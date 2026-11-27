'use client';

import type { PeaksTileDraft } from '@peakspin/rules-schema';

/** Isti odnos karte kao u aplikaciji (app geometry: CARD_RATIO = širina / visina). */
export const CARD_RATIO = 0.67;

/** Pločica u editoru: nacrt (sa preprekama, A1.11) i, poslije compileLayout, ko je pokriva. */
export type TileLike = PeaksTileDraft & { coveredBy?: string[] };

export const Z_COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777'];

/** Mali prikaz rasporeda (lista nivoa). */
export function LayoutPreview({ layout, height }: { layout: { tiles: TileLike[] }; height: number }) {
  const tiles = [...layout.tiles].sort((a, b) => a.z - b.z);
  const maxX = Math.max(...tiles.map((t) => t.x)) + 1;
  const maxY = Math.max(...tiles.map((t) => t.y)) + 1;
  const ch = 1 / CARD_RATIO; // visina u jedinicama širine
  return (
    <svg viewBox={`-0.2 -0.2 ${maxX + 0.4} ${maxY * ch + 0.4}`} style={{ height, width: '100%' }} preserveAspectRatio="xMidYMid meet">
      {tiles.map((t) => (
        <rect
          key={t.id}
          x={t.x}
          y={t.y * ch}
          width={0.94}
          height={ch * 0.96}
          rx={0.08}
          fill={t.kind === 'key' ? '#facc15' : t.kind === 'wild' ? '#a855f7' : (t.coveredBy?.length ?? 0) === 0 ? '#ffffff' : Z_COLORS[t.z % Z_COLORS.length]}
          stroke="#00000055"
          strokeWidth={0.04}
        />
      ))}
    </svg>
  );
}
