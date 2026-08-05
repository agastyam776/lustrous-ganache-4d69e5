import React, { useState } from 'react';

interface PronunciationLabProps {
  apiKey: string;
  onRecordResult: (type: string, band: number | null, notes: string, score100?: number) => void;
}

interface SoundTopic {
  id: string;
  title: string;
  symbol: string;
  desc: string;
  tip: string;
  words: { target: string; phonetic: string; context: string }[];
}

const SOUND_TOPICS: SoundTopic[] = [
  {
    id: 'th',
    title: 'TH Sound (/θ/ & /ð/)',
    symbol: 'TH',
    desc: 'Unvoiced (think) vs Voiced (this). Commonly replaced with "T" or "D" sounds by ESL speakers.',
    tip: 'Place the tip of your tongue lightly between your top and bottom teeth. Gently blow air out for /θ/ (think), or vibrate your vocal cords for /ð/ (this).',
    words: [
      { target: 'Thank you for calling', phonetic: '/θæŋk ju fɔːr ˈkɔːlɪŋ/', context: 'Thank you for calling customer service today.' },
      { target: 'Thoroughly investigated', phonetic: '/ˈθʌr.ə.li ɪnˈves.tɪ.ɡeɪ.tɪd/', context: 'I have thoroughly investigated your account query.' },
      { target: 'Smooth transaction', phonetic: '/smuːð trænˈzæk.ʃən/', context: 'We aim to ensure a smooth transaction every time.' },
      { target: 'Authentic feedback', phonetic: '/ɔːˈθen.tɪk ˈfiːd.bæk/', context: 'We appreciate receiving your authentic feedback.' },
    ],
  },
  {
    id: 'vw',
    title: 'V vs W Distinction (/v/ vs /w/)',
    symbol: 'V / W',
    desc: 'V requires upper teeth touching lower lip; W requires rounded, pouted lips.',
    tip: 'For V (voice), rest your upper front teeth lightly on your lower lip and vibrate. For W (water), round your lips into an "O" shape without touching teeth.',
    words: [
      { target: 'Value and quality', phonetic: '/ˈvæl.juː ænd ˈkwɒl.ə.ti/', context: 'We provide exceptional value and quality.' },
      { target: 'Welcome back', phonetic: '/ˈwel.kəm bæk/', context: 'Welcome back to our premium helpline service.' },
      { target: 'Very valuable worker', phonetic: '/ˈver.i ˈvæl.jə.bəl ˈwɜː.kər/', context: 'She is a very valuable worker in our tech team.' },
      { target: 'Verify weekly', phonetic: '/ˈver.ɪ.faɪ ˈwiːk.li/', context: 'Please verify your credentials weekly.' },
    ],
  },
  {
    id: 'silent',
    title: 'Silent Letters in English',
    symbol: 'S-LETTERS',
    desc: 'Letters written but not pronounced (B in doubt, P in receipt, W in Wednesday).',
    tip: 'Do not pronounce the silent consonant. Focus on dropping the sound entirely.',
    words: [
      { target: 'Receipt number', phonetic: '/rɪˈsiːt ˈnʌm.bər/', context: 'Your receipt number is attached to the invoice.' },
      { target: 'Subtle difference', phonetic: '/ˈsʌt.əl ˈdɪf.ər.əns/', context: 'There is a subtle difference between the two plans.' },
      { target: 'Wednesday morning', phonetic: '/ˈwenz.deɪ ˈmɔː.nɪŋ/', context: 'Your order will be dispatched on Wednesday morning.' },
      { target: 'Island location', phonetic: '/ˈaɪ.lənd loʊˈkeɪ.ʃən/', context: 'The package was shipped to an island location.' },
    ],
  },
  {
    id: 'stress',
    title: 'Word & Syllable Stress',
    symbol: 'STRESS',
    desc: 'BPO call centers look for clear stress placement to avoid flat or robotic monotone.',
    tip: 'Stretch out the stressed syllable with higher pitch and longer vowel duration.',
    words: [
      { target: 'DEVELOPMENT', phonetic: '/dɪˈvel.əp.mənt/', context: 'Our software development process is streamlined.' },
      { target: 'PHOTOGRAPHY', phonetic: '/fəˈtɒɡ.rə.fi/', context: 'Commercial photography requires clear lighting.' },
      { target: 'CONduct vs conDUCT', phonetic: '/ˈkɒn.dʌkt vs kənˈdʌkt/', context: 'We conduct business following a strict code of conduct.' },
      { target: 'REPRESENTATIVE', phonetic: '/ˌrep.rɪˈzen.tə.tɪv/', context: 'You are speaking with a senior customer service representative.' },
    ],
  },
];

const SHADOWING_SENTENCES = [
  "Thank you for contacting customer support. My name is Alex and I will be happy to assist you today.",
  "I completely understand your concern regarding the billing discrepancy, and I am stepping in to resolve it immediately.",
  "Could you please confirm your registered email address and security passcode so I may access your account?",
  "We sincerely appreciate your patience while our technical team processed your ticket.",
  "I have successfully updated your subscription settings and issued a full credit confirmation.",
];

export const PronunciationLab: React.FC<PronunciationLabProps> = ({ onRecordResult }) => {
  const [activeTab, setActiveTab] = useState<'drills' | 'shadowing' | 'accent'>('drills');
  const [selectedTopic, setSelectedTopic] = useState<SoundTopic>(SOUND_TOPICS[0]);
  const [wordIndex, setWordIndex] = useState(0);

  // Practice state
  const [isRecording, setIsRecording] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [accuracyScore, setAccuracyScore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [manualInput, setManualInput] = useState('');

  // Shadowing state
  const [shadowIndex, setShadowIndex] = useState(0);
  const [shadowSpoken, setShadowSpoken] = useState('');
  const [shadowScore, setShadowScore] = useState<number | null>(null);

  const currentWord = selectedTopic.words[wordIndex] || selectedTopic.words[0];
  const currentShadow = SHADOWING_SENTENCES[shadowIndex];

  // Helper for TTS
  const speakText = (text: string, rate: number = 0.9) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  // Compare accuracy
  const calculateAccuracy = (target: string, spoken: string): number => {
    const cleanTarget = target.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
    const cleanSpoken = spoken.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);

    if (!cleanTarget.length) return 100;
    if (!cleanSpoken.length) return 0;

    let matched = 0;
    cleanTarget.forEach((w) => {
      if (cleanSpoken.includes(w)) matched++;
    });

    return Math.round((matched / cleanTarget.length) * 100);
  };

  // Web Speech API
  const handleStartSpeech = (targetText: string, isShadow: boolean = false) => {
    if (busy) return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use the typed input box below.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsRecording(true);
      setSpokenText('Listening...');

      recognition.onresult = (event: any) => {
        const result = event.results[0][0].transcript;
        setIsRecording(false);
        const score = calculateAccuracy(targetText, result);

        if (isShadow) {
          setShadowSpoken(result);
          setShadowScore(score);
          onRecordResult('Shadowing Practice', null, `Shadowing score: ${score}%`, score);
        } else {
          setSpokenText(result);
          setAccuracyScore(score);
          onRecordResult('Pronunciation Drill', null, `${selectedTopic.title} drill score: ${score}%`, score);
        }
      };

      recognition.onerror = (err: any) => {
        setIsRecording(false);
        setSpokenText('Speech recognition error. Please try typing your response below.');
      };

      recognition.start();
    } catch (e) {
      setIsRecording(false);
    }
  };

  const handleManualSubmit = (targetText: string, isShadow: boolean = false) => {
    if (!manualInput.trim()) return;
    const score = calculateAccuracy(targetText, manualInput);
    if (isShadow) {
      setShadowSpoken(manualInput);
      setShadowScore(score);
      onRecordResult('Shadowing Practice', null, `Shadowing score: ${score}%`, score);
    } else {
      setSpokenText(manualInput);
      setAccuracyScore(score);
      onRecordResult('Pronunciation Drill', null, `${selectedTopic.title} drill score: ${score}%`, score);
    }
    setManualInput('');
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div>
          <h1 className="page-title">🗣️ Pronunciation, Shadowing &amp; Accent Lab</h1>
          <p className="page-desc">
            Master tricky English sounds, reduce mother-tongue influence (MTI), and improve speech clarity for BPO &amp; voice interviews.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <button
          className={`btn ${activeTab === 'drills' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('drills')}
        >
          🎯 Pronunciation Drills
        </button>
        <button
          className={`btn ${activeTab === 'shadowing' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('shadowing')}
        >
          🎙️ Shadowing Practice
        </button>
        <button
          className={`btn ${activeTab === 'accent' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('accent')}
        >
          💡 Accent Neutralization Guide
        </button>
      </div>

      {activeTab === 'drills' && (
        <div>
          <div className="topic-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
            {SOUND_TOPICS.map((topic) => (
              <div
                key={topic.id}
                className={`card ${selectedTopic.id === topic.id ? 'active' : ''}`}
                style={{
                  cursor: 'pointer',
                  borderColor: selectedTopic.id === topic.id ? 'var(--signal)' : 'var(--panel-hover)',
                  backgroundColor: selectedTopic.id === topic.id ? 'var(--voice-dim)' : 'var(--panel)',
                }}
                onClick={() => {
                  setSelectedTopic(topic);
                  setWordIndex(0);
                  setAccuracyScore(null);
                  setSpokenText('');
                }}
              >
                <div style={{ fontWeight: 'bold', color: 'var(--signal)', fontSize: '0.95rem' }}>
                  {topic.symbol} — {topic.title}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.3rem' }}>{topic.desc}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginBottom: '1rem' }}>
            <div className="card-header">
              <div className="card-title">
                {selectedTopic.title} — Item {wordIndex + 1} of {selectedTopic.words.length}
              </div>
              <button
                className="btn btn-outline"
                onClick={() => {
                  setWordIndex((prev) => (prev + 1) % selectedTopic.words.length);
                  setAccuracyScore(null);
                  setSpokenText('');
                }}
              >
                Next Word ➔
              </button>
            </div>

            <div style={{ backgroundColor: 'var(--ink-2)', padding: '1.25rem', borderRadius: '0.5rem', marginBottom: '1rem', border: '1px solid var(--panel-hover)' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--paper)', marginBottom: '0.25rem' }}>
                {currentWord.target}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--signal)', fontFamily: 'monospace', marginBottom: '0.75rem' }}>
                Phonetic: {currentWord.phonetic}
              </div>
              <div style={{ fontSize: '0.9rem', color: 'var(--paper-dim)', fontStyle: 'italic', marginBottom: '1rem' }}>
                "{currentWord.context}"
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary" onClick={() => speakText(currentWord.context, 0.85)}>
                  🔊 Listen Native Speaker
                </button>
                <button
                  className={`btn ${isRecording ? 'btn-danger' : 'btn-primary'}`}
                  onClick={() => handleStartSpeech(currentWord.context, false)}
                >
                  🎙️ {isRecording ? 'Listening...' : 'Speak & Test'}
                </button>
              </div>
            </div>

            <div style={{ marginTop: '0.75rem' }}>
              <label style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'block', marginBottom: '0.3rem' }}>
                Or type your response manually:
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Type what you pronounced..."
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleManualSubmit(currentWord.context, false)}
                />
                <button className="btn btn-secondary" onClick={() => handleManualSubmit(currentWord.context, false)}>
                  Submit
                </button>
              </div>
            </div>

            {spokenText && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: 'var(--panel-hover)', borderRadius: '0.375rem' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Detected Speech:</div>
                <div style={{ fontWeight: 600, color: 'var(--paper)' }}>"{spokenText}"</div>
              </div>
            )}

            {accuracyScore != null && (
              <div
                style={{
                  marginTop: '1rem',
                  padding: '1rem',
                  borderRadius: '0.5rem',
                  backgroundColor: accuracyScore >= 75 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  border: `1px solid ${accuracyScore >= 75 ? 'var(--success)' : 'var(--danger)'}`,
                }}
              >
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: accuracyScore >= 75 ? 'var(--success)' : 'var(--danger)' }}>
                  Pronunciation Accuracy: {accuracyScore}%
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--paper-dim)', marginTop: '0.25rem' }}>
                  {accuracyScore >= 80
                    ? '🌟 Excellent clarity and articulation! Keep maintaining this steady pacing.'
                    : '💡 Practice stretching your vowel sounds and clearly articulating consonant endings.'}
                </p>
              </div>
            )}

            <div style={{ marginTop: '1.25rem', padding: '0.8rem', backgroundColor: 'var(--ink-2)', borderRadius: '0.375rem', borderLeft: '3px solid var(--signal)' }}>
              <div style={{ fontWeight: 'bold', color: 'var(--signal)', fontSize: '0.8rem' }}>💡 Articulation Tip:</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--paper-dim)', marginTop: '0.2rem' }}>{selectedTopic.tip}</div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'shadowing' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Shadowing Exercise {shadowIndex + 1} of {SHADOWING_SENTENCES.length}</div>
            <button
              className="btn btn-outline"
              onClick={() => {
                setShadowIndex((prev) => (prev + 1) % SHADOWING_SENTENCES.length);
                setShadowScore(null);
                setShadowSpoken('');
              }}
            >
              Next Sentence ➔
            </button>
          </div>

          <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
            Listen to the audio, then repeat simultaneously or immediately after to match native pacing, rhythm, and stress.
          </p>

          <div style={{ backgroundColor: 'var(--ink-2)', padding: '1.25rem', borderRadius: '0.5rem', marginBottom: '1rem', border: '1px solid var(--panel-hover)' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--paper)', marginBottom: '1rem' }}>
              "{currentShadow}"
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={() => speakText(currentShadow, 0.8)}>
                🔊 Play Native Pace (0.8x)
              </button>
              <button
                className={`btn ${isRecording ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => handleStartSpeech(currentShadow, true)}
              >
                🎙️ {isRecording ? 'Recording...' : 'Repeat & Test'}
              </button>
            </div>
          </div>

          <div style={{ marginTop: '0.75rem' }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'block', marginBottom: '0.3rem' }}>
              Or type what you shadowed:
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="input-field"
                placeholder="Type repeated sentence..."
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleManualSubmit(currentShadow, true)}
              />
              <button className="btn btn-secondary" onClick={() => handleManualSubmit(currentShadow, true)}>
                Submit
              </button>
            </div>
          </div>

          {shadowSpoken && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', backgroundColor: 'var(--panel-hover)', borderRadius: '0.375rem' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Your Shadowed Speech:</div>
              <div style={{ fontWeight: 600, color: 'var(--paper)' }}>"{shadowSpoken}"</div>
            </div>
          )}

          {shadowScore != null && (
            <div
              style={{
                marginTop: '1rem',
                padding: '1rem',
                borderRadius: '0.5rem',
                backgroundColor: shadowScore >= 75 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                border: `1px solid ${shadowScore >= 75 ? 'var(--success)' : 'var(--danger)'}`,
              }}
            >
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: shadowScore >= 75 ? 'var(--success)' : 'var(--danger)' }}>
                Shadowing Match Score: {shadowScore}%
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--paper-dim)', marginTop: '0.25rem' }}>
                {shadowScore >= 80
                  ? 'Great rhythm matching! Repeating right on time improves spontaneous voice fluency.'
                  : 'Try listening again once at 0.8x before repeating to capture stress patterns.'}
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'accent' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {SOUND_TOPICS.map((topic) => (
            <div key={topic.id} className="card">
              <div className="card-header">
                <div className="card-title">
                  {topic.symbol} — {topic.title}
                </div>
              </div>
              <p style={{ color: 'var(--paper-dim)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>{topic.desc}</p>
              <div style={{ padding: '0.75rem', backgroundColor: 'var(--ink-2)', borderRadius: '0.375rem', borderLeft: '3px solid var(--success)', fontSize: '0.85rem', color: 'var(--success)' }}>
                <strong>Key Fix:</strong> {topic.tip}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
