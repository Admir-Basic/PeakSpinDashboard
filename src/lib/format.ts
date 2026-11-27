import type { Target } from './api';
import { MODE_NAME } from './rules';

export const fmt = (n: number) => Math.round(n).toLocaleString('bs-BA');
export const pct = (x: number) => `${(x * 100).toFixed(1)} %`;

export function targetText(t: Target): string {
  switch (t.type) {
    case 'global':
      return 'Svi modovi (globalno)';
    case 'modes':
      return t.modes.map((m) => MODE_NAME[m] ?? m).join(', ');
    case 'event':
      return `Event: ${t.eventId}`;
    case 'groupPreset':
      return `Preset za grupe: ${t.presetKey}`;
  }
}
