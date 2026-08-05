import React, { useState, useEffect } from 'react';
import { PageId, HistoryItem } from './types';
import { getHistory, saveHistoryItem, cefrFromScore, computeProfileScore } from './lib/storage';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Dashboard } from './components/Dashboard';
import { VoiceAIChat } from './components/VoiceAIChat';
import { AmcatTest } from './components/AmcatTest';
import { CefrTest } from './components/CefrTest';
import { WritingModule } from './components/WritingModule';
import { SpeakingModule } from './components/SpeakingModule';
import { ReadingModule } from './components/ReadingModule';
import { ListeningModule } from './components/ListeningModule';
import { VocabularyBuilder } from './components/VocabularyBuilder';
import { GrammarCorrector } from './components/GrammarCorrector';
import { GrammarLab } from './components/GrammarLab';
import { ParaphraseTool } from './components/ParaphraseTool';
import { AIDictionary } from './components/AIDictionary';
import { CallSimulator } from './components/CallSimulator';
import { MockTest } from './components/MockTest';
import { TipsAndStrategies } from './components/TipsAndStrategies';
import { Settings } from './components/Settings';

import { PronunciationLab } from './components/PronunciationLab';
import { WorkplaceHub } from './components/WorkplaceHub';
import { KnowledgeBase } from './components/KnowledgeBase';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  voice: 'Voice AI Chat',
  amcat: 'AMCAT-Style Test',
  cefr: 'CEFR Level Test',
  writing: 'Writing Practice',
  speaking: 'Speaking Practice',
  reading: 'Reading Practice',
  listening: 'Listening Practice',
  vocabulary: 'Vocabulary & Collocations',
  grammar: 'Grammar Fix',
  posLab: 'Parts of Speech Lab',
  tenseLab: 'Tenses Lab',
  idiomLab: 'Idioms & Phrasal Verbs Lab',
  pronunciation: 'Pronunciation & Shadowing Lab',
  workplace: 'Job & Workplace Readiness Hub',
  knowledgeBase: 'AI Knowledge Base & Document Q&A',
  paraphrase: 'Paraphrase Tool',
  dictionary: 'AI Dictionary',
  callsim: 'Call Simulator',
  mock: 'Mock Test Center',
  tips: 'IELTS Tips & Strategies',
  settings: 'Settings',
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // App state
  const [apiKey, setApiKey] = useState<string>('');
  const [model, setModel] = useState<string>('llama-3.3-70b-versatile');
  const [targetBand, setTargetBand] = useState<string>('7.0');
  const [xp, setXp] = useState<number>(0);
  const [streak, setStreak] = useState<number>(1);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('speakify-app-state') || '{}');
      if (stored.apiKey) setApiKey(stored.apiKey);
      if (stored.model) setModel(stored.model);
      if (stored.targetBand) setTargetBand(stored.targetBand);
      if (stored.xp) setXp(stored.xp);
      if (stored.streak) setStreak(stored.streak);
    } catch {}
    setHistory(getHistory());
  }, []);

  const saveAppState = (updates: Partial<{ apiKey: string; model: string; targetBand: string; xp: number; streak: number }>) => {
    try {
      const current = JSON.parse(localStorage.getItem('speakify-app-state') || '{}');
      const updated = { ...current, ...updates };
      localStorage.setItem('speakify-app-state', JSON.stringify(updated));
    } catch {}
  };

  const handleRecordResult = (type: string, band: number | null, notes: string, score100?: number) => {
    const updatedHistory = saveHistoryItem(type, band, notes, score100);
    setHistory(updatedHistory);
    const addedXp = band ? Math.round(band * 10) : score100 ? Math.round(score100 / 2) : 15;
    const newXp = xp + addedXp;
    setXp(newXp);
    saveAppState({ xp: newXp });
  };

  const handleAddXp = (amount: number) => {
    const newXp = xp + amount;
    setXp(newXp);
    saveAppState({ xp: newXp });
  };

  const handleClearHistory = () => {
    localStorage.removeItem('speakify-history');
    setHistory([]);
  };

  const handleClearAllData = () => {
    localStorage.clear();
    setHistory([]);
    setXp(0);
    setStreak(1);
    alert('All application data cleared!');
    window.location.reload();
  };

  // Calculate stats
  const bestBands = history.filter((s) => s.band).map((s) => s.band!);
  const avgBand = bestBands.length
    ? (bestBands.reduce((a, b) => a + b, 0) / bestBands.length).toFixed(1)
    : '—';

  const profileScore = computeProfileScore();
  const cefrLevel = profileScore != null ? cefrFromScore(profileScore).label : '—';

  return (
    <div id="app-root">
      <Sidebar
        currentPage={currentPage}
        onNavigate={(p) => {
          setCurrentPage(p);
          setSidebarOpen(false);
        }}
        avgBand={avgBand}
        xp={xp}
        isOpen={sidebarOpen}
        modelName={model}
      />

      <div id="main">
        <TopBar
          title={PAGE_TITLES[currentPage] || 'SPEAKIFY'}
          streak={streak}
          xp={xp}
          avgBand={avgBand}
          cefrLevel={cefrLevel}
          onNavigate={setCurrentPage}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />

        {currentPage === 'dashboard' && (
          <Dashboard
            targetBand={targetBand}
            history={history}
            xp={xp}
            sessions={history.length}
            apiKey={apiKey}
            onNavigate={setCurrentPage}
            onClearHistory={handleClearHistory}
          />
        )}

        {currentPage === 'voice' && (
          <VoiceAIChat
            apiKey={apiKey}
            targetBand={targetBand}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'amcat' && (
          <AmcatTest
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'cefr' && (
          <CefrTest
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'writing' && (
          <WritingModule
            apiKey={apiKey}
            targetBand={targetBand}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'speaking' && (
          <SpeakingModule
            apiKey={apiKey}
            targetBand={targetBand}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'reading' && (
          <ReadingModule
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'listening' && (
          <ListeningModule
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'vocabulary' && (
          <VocabularyBuilder
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'grammar' && (
          <GrammarCorrector
            apiKey={apiKey}
            targetBand={targetBand}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'posLab' && (
          <GrammarLab
            setKey="pos"
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'tenseLab' && (
          <GrammarLab
            setKey="tense"
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'idiomLab' && (
          <GrammarLab
            setKey="idiom"
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'pronunciation' && (
          <PronunciationLab
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'workplace' && (
          <WorkplaceHub
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'knowledgeBase' && (
          <KnowledgeBase
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'paraphrase' && (
          <ParaphraseTool
            apiKey={apiKey}
            targetBand={targetBand}
          />
        )}

        {currentPage === 'dictionary' && (
          <AIDictionary
            apiKey={apiKey}
            onAddXp={handleAddXp}
          />
        )}

        {currentPage === 'callsim' && (
          <CallSimulator
            apiKey={apiKey}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'mock' && (
          <MockTest
            apiKey={apiKey}
            onNavigate={setCurrentPage}
            onRecordResult={handleRecordResult}
          />
        )}

        {currentPage === 'tips' && (
          <TipsAndStrategies
            apiKey={apiKey}
            targetBand={targetBand}
          />
        )}

        {currentPage === 'settings' && (
          <Settings
            apiKey={apiKey}
            onSaveApiKey={(key) => {
              setApiKey(key);
              saveAppState({ apiKey: key });
            }}
            model={model}
            onSaveModel={(m) => {
              setModel(m);
              saveAppState({ model: m });
            }}
            targetBand={targetBand}
            onSaveTargetBand={(b) => {
              setTargetBand(b);
              saveAppState({ targetBand: b });
            }}
            onClearAllData={handleClearAllData}
            history={history}
            xp={xp}
            streak={streak}
            avgBand={avgBand}
            cefrLevel={cefrLevel}
          />
        )}
      </div>
    </div>
  );
}
