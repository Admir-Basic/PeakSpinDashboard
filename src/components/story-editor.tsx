'use client';

import type { StoryScene } from '@peakspin/rules-schema';
import { ArrowDown, ArrowUp, Eye, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type Line = StoryScene[number];

/** Ikona vodiča kao u aplikaciji (dok vodiči nemaju crtež, PLAN A8.5). */
export const GUIDE_ICON: Record<string, string> = { kazaljka: '🧭', 'majstor-zad': '🏮', 'kapetanica-bura': '⚓', pletilja: '🕷️', kocko: '🎲', zmajko: '🪁' };

/**
 * Editor scene priče (PLAN A8.5): replike jedna ispod druge, tekst bs i en, opcionalno ko govori
 * (prazno = vodič kampanje). Najviše 8 replika, jedna do dvije rečenice svaka.
 */
export function StoryEditor({ title, scene, onChange, guide }: { title: string; scene: StoryScene | undefined; onChange: (s: StoryScene | undefined) => void; guide: { id: string; name: { bs: string; en: string } } }) {
  const [preview, setPreview] = useState<'bs' | 'en' | null>(null);
  const lines = scene ?? [];
  const set = (next: Line[]) => onChange(next.length ? (next as StoryScene) : undefined);
  const patch = (i: number, p: Partial<Line>) => set(lines.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= lines.length) return;
    const next = [...lines];
    [next[i], next[j]] = [next[j]!, next[i]!];
    set(next);
  };
  return (
    <div className="grid gap-2 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs text-muted-foreground">{lines.length ? `${lines.length} replika` : 'nema'}</span>
        <div className="ml-auto flex gap-1">
          {lines.length > 0 && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setPreview(preview === 'bs' ? null : 'bs')}>
                <Eye /> bs
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setPreview(preview === 'en' ? null : 'en')}>
                <Eye /> en
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" disabled={lines.length >= 8} onClick={() => set([...lines, { text: { bs: '', en: '' } }])}>
            <Plus /> Replika
          </Button>
        </div>
      </div>
      {lines.map((l, i) => (
        <div key={i} className="grid gap-1.5 rounded-md bg-muted/40 p-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>#{i + 1}</span>
            <Input
              className="h-7 max-w-44 text-xs"
              placeholder={`govori: ${guide.name.bs} (prazno)`}
              value={l.speaker?.bs ?? ''}
              onChange={(e) => patch(i, { speaker: e.target.value ? { bs: e.target.value, en: l.speaker?.en || e.target.value } : undefined })}
            />
            {l.speaker && <Input className="h-7 max-w-44 text-xs" placeholder="speaker (en)" value={l.speaker.en} onChange={(e) => patch(i, { speaker: { bs: l.speaker!.bs, en: e.target.value } })} />}
            <div className="ml-auto flex">
              <Button size="icon-sm" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>
                <ArrowUp />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => move(i, 1)} disabled={i === lines.length - 1}>
                <ArrowDown />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => set(lines.filter((_, k) => k !== i))}>
                <Trash2 />
              </Button>
            </div>
          </div>
          <Textarea rows={2} placeholder="bs" value={l.text.bs} onChange={(e) => patch(i, { text: { ...l.text, bs: e.target.value } })} />
          <Textarea rows={2} placeholder="en" value={l.text.en} onChange={(e) => patch(i, { text: { ...l.text, en: e.target.value } })} />
        </div>
      ))}
      {preview && lines.length > 0 && <ScenePreview scene={lines} lang={preview} guide={guide} />}
    </div>
  );
}

/** Pregled kao u aplikaciji: kartica sa vodičem i replikama redom. */
function ScenePreview({ scene, lang, guide }: { scene: Line[]; lang: 'bs' | 'en'; guide: { id: string; name: { bs: string; en: string } } }) {
  return (
    <div className="grid gap-3 rounded-xl bg-[#0b1512] p-4 text-white">
      {scene.map((l, i) => (
        <div key={i} className="flex gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-emerald-500 bg-[#13201c] text-xl">{l.speaker ? '💬' : (GUIDE_ICON[guide.id] ?? '🙂')}</div>
          <div>
            <div className="text-sm font-bold text-emerald-400">{l.speaker?.[lang] || guide.name[lang]}</div>
            <div className="text-[15px] leading-snug">{l.text[lang] || <span className="opacity-40">(prazno)</span>}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
