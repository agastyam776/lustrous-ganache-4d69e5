import React, { useState } from 'react';
import { askAI, askAIJSON } from '../lib/ai';
import { GramTopic } from '../types';
import { saveGrammarProgress } from '../lib/storage';

interface GrammarLabProps {
  setKey: 'pos' | 'tense' | 'idiom';
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

const POS_TOPICS: GramTopic[] = [
  { id: 'noun', name: 'Noun', icon: '🏷️', desc: 'a naming word for a person, place, thing, or idea' },
  { id: 'pronoun', name: 'Pronoun', icon: '👤', desc: 'a word that replaces a noun, e.g. he, she, it, they' },
  { id: 'verb', name: 'Verb', icon: '🏃', desc: 'a word that shows an action or state of being' },
  { id: 'adjective', name: 'Adjective', icon: '🎨', desc: 'a word that describes a noun or pronoun' },
  { id: 'adverb', name: 'Adverb', icon: '⚡', desc: 'a word that modifies a verb, adjective, or adverb' },
  { id: 'preposition', name: 'Preposition', icon: '📍', desc: 'a word showing relationships of time, place, direction' },
  { id: 'conjunction', name: 'Conjunction', icon: '🔗', desc: 'a word that connects clauses or words' },
  { id: 'interjection', name: 'Interjection', icon: '❗', desc: 'a word expressing sudden emotion' },
  { id: 'article', name: 'Article', icon: '🔖', desc: 'a, an, or the' },
];

const TENSE_TOPICS: GramTopic[] = [
  { id: 'pres_simple', name: 'Present Simple', icon: '⏰', formula: 'Subject + V1 (+s/es)', desc: 'habits, routines, permanent facts' },
  { id: 'pres_cont', name: 'Present Continuous', icon: '⏰', formula: 'Subject + am/is/are + V-ing', desc: 'actions in progress right now' },
  { id: 'pres_perfect', name: 'Present Perfect', icon: '⏰', formula: 'Subject + have/has + V3', desc: 'past actions with present result' },
  { id: 'pres_perfect_cont', name: 'Present Perfect Continuous', icon: '⏰', formula: 'Subject + have/has been + V-ing', desc: 'duration of action starting in past' },
  { id: 'past_simple', name: 'Past Simple', icon: '⏰', formula: 'Subject + V2', desc: 'completed past actions at specific time' },
  { id: 'past_cont', name: 'Past Continuous', icon: '⏰', formula: 'Subject + was/were + V-ing', desc: 'action in progress in past' },
  { id: 'past_perfect', name: 'Past Perfect', icon: '⏰', formula: 'Subject + had + V3', desc: 'action completed before another past action' },
  { id: 'past_perfect_cont', name: 'Past Perfect Continuous', icon: '⏰', formula: 'Subject + had been + V-ing', desc: 'action ongoing up to past point' },
  { id: 'fut_simple', name: 'Future Simple', icon: '⏰', formula: 'Subject + will + V1', desc: 'spontaneous decisions and predictions' },
  { id: 'fut_cont', name: 'Future Continuous', icon: '⏰', formula: 'Subject + will be + V-ing', desc: 'action in progress in future' },
  { id: 'fut_perfect', name: 'Future Perfect', icon: '⏰', formula: 'Subject + will have + V3', desc: 'action completed before future time' },
  { id: 'fut_perfect_cont', name: 'Future Perfect Continuous', icon: '⏰', formula: 'Subject + will have been + V-ing', desc: 'duration up to future point' },
];

const IDIOM_TOPICS: GramTopic[] = [
  { id: 'bear_with', name: 'Bear With Me', icon: '⏳', desc: 'politely ask a caller to wait while you pull up records', formula: 'Phrasal Verb: Bear with' },
  { id: 'get_back', name: 'Get Back To You', icon: '📞', desc: 'promise a follow-up response or callback', formula: 'Phrasal Verb: Get back to' },
  { id: 'look_into', name: 'Look Into It', icon: '🔍', desc: 'investigate an issue or billing error for a customer', formula: 'Phrasal Verb: Look into' },
  { id: 'escalate', name: 'Escalate Issue', icon: '📈', desc: 'transfer a complex ticket to senior management/tier 2', formula: 'Workplace Idiom: Escalate' },
  { id: 'touch_base', name: 'Touch Base', icon: '🤝', desc: 'connect briefly to review progress or confirm updates', formula: 'Workplace Idiom: Touch base' },
  { id: 'same_page', name: 'On The Same Page', icon: '📄', desc: 'ensure mutual understanding between customer and agent', formula: 'Idiom: Same page' },
  { id: 'ball_court', name: 'Ball Is In Your Court', icon: '🎾', desc: 'it is now the other party\'s turn to respond', formula: 'Workplace Idiom' },
  { id: 'in_the_loop', name: 'Keep In The Loop', icon: '🔄', desc: 'keep someone informed with regular progress emails', formula: 'Phrasal/Idiomatic' },
  { id: 'bottom_line', name: 'The Bottom Line', icon: '📊', desc: 'the essential fundamental point or financial outcome', formula: 'Workplace Idiom' },
  { id: 'wrap_up', name: 'Wrap Up', icon: '🎁', desc: 'conclude a call or meeting efficiently', formula: 'Phrasal Verb: Wrap up' },
];

const EX_TYPES = [
  { id: 'mcq', label: 'Multiple Choice', icon: '✅' },
  { id: 'fillblank', label: 'Fill in the Blank', icon: '✏️' },
  { id: 'sentencebuild', label: 'Sentence Build', icon: '🧩' },
  { id: 'errorspot', label: 'Error Spot', icon: '🕵️' },
  { id: 'matching', label: 'Matching', icon: '🔗' },
] as const;

export const GrammarLab: React.FC<GrammarLabProps> = ({ setKey, apiKey, onRecordResult }) => {
  const topics = setKey === 'pos' ? POS_TOPICS : setKey === 'tense' ? TENSE_TOPICS : IDIOM_TOPICS;

  const [selectedTopic, setSelectedTopic] = useState<GramTopic | null>(null);
  const [activeEx, setActiveEx] = useState<string | null>(null);

  const [lessonText, setLessonText] = useState<string | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);

  // Exercise states
  const [exLoading, setExLoading] = useState(false);
  const [exData, setExData] = useState<any>(null);
  const [userAnswers, setUserInput] = useState<any>({});
  const [scoreResult, setScoreResult] = useState<{ pct: number; summary: string } | null>(null);

  const openTopic = async (t: GramTopic) => {
    setSelectedTopic(t);
    setActiveEx(null);
    setScoreResult(null);
    setLessonLoading(true);

    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `Explain English grammar topic "${t.name}" (${t.desc}) concisely for an IELTS learner. Give a 1-sentence definition, formula/rules, 3 workplace example sentences, and 1 common mistake.`,
          },
        ],
        apiKey
      );
      setLessonText(res);
    } catch {
      setLessonText(`${t.name}: ${t.desc}.`);
    } finally {
      setLessonLoading(false);
    }
  };

  const startExercise = async (exId: string) => {
    if (!selectedTopic) return;
    setActiveEx(exId);
    setScoreResult(null);
    setUserInput({});
    setExLoading(true);

    try {
      if (exId === 'mcq') {
        const data = await askAIJSON<{
          questions: Array<{ q: string; options: string[]; answer: string }>;
        }>(
          [
            {
              role: 'user',
              content: `Generate 5 MCQs for grammar topic "${selectedTopic.name}". Return JSON: {"questions":[{"q":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A"}]}`,
            },
          ],
          apiKey
        );
        setExData(data.questions || []);
      } else if (exId === 'fillblank') {
        const data = await askAIJSON<{
          items: Array<{ sentence: string; answer: string; hint?: string }>;
        }>(
          [
            {
              role: 'user',
              content: `Generate 5 fill-in-the-blank sentences for "${selectedTopic.name}" with blank as ___. Return JSON: {"items":[{"sentence":"She ___ (go) to work.","answer":"goes","hint":"present simple"}]}`,
            },
          ],
          apiKey
        );
        setExData(data.items || []);
      } else if (exId === 'sentencebuild') {
        const data = await askAIJSON<{ sentences: string[] }>(
          [
            {
              role: 'user',
              content: `Generate 4 natural sentences for "${selectedTopic.name}". Return JSON: {"sentences":["she works every day in office"]}`,
            },
          ],
          apiKey
        );
        setExData((data.sentences || []).map((s) => ({ target: s, picked: [] })));
      } else if (exId === 'errorspot') {
        const data = await askAIJSON<{
          items: Array<{ wrong: string; correct: string; explain: string }>;
        }>(
          [
            {
              role: 'user',
              content: `Generate 4 sentences with ONE grammar error in "${selectedTopic.name}". Return JSON: {"items":[{"wrong":"She don't like coffee","correct":"She doesn't like coffee","explain":"3rd person singular"}]}`,
            },
          ],
          apiKey
        );
        setExData(data.items || []);
      } else if (exId === 'matching') {
        const data = await askAIJSON<{ pairs: Array<{ left: string; right: string }> }>(
          [
            {
              role: 'user',
              content: `Generate 5 matching pairs for "${selectedTopic.name}". Return JSON: {"pairs":[{"left":"term/sentence","right":"label/definition"}]}`,
            },
          ],
          apiKey
        );
        setExData(data.pairs || []);
      }
    } catch (e: any) {
      alert(`Error loading exercise: ${e.message}`);
    } finally {
      setExLoading(false);
    }
  };

  const finishExercise = (pct: number, note: string) => {
    if (!selectedTopic) return;
    setScoreResult({ pct, summary: note });
    saveGrammarProgress(selectedTopic.id, pct);
    onRecordResult(`Grammar: ${selectedTopic.name}`, null, note, pct);
  };

  if (!selectedTopic) {
    return (
      <div className="page active">
        <div className="topic-grid">
          {topics.map((t) => (
            <div key={t.id} className="topic-card" onClick={() => openTopic(t)}>
              <div className="topic-card-icon">{t.icon}</div>
              <div className="topic-card-name">{t.name}</div>
              {t.formula && <div className="topic-card-formula">{t.formula}</div>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page active">
      <button className="btn btn-outline btn-sm" onClick={() => setSelectedTopic(null)}>
        ← Back to Topics
      </button>

      <div className="card card-glow" style={{ marginTop: '0.8rem' }}>
        <div className="card-header">
          <div className="card-title">
            {selectedTopic.icon} {selectedTopic.name}
          </div>
          {selectedTopic.formula && <span className="tag tag-blue">{selectedTopic.formula}</span>}
        </div>
        {lessonLoading ? (
          <div className="loading-state">
            <div className="spin"></div>
            <p>Generating lesson...</p>
          </div>
        ) : (
          <div className="ai-box" style={{ whitespace: 'pre-wrap' }}>
            {lessonText}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: '0.8rem' }}>
        <div className="card-header">
          <div className="card-title">🎯 Choose an Exercise</div>
        </div>
        <div className="ex-type-grid">
          {EX_TYPES.map((e) => (
            <button key={e.id} className="btn btn-outline btn-sm" onClick={() => startExercise(e.id)}>
              {e.icon} {e.label}
            </button>
          ))}
        </div>
      </div>

      {activeEx && (
        <div className="card" style={{ marginTop: '0.8rem' }}>
          {exLoading ? (
            <div className="loading-state">
              <div className="spin spin-lg"></div>
              <p>Preparing exercise...</p>
            </div>
          ) : (
            <div>
              {activeEx === 'mcq' && exData && (
                <div>
                  <div className="card-title" style={{ marginBottom: '1rem' }}>
                    Multiple Choice Questions
                  </div>
                  {exData.map((q: any, i: number) => (
                    <div key={i} style={{ marginBottom: '1rem' }}>
                      <p style={{ fontWeight: 600, marginBottom: '0.4rem' }}>
                        {i + 1}. {q.q}
                      </p>
                      {q.options.map((opt: string, oi: number) => {
                        const letter = ['A', 'B', 'C', 'D'][oi];
                        const isSelected = userAnswers[i] === letter;
                        return (
                          <div
                            key={oi}
                            className={`mcq-opt ${isSelected ? 'selected' : ''}`}
                            onClick={() => setUserInput({ ...userAnswers, [i]: letter })}
                          >
                            <span className="mcq-letter">{letter}</span>
                            {opt.slice(3)}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      let correct = 0;
                      exData.forEach((q: any, i: number) => {
                        if (userAnswers[i] === q.answer) correct++;
                      });
                      const pct = Math.round((correct / exData.length) * 100);
                      finishExercise(pct, `${correct}/${exData.length} correct`);
                    }}
                  >
                    Submit Answers
                  </button>
                </div>
              )}

              {activeEx === 'fillblank' && exData && (
                <div>
                  <div className="card-title" style={{ marginBottom: '1rem' }}>
                    Fill in the Blanks
                  </div>
                  {exData.map((it: any, i: number) => (
                    <div key={i} className="fb-item">
                      <div className="fb-sentence">
                        {i + 1}. {it.sentence}
                      </div>
                      <input
                        className="input-field"
                        placeholder="Type answer..."
                        value={userAnswers[i] || ''}
                        onChange={(e) => setUserInput({ ...userAnswers, [i]: e.target.value })}
                      />
                    </div>
                  ))}
                  <button
                    className="btn btn-primary"
                    style={{ marginTop: '0.8rem' }}
                    onClick={() => {
                      let correct = 0;
                      exData.forEach((it: any, i: number) => {
                        if ((userAnswers[i] || '').trim().toLowerCase() === (it.answer || '').trim().toLowerCase()) {
                          correct++;
                        }
                      });
                      const pct = Math.round((correct / exData.length) * 100);
                      finishExercise(pct, `${correct}/${exData.length} correct`);
                    }}
                  >
                    Submit Answers
                  </button>
                </div>
              )}

              {scoreResult && (
                <div className="band-meter" style={{ marginTop: '1rem' }}>
                  <div className="band-big" style={{ color: 'var(--green)' }}>
                    {scoreResult.pct}%
                  </div>
                  <div className="band-info">
                    <div className="band-bar-label">{scoreResult.summary}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
