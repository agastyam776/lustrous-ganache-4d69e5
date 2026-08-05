import React, { useState, useEffect } from 'react';
import { askAI, askAIJSON } from '../lib/ai';
import { VocabWord } from '../types';

interface VocabularyBuilderProps {
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const TOPICS = [
  'environment',
  'technology',
  'education',
  'health',
  'economy',
  'society',
  'crime',
  'media',
  'science',
  'globalisation',
];

const SC_WORDS = [
  'meticulous',
  'collaborate',
  'fluctuate',
  'feasible',
  'articulate',
  'resilient',
  'ambiguous',
  'prioritize',
  'comprehensive',
  'leverage',
  'streamline',
  'tentative',
  'substantial',
  'coherent',
  'versatile',
  'proactive',
  'discrepancy',
  'pragmatic',
  'inevitable',
  'justify',
];

export const VocabularyBuilder: React.FC<VocabularyBuilderProps> = ({ apiKey, onRecordResult }) => {
  const [activeTab, setActiveTab] = useState<'flashcards' | 'collocations' | 'confusable' | 'spaced'>('flashcards');

  const [topic, setTopic] = useState('environment');
  const [cards, setCards] = useState<VocabWord[]>([]);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [loadingCards, setLoadingCards] = useState(false);

  // Deep dive state
  const [lookupWord, setLookupWord] = useState('');
  const [deepResult, setDeepResult] = useState<string | null>(null);
  const [deepLoading, setDeepLoading] = useState(false);

  // Sentence creation state
  const [scWord, setScWord] = useState('meticulous');
  const [scText, setScText] = useState('');
  const [scResult, setScResult] = useState<{ score: number; usedCorrectly: boolean; feedback: string; improved?: string } | null>(null);
  const [scLoading, setScLoading] = useState(false);

  // Collocations & Confusable Words State
  const [collocSelection, setCollocSelection] = useState<Record<number, string>>({});
  const [collocSubmitted, setCollocSubmitted] = useState(false);

  const [confusableSelection, setConfusableSelection] = useState<Record<number, string>>({});
  const [confusableSubmitted, setConfusableSubmitted] = useState(false);

  // Spaced Repetition State
  const [reviewQueue, setReviewQueue] = useState<Array<{ word: string; pos: string; def: string; nextReview: string; interval: number }>>(() => {
    try {
      return JSON.parse(localStorage.getItem('speakify-spaced-vocab') || '[]');
    } catch {
      return [];
    }
  });

  const saveSpacedQueue = (queue: typeof reviewQueue) => {
    setReviewQueue(queue);
    try {
      localStorage.setItem('speakify-spaced-vocab', JSON.stringify(queue));
    } catch {}
  };

  const COLLOCATION_QUIZ = [
    { q: 'He needs to ___ a decision about the new software subscription.', options: ['do', 'make', 'perform', 'take'], answer: 'make', hint: '"Make a decision" is the natural collocation.' },
    { q: 'Please ___ attention to the safety guidelines.', options: ['give', 'pay', 'put', 'bring'], answer: 'pay', hint: '"Pay attention" is standard.' },
    { q: 'We need to ___ expectations for the fourth quarter sales.', options: ['fulfill', 'meet', 'reach', 'catch'], answer: 'meet', hint: '"Meet expectations" is used in business.' },
    { q: 'The company decided to ___ action immediately after the audit.', options: ['take', 'do', 'make', 'create'], answer: 'take', hint: '"Take action" is correct.' },
  ];

  const CONFUSABLE_QUIZ = [
    { q: 'The new policy will significantly ___ our daily workflow.', options: ['affect', 'effect'], answer: 'affect', hint: 'Affect is a verb (to influence); effect is usually a noun (result).' },
    { q: 'Please review ___ submitting the final proposal.', options: ['before', 'prior'], answer: 'before', hint: 'Use "before" before a gerund without "to".' },
    { q: 'They left ___ laptops in the conference room.', options: ['there', 'their', "they're"], answer: 'their', hint: 'Their shows possessive.' },
    { q: 'He gave me good ___ on preparing for the BPO interview.', options: ['advice', 'advise'], answer: 'advice', hint: 'Advice is a noun; advise is a verb.' },
  ];

  // Word of the Day calculation
  const todayStr = new Date().toISOString().split('T')[0];
  const wotdIndex = Math.abs(todayStr.split('-').reduce((a, b) => a + parseInt(b, 10), 0)) % SC_WORDS.length;
  const wordOfTheDay = SC_WORDS[wotdIndex];

  const addWotdToQueue = () => {
    const exists = reviewQueue.some((item) => item.word === wordOfTheDay);
    if (!exists) {
      const updated = [
        ...reviewQueue,
        {
          word: wordOfTheDay,
          pos: 'adjective / verb',
          def: 'Key BPO workplace vocabulary word',
          nextReview: todayStr,
          interval: 1,
        },
      ];
      saveSpacedQueue(updated);
      alert(`"${wordOfTheDay}" added to your Spaced Repetition queue!`);
    } else {
      alert(`"${wordOfTheDay}" is already in your review queue.`);
    }
  };

  const handleReviewWord = (index: number, remembered: boolean) => {
    const item = reviewQueue[index];
    if (!item) return;

    const intervals = [1, 3, 7, 14, 30];
    const currentIdx = intervals.indexOf(item.interval);
    const nextInterval = remembered
      ? intervals[Math.min(currentIdx + 1, intervals.length - 1)]
      : 1;

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + nextInterval);

    const updated = [...reviewQueue];
    updated[index] = {
      ...item,
      interval: nextInterval,
      nextReview: nextDate.toISOString().split('T')[0],
    };

    saveSpacedQueue(updated);
  };

  const loadTopicVocab = async () => {
    setLoadingCards(true);
    setFlippedCards({});
    try {
      const data = await askAIJSON<VocabWord[]>(
        [
          {
            role: 'user',
            content: `Generate 8 advanced IELTS vocabulary words for topic "${topic}". Return JSON array: [{"word":"...","pos":"noun/verb/adj","definition":"...","example":"...","ielts_tip":"..."}]`,
          },
        ],
        apiKey
      );
      setCards(Array.isArray(data) ? data : []);
    } catch (e: any) {
      alert(`Error loading vocab: ${e.message}`);
    } finally {
      setLoadingCards(false);
    }
  };

  useEffect(() => {
    loadTopicVocab();
  }, [topic]);

  const doDeepLookup = async () => {
    if (!lookupWord.trim()) return;
    setDeepLoading(true);
    try {
      const result = await askAI(
        [
          {
            role: 'user',
            content: `Provide a comprehensive IELTS word analysis for "${lookupWord}":\n1. Definition\n2. Part of speech & pronunciation\n3. 3 Synonyms & 2 Antonyms\n4. Collocations (5+)\n5. IELTS Writing & Speaking example sentences\n6. Common mistakes to avoid`,
          },
        ],
        apiKey
      );
      setDeepResult(result);
    } catch (e: any) {
      setDeepResult(`Error: ${e.message}`);
    } finally {
      setDeepLoading(false);
    }
  };

  const newScWord = () => {
    const random = SC_WORDS[Math.floor(Math.random() * SC_WORDS.length)];
    setScWord(random);
    setScText('');
    setScResult(null);
  };

  const evaluateSc = async () => {
    if (!scText.trim()) return;
    setScLoading(true);
    try {
      const data = await askAIJSON<{
        score: number;
        usedCorrectly: boolean;
        feedback: string;
        improved?: string;
      }>(
        [
          {
            role: 'user',
            content: `Evaluate the user's sentence using word "${scWord}". Sentence: "${scText}". Return JSON: {"score":85,"usedCorrectly":true,"feedback":"2-3 sentences","improved":"improved version"}`,
          },
        ],
        apiKey
      );

      setScResult(data);
      if (data.score != null) {
        onRecordResult('Vocabulary Practice', null, `Word "${scWord}" used correctly`, data.score);
      }
    } catch (e: any) {
      alert(`Error evaluating sentence: ${e.message}`);
    } finally {
      setScLoading(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">📚 Vocabulary, Collocations &amp; Word of the Day</div>
        <div className="page-subtitle">
          Master advanced IELTS vocabulary, business collocations, confusable words, and review with Spaced Repetition (SM-2).
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button
          className={`btn ${activeTab === 'flashcards' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('flashcards')}
        >
          🎴 Flashcards &amp; Analysis
        </button>
        <button
          className={`btn ${activeTab === 'collocations' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('collocations')}
        >
          🔗 Business Collocations
        </button>
        <button
          className={`btn ${activeTab === 'confusable' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('confusable')}
        >
          ❓ Confusable Words
        </button>
        <button
          className={`btn ${activeTab === 'spaced' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('spaced')}
        >
          🧠 Word of the Day &amp; Spaced Repetition
        </button>
      </div>

      {activeTab === 'flashcards' && (
        <>
          <div className="card">
            <div className="card-header">
              <div className="card-title">🎴 Flashcards</div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <select
                  className="sel-input"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </option>
                  ))}
                </select>
                <button className="btn btn-primary btn-sm" disabled={loadingCards} onClick={loadTopicVocab}>
                  Refresh
                </button>
              </div>
            </div>

            {loadingCards ? (
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>Loading topic vocabulary...</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.8rem' }}>
                {cards.map((w, idx) => (
                  <div
                    key={idx}
                    className={`flip-card ${flippedCards[idx] ? 'flipped' : ''}`}
                    onClick={() => setFlippedCards((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                  >
                    <div className="flip-inner">
                      <div className="flip-front">
                        <div className="fword">{w.word}</div>
                        <div className="fpos">{w.pos}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                          Click to reveal definition
                        </div>
                      </div>
                      <div className="flip-back">
                        <div className="fdef">{w.definition}</div>
                        <div className="fex">"{w.example}"</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--blue2)', marginTop: '0.4rem', fontFamily: "'JetBrains Mono', monospace" }}>
                          💡 {w.ielts_tip}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">🔍 Word Deep Dive</div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.8rem', flexWrap: 'wrap' }}>
              <input
                className="input-field"
                type="text"
                placeholder="Enter any vocabulary word..."
                style={{ flex: 1 }}
                value={lookupWord}
                onChange={(e) => setLookupWord(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && doDeepLookup()}
              />
              <button className="btn btn-primary" disabled={deepLoading} onClick={doDeepLookup}>
                Analyse Word
              </button>
            </div>

            {deepLoading && (
              <div className="loading-state">
                <div className="spin"></div>
                <p>Analyzing word...</p>
              </div>
            )}

            {deepResult && !deepLoading && (
              <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
                {deepResult}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <div className="card-title">✍️ Sentence Creation &amp; Evaluation</div>
              <button className="btn btn-outline btn-sm" onClick={newScWord}>
                🎲 New Word
              </button>
            </div>
            <div className="cue-card" style={{ margin: '0.8rem 0' }}>
              <div className="cue-label">🎯 Your Target Word</div>
              <div className="cue-topic">{scWord}</div>
            </div>

            <textarea
              className="textarea textarea-lg"
              rows={5}
              placeholder={`Write one or two sentences naturally incorporating '${scWord}'...`}
              value={scText}
              onChange={(e) => setScText(e.target.value)}
            />

            <div style={{ marginTop: '0.8rem' }}>
              <button className="btn btn-primary" disabled={scLoading} onClick={evaluateSc}>
                🤖 Evaluate Sentence
              </button>
            </div>

            {scLoading && (
              <div className="loading-state">
                <div className="spin"></div>
                <p>Evaluating your usage...</p>
              </div>
            )}

            {scResult && !scLoading && (
              <div style={{ marginTop: '1rem' }}>
                <div className="band-meter">
                  <div className="band-big" style={{ color: scResult.score >= 75 ? 'var(--green)' : 'var(--yellow)' }}>
                    {scResult.score}
                  </div>
                  <div className="band-info">
                    <div className="band-bar-label">
                      Score / 100 · {scResult.usedCorrectly ? 'Used Correctly' : 'Needs Work'}
                    </div>
                  </div>
                </div>
                <div className="ai-box" style={{ marginTop: '0.6rem' }}>
                  {scResult.feedback}
                  {scResult.improved && (
                    <>
                      <br />
                      <br />
                      <strong style={{ color: 'var(--blue2)' }}>✨ Improved version:</strong> {scResult.improved}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'collocations' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">🔗 Business Collocations Quiz</div>
          </div>
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
            Choose the correct verb/noun combination used in professional workplace contexts.
          </p>

          {COLLOCATION_QUIZ.map((q, idx) => (
            <div key={idx} style={{ marginBottom: '1.25rem', backgroundColor: 'var(--ink-2)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--panel-hover)' }}>
              <div style={{ fontWeight: 600, color: 'var(--paper)', marginBottom: '0.5rem' }}>
                {idx + 1}. {q.q}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {q.options.map((opt) => {
                  const isSel = collocSelection[idx] === opt;
                  return (
                    <button
                      key={opt}
                      className={`btn ${isSel ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                      onClick={() => setCollocSelection({ ...collocSelection, [idx]: opt })}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {collocSubmitted && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: collocSelection[idx] === q.answer ? 'var(--success)' : 'var(--danger)' }}>
                  {collocSelection[idx] === q.answer ? '✅ Correct!' : `❌ Correct answer: "${q.answer}"`} — {q.hint}
                </div>
              )}
            </div>
          ))}

          <button
            className="btn btn-primary"
            onClick={() => {
              setCollocSubmitted(true);
              let correct = 0;
              COLLOCATION_QUIZ.forEach((q, i) => {
                if (collocSelection[i] === q.answer) correct++;
              });
              const pct = Math.round((correct / COLLOCATION_QUIZ.length) * 100);
              onRecordResult('Collocations Drill', null, `Collocations score: ${pct}%`, pct);
            }}
          >
            Submit Collocations Quiz
          </button>
        </div>
      )}

      {activeTab === 'confusable' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">❓ Confusable Words Quiz</div>
          </div>
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
            Identify the precise word choice between commonly confused English word pairs.
          </p>

          {CONFUSABLE_QUIZ.map((q, idx) => (
            <div key={idx} style={{ marginBottom: '1.25rem', backgroundColor: 'var(--ink-2)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--panel-hover)' }}>
              <div style={{ fontWeight: 600, color: 'var(--paper)', marginBottom: '0.5rem' }}>
                {idx + 1}. {q.q}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {q.options.map((opt) => {
                  const isSel = confusableSelection[idx] === opt;
                  return (
                    <button
                      key={opt}
                      className={`btn ${isSel ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                      onClick={() => setConfusableSelection({ ...confusableSelection, [idx]: opt })}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {confusableSubmitted && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: confusableSelection[idx] === q.answer ? 'var(--success)' : 'var(--danger)' }}>
                  {confusableSelection[idx] === q.answer ? '✅ Correct!' : `❌ Correct answer: "${q.answer}"`} — {q.hint}
                </div>
              )}
            </div>
          ))}

          <button
            className="btn btn-primary"
            onClick={() => {
              setConfusableSubmitted(true);
              let correct = 0;
              CONFUSABLE_QUIZ.forEach((q, i) => {
                if (confusableSelection[i] === q.answer) correct++;
              });
              const pct = Math.round((correct / CONFUSABLE_QUIZ.length) * 100);
              onRecordResult('Confusable Words Drill', null, `Confusable words score: ${pct}%`, pct);
            }}
          >
            Submit Confusable Words Quiz
          </button>
        </div>
      )}

      {activeTab === 'spaced' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">🧠 Word of the Day &amp; Spaced Repetition Queue</div>
          </div>

          <div style={{ backgroundColor: 'var(--ink-2)', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid var(--signal)', marginBottom: '1.25rem' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--signal)', fontWeight: 700, textTransform: 'uppercase' }}>
              📅 Today's Word of the Day ({todayStr})
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--paper)', margin: '0.25rem 0' }}>
              {wordOfTheDay.toUpperCase()}
            </div>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
              An essential Band 8+ word for professional BPO communication and IELTS interviews.
            </p>
            <button className="btn btn-primary btn-sm" onClick={addWotdToQueue}>
              ➕ Add to Spaced Repetition Queue
            </button>
          </div>

          <div className="card-title" style={{ marginBottom: '0.75rem' }}>
            📥 Due for Review Queue ({reviewQueue.length} items)
          </div>

          {reviewQueue.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: '0.85rem', fontStyle: 'italic' }}>
              Your review queue is currently empty. Click "Add to Spaced Repetition Queue" above to start building your review deck!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {reviewQueue.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: 'var(--ink-2)',
                    padding: '1rem',
                    borderRadius: '0.5rem',
                    border: '1px solid var(--panel-hover)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--paper)', fontSize: '1rem' }}>
                      {item.word} <span style={{ fontSize: '0.75rem', color: 'var(--signal)' }}>({item.pos})</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{item.def}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--subtle)', marginTop: '0.2rem' }}>
                      Interval: {item.interval} days · Next Review: {item.nextReview}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-outline btn-sm" onClick={() => handleReviewWord(idx, false)}>
                      ❌ Forgot (Reset)
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => handleReviewWord(idx, true)}>
                      ✅ Remembered (+Interval)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
