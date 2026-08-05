import { HistoryItem, CefrBand } from '../types';

export const CEFR_BANDS: CefrBand[] = [
  { max: 16, label: 'A1', color: '#ff4d6a', bg: 'rgba(255, 77, 106, 0.1)', desc: 'Beginner' },
  { max: 33, label: 'A2', color: '#ffb347', bg: 'rgba(255, 179, 71, 0.1)', desc: 'Elementary' },
  { max: 50, label: 'B1', color: '#ffb347', bg: 'rgba(255, 179, 71, 0.15)', desc: 'Intermediate' },
  { max: 67, label: 'B2', color: '#00e5a0', bg: 'rgba(0, 229, 160, 0.1)', desc: 'Upper-Intermediate' },
  { max: 84, label: 'C1', color: '#6fa3ff', bg: 'rgba(61, 126, 255, 0.1)', desc: 'Advanced' },
  { max: 100, label: 'C2', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.1)', desc: 'Proficient' },
];

export function cefrFromScore(score: number): CefrBand {
  const norm = Math.max(0, Math.min(100, Math.round(score)));
  for (const b of CEFR_BANDS) {
    if (norm <= b.max) return b;
  }
  return CEFR_BANDS[CEFR_BANDS.length - 1];
}

export function getHistory(): HistoryItem[] {
  try {
    return JSON.parse(localStorage.getItem('speakify-history') || '[]');
  } catch {
    return [];
  }
}

export function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem('speakify-history', JSON.stringify(items));
  } catch {}
}

export function saveHistoryItem(type: string, band?: number | null, notes?: string, score100?: number | null): HistoryItem[] {
  const h = getHistory();
  const norm = score100 != null ? Math.round(score100) : band != null ? Math.round((band / 9) * 100) : null;
  const newItem: HistoryItem = {
    id: 'hist_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    type,
    band: band != null ? parseFloat(band.toFixed(1)) : null,
    notes,
    score100: norm,
    date: new Date().toLocaleDateString(),
  };
  h.unshift(newItem);
  const updated = h.slice(0, 50);
  saveHistory(updated);
  return updated;
}

export function computeProfileScore(): number | null {
  const h = getHistory().filter((e) => e.score100 != null);
  if (!h.length) return null;
  const recent = h.slice(0, 20);
  const totalWeight = recent.reduce((sum, _, i) => sum + Math.max(1 - i * 0.02, 0.5), 0);
  const weightedSum = recent.reduce((sum, e, i) => {
    const w = Math.max(1 - i * 0.02, 0.5);
    return sum + (e.score100 ?? 0) * w;
  }, 0);
  return Math.round(weightedSum / totalWeight);
}

export function getGrammarProgress(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem('speakify-gl-progress') || '{}');
  } catch {
    return {};
  }
}

export function saveGrammarProgress(topicId: string, score: number) {
  const p = getGrammarProgress();
  if (p[topicId] == null || score > p[topicId]) {
    p[topicId] = score;
    try {
      localStorage.setItem('speakify-gl-progress', JSON.stringify(p));
    } catch {}
  }
}
