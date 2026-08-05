export interface HistoryItem {
  id?: string;
  type: string;
  band?: number | null;
  notes?: string;
  score100?: number | null;
  date: string;
}

export interface CefrBand {
  max: number;
  label: string;
  color: string;
  bg: string;
  desc: string;
}

export type PageId =
  | 'dashboard'
  | 'voice'
  | 'amcat'
  | 'cefr'
  | 'writing'
  | 'speaking'
  | 'reading'
  | 'listening'
  | 'vocabulary'
  | 'grammar'
  | 'posLab'
  | 'tenseLab'
  | 'idiomLab'
  | 'pronunciation'
  | 'workplace'
  | 'paraphrase'
  | 'dictionary'
  | 'callsim'
  | 'mock'
  | 'tips'
  | 'settings'
  | 'knowledgeBase';

export interface KBDocument {
  id: string;
  userId?: string;
  title: string;
  category: string;
  content: string;
  fileType: string;
  createdAt: string;
  size: number;
}

export interface VocabWord {
  word: string;
  pos: string;
  definition: string;
  example: string;
  ielts_tip: string;
}

export interface MCQQuestion {
  q: string;
  options: string[];
  answer: string;
  level?: string;
  explain?: string;
  selected?: string | null;
}

export interface GramTopic {
  id: string;
  name: string;
  icon: string;
  desc: string;
  formula?: string;
  group?: string;
}
