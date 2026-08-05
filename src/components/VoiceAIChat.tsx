import React, { useState, useEffect, useRef } from 'react';
import { askAI, askAIJSON } from '../lib/ai';

interface VoiceAIChatProps {
  apiKey: string;
  targetBand: string;
  onRecordResult: (type: string, band: number, notes: string) => void;
}

type Mode = 'free' | 'ielts' | 'debate' | 'story' | 'job';

interface ConvMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export const VoiceAIChat: React.FC<VoiceAIChatProps> = ({
  apiKey,
  targetBand,
  onRecordResult,
}) => {
  const [mode, setMode] = useState<Mode>('free');
  const [messages, setMessages] = useState<ConvMessage[]>([]);
  const [micDuration, setMicDuration] = useState<number>(45);
  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Gemini Intelligence & Thinking Mode Options
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.5-flash');
  const [enableThinking, setEnableThinking] = useState<boolean>(true);

  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [micStatus, setMicStatus] = useState<string>('Tap mic to start speaking');
  const [secondsLeft, setSecondsLeft] = useState<number>(45);

  const [scores, setScores] = useState<{
    fluency: string;
    vocabulary: string;
    grammar: string;
    coherence: string;
    overall: string;
  }>({
    fluency: '—',
    vocabulary: '—',
    grammar: '—',
    coherence: '—',
    overall: '—',
  });

  const [evalResult, setEvalResult] = useState<string | null>(null);
  const [evalLoading, setEvalLoading] = useState<boolean>(false);

  const recognitionRef = useRef<any>(null);
  const timerIntervalRef = useRef<any>(null);
  const convEndRef = useRef<HTMLDivElement>(null);

  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

  useEffect(() => {
    if (!synth) return;
    const updateVoices = () => {
      const available = synth.getVoices().filter((v) => v.lang.startsWith('en'));
      setVoices(available);
    };
    updateVoices();
    synth.onvoiceschanged = updateVoices;
  }, [synth]);

  const greetings: Record<Mode, string> = {
    free: "Hello! I'm your AI English conversation partner. Let's chat! What's on your mind today?",
    ielts: "Good morning. I am your IELTS examiner. Let's begin with Part 1. Can you tell me your full name and where you are from?",
    debate: "Welcome to our debate session! Let me present an argument: 'Should artificial intelligence replace human teachers in schools?' I say YES. What is your position?",
    story: "Let's build a story together! I'll start: 'It was a stormy night when Sarah discovered an old letter hidden inside an ancient library book.' What happens next?",
    job: "Good morning! I'm the HR Hiring Manager. Thank you for coming in today. Could you start by telling me a little about yourself and your background?",
  };

  const initMode = (newMode: Mode) => {
    setMode(newMode);
    if (synth) synth.cancel();
    setIsSpeaking(false);
    const firstMsg = greetings[newMode];
    setMessages([
      {
        role: 'assistant',
        content: firstMsg,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setEvalResult(null);
    setScores({ fluency: '—', vocabulary: '—', grammar: '—', coherence: '—', overall: '—' });
    speakText(firstMsg);
  };

  useEffect(() => {
    initMode('free');
  }, []);

  useEffect(() => {
    convEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const speakText = (text: string) => {
    if (!synth) return;
    synth.cancel();
    const clean = text.replace(/[🎤📊✍️🗣️👂📖]/g, '');
    const utt = new SpeechSynthesisUtterance(clean);
    utt.rate = voiceSpeed;
    if (selectedVoice) {
      const v = voices.find((voice) => voice.name === selectedVoice);
      if (v) utt.voice = v;
    }
    utt.onstart = () => {
      setIsSpeaking(true);
      setMicStatus('AI is speaking...');
    };
    utt.onend = () => {
      setIsSpeaking(false);
      setMicStatus('Tap mic to speak');
    };
    synth.speak(utt);
  };

  const stopSpeaking = () => {
    if (synth) synth.cancel();
    setIsSpeaking(false);
    setMicStatus('Tap mic to speak');
  };

  const systemPrompts: Record<Mode, string> = {
    free: `You are a friendly, encouraging English conversation partner helping the user practice for IELTS Band ${targetBand}. After their turn, naturally reply in 2-3 sentences, gently noting 1 nice word/phrase they used or 1 quick improvement.`,
    ielts: `You are an official IELTS Speaking examiner conducting a test for Band ${targetBand}. Ask realistic follow-up questions. Keep replies concise (2-3 sentences) and professional.`,
    debate: `You are a skilled debate partner. Argue against whatever position the user takes with logical counterpoints. Keep replies to 2-3 sentences.`,
    story: `You are a creative collaborative story writer. Continue the story based on user's input by adding 2-3 sentences, then ask them what happens next.`,
    job: `You are a professional HR manager conducting a job interview. Ask realistic interview questions, then give brief feedback before asking the next question.`,
  };

  const handleUserSpeech = async (text: string) => {
    const userMsg: ConvMessage = {
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newMsgs = [...messages, userMsg];
    setMessages(newMsgs);
    setMicStatus('AI thinking...');

    try {
      const historyPayload = newMsgs.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const reply = await askAI(
        [{ role: 'system', content: systemPrompts[mode] }, ...historyPayload],
        apiKey,
        {
          model: selectedModel,
          useThinking: enableThinking,
          thinkingLevel: 'HIGH',
        }
      );

      const aiMsg: ConvMessage = {
        role: 'assistant',
        content: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
      speakText(reply);

      // Trigger quick score update every 2 user turns
      const userTurnCount = newMsgs.filter((m) => m.role === 'user').length;
      if (userTurnCount >= 2 && userTurnCount % 2 === 0) {
        quickScoreUpdate(newMsgs.filter((m) => m.role === 'user').map((m) => m.content).join(' '));
      }
    } catch (err: any) {
      setMicStatus(`Error: ${err.message}`);
    }
  };

  const quickScoreUpdate = async (userTextCombined: string) => {
    try {
      const res = await askAIJSON<{
        fluency: number;
        vocabulary: number;
        grammar: number;
        coherence: number;
        overall: number;
      }>(
        [
          {
            role: 'user',
            content: `Rate this English speaking sample for IELTS criteria (each 0-9). Return JSON: {"fluency":7.5,"vocabulary":7.0,"grammar":7.5,"coherence":7.0,"overall":7.0}. Sample: "${userTextCombined.slice(0, 400)}"`,
          },
        ],
        apiKey
      );

      if (res && res.overall) {
        setScores({
          fluency: res.fluency ? res.fluency.toFixed(1) : '—',
          vocabulary: res.vocabulary ? res.vocabulary.toFixed(1) : '—',
          grammar: res.grammar ? res.grammar.toFixed(1) : '—',
          coherence: res.coherence ? res.coherence.toFixed(1) : '—',
          overall: res.overall ? res.overall.toFixed(1) : '—',
        });
      }
    } catch {}
  };

  const startMic = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setMicStatus('Speech recognition not supported in this browser. Use Chrome or Edge.');
      return;
    }

    if (isSpeaking) stopSpeaking();

    try {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      let finalT = '';

      rec.onstart = () => {
        setIsListening(true);
        setMicStatus('Listening... speak now');
        setSecondsLeft(micDuration);
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = setInterval(() => {
          setSecondsLeft((prev) => {
            if (prev <= 1) {
              clearInterval(timerIntervalRef.current);
              rec.stop();
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      };

      rec.onresult = (e: any) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalT += e.results[i][0].transcript + ' ';
          else interim += e.results[i][0].transcript;
        }
        setMicStatus((finalT + interim).trim() || 'Listening...');
      };

      rec.onerror = (e: any) => {
        setIsListening(false);
        clearInterval(timerIntervalRef.current);
        setMicStatus(`Mic error (${e.error || 'permission denied'}). Try again.`);
      };

      rec.onend = () => {
        setIsListening(false);
        clearInterval(timerIntervalRef.current);
        if (finalT.trim()) {
          handleUserSpeech(finalT.trim());
        } else {
          setMicStatus('No speech detected. Tap mic to try again.');
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (err: any) {
      setMicStatus('Could not access microphone.');
    }
  };

  const stopMic = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    clearInterval(timerIntervalRef.current);
  };

  const toggleMic = () => {
    if (isListening) stopMic();
    else startMic();
  };

  const evaluateFullConversation = async () => {
    const userMsgs = messages.filter((m) => m.role === 'user');
    if (userMsgs.length < 2) {
      alert('Have at least 2 turns in the conversation before evaluating!');
      return;
    }

    setEvalLoading(true);
    setEvalResult(null);

    const userTextCombined = userMsgs.map((m) => m.content).join('\n');

    try {
      const res = await askAI(
        [
          {
            role: 'user',
            content: `You are an official IELTS Speaking examiner. Evaluate this full conversation sample:\n\nCandidate Turns:\n${userTextCombined}\n\nProvide:\n1. Band scores for: Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Overall Band (X.X/9)\n2. Top 3 strengths\n3. Top 3 key areas for improvement\n4. One example sentence they spoke + an improved Band ${targetBand} version.`,
          },
        ],
        apiKey,
        {
          model: selectedModel,
          useThinking: enableThinking,
          thinkingLevel: 'HIGH',
        }
      );

      setEvalResult(res);

      const bandMatch = res.match(/overall.*?(\d+\.?\d*)/i);
      if (bandMatch) {
        const b = parseFloat(bandMatch[1]);
        onRecordResult('Voice Speaking', b, 'AI voice conversation evaluation');
      }
    } catch (err: any) {
      setEvalResult(`Error: ${err.message}`);
    } finally {
      setEvalLoading(false);
    }
  };

  return (
    <div className="page active">
      <div className="page-header">
        <div className="page-title">🎙️ AI Voice Conversation</div>
        <div className="page-subtitle">
          Talk to your AI English tutor. It listens, replies with voice, and evaluates your English in real time.
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="card" style={{ height: '100%' }}>
            <div className="card-header">
              <div className="card-title">🎯 Conversation Mode</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {(
                [
                  { id: 'free', name: 'Free Talk', sub: 'Chat about anything' },
                  { id: 'ielts', name: 'IELTS Examiner', sub: 'Part 1/2/3 style' },
                  { id: 'debate', name: 'Debate Partner', sub: 'Argue both sides' },
                  { id: 'story', name: 'Story Builder', sub: 'Collaborative storytelling' },
                  { id: 'job', name: 'Job Interview', sub: 'Mock HR interview' },
                ] as const
              ).map((m) => (
                <div
                  key={m.id}
                  className={`vchip ${mode === m.id ? 'sel' : ''}`}
                  onClick={() => initMode(m.id)}
                >
                  <span className="vchip-name">{m.name}</span>
                  <span className="vchip-sub">{m.sub}</span>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '0.8rem' }}>
              <label className="field-label">Mic Listening Time</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <input
                  type="range"
                  min="10"
                  max="120"
                  value={micDuration}
                  style={{ flex: 1, accentColor: 'var(--blue)' }}
                  onChange={(e) => setMicDuration(parseInt(e.target.value))}
                />
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.78rem', color: 'var(--blue2)', minWidth: 36 }}>
                  {micDuration}s
                </span>
              </div>
            </div>

            <div style={{ marginTop: '0.6rem' }}>
              <label className="field-label">AI Voice Speed</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                <input
                  type="range"
                  min="0.7"
                  max="1.5"
                  step="0.1"
                  value={voiceSpeed}
                  style={{ flex: 1, accentColor: 'var(--purple)' }}
                  onChange={(e) => setVoiceSpeed(parseFloat(e.target.value))}
                />
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.78rem', color: 'var(--purple)', minWidth: 36 }}>
                  {voiceSpeed.toFixed(1)}x
                </span>
              </div>
            </div>

            {voices.length > 0 && (
              <div style={{ marginTop: '0.6rem' }}>
                <label className="field-label">AI Voice</label>
                <select
                  className="sel-input"
                  style={{ width: '100%' }}
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                >
                  <option value="">Default Voice</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ marginTop: '0.8rem', paddingTop: '0.8rem', borderTop: '1px solid var(--border)' }}>
              <label className="field-label" style={{ color: 'var(--blue2)', fontWeight: 600 }}>✨ Gemini AI Model Engine</label>
              <select
                className="sel-input"
                style={{ width: '100%', marginBottom: '0.5rem' }}
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
              >
                <option value="gemini-3.5-flash">Gemini 3.5 Flash (Fast & Responsive)</option>
                <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Deep Reasoning & Analysis)</option>
                <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Low Latency)</option>
                <option value="gemini-3.1-flash-live-preview">Gemini 3.1 Flash Live (Real-Time Audio)</option>
              </select>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                <input
                  type="checkbox"
                  checked={enableThinking}
                  onChange={(e) => setEnableThinking(e.target.checked)}
                  style={{ accentColor: 'var(--blue)' }}
                />
                <span>🧠 Enable High Thinking Mode (Pro model depth)</span>
              </label>
            </div>
          </div>
        </div>

        <div style={{ flex: 2, minWidth: 280 }}>
          <div className="card card-glow" style={{ height: '100%' }}>
            <div className="card-header">
              <div className="card-title">🎤 Live Conversation</div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                <button className="btn btn-outline btn-xs" onClick={() => initMode(mode)}>
                  Clear
                </button>
                <button className="btn btn-outline btn-xs" onClick={evaluateFullConversation}>
                  📊 Evaluate
                </button>
              </div>
            </div>

            <div className="voice-conversation">
              {messages.map((m, idx) => (
                <div key={idx} className={`conv-msg ${m.role === 'user' ? 'user' : 'ai'}`}>
                  <div className="cmeta">
                    {m.role === 'user' ? 'You' : 'AI Tutor'} • {m.timestamp}
                  </div>
                  <div className="cbody">{m.content}</div>
                </div>
              ))}
              <div ref={convEndRef} />
            </div>

            <div className="voice-arena">
              <div className={`waveform ${isListening || isSpeaking ? 'active' : ''}`}>
                <div className="wave-bar" style={{ height: 8 }}></div>
                <div className="wave-bar"></div>
                <div className="wave-bar"></div>
                <div className="wave-bar"></div>
                <div className="wave-bar"></div>
                <div className="wave-bar"></div>
                <div className="wave-bar"></div>
              </div>

              <div
                className={`mic-btn ${isListening ? 'listening' : isSpeaking ? 'speaking' : ''}`}
                onClick={toggleMic}
              >
                🎤
              </div>

              <div className="mic-timer-bar">
                <div
                  className="mic-timer-fill"
                  style={{ width: `${(secondsLeft / micDuration) * 100}%` }}
                ></div>
              </div>

              <div className="voice-timer">0:{String(secondsLeft).padStart(2, '0')}</div>
              <div className="mic-status">{micStatus}</div>

              <div className="voice-controls-row">
                <button className="btn btn-outline btn-sm" onClick={stopSpeaking}>
                  ⏹ Stop AI
                </button>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    stopSpeaking();
                    if (!isListening) startMic();
                  }}
                >
                  ⏭ My Turn
                </button>
                <button className="btn btn-green btn-sm" onClick={() => initMode(mode)}>
                  ↺ New Session
                </button>
              </div>
            </div>

            {evalLoading && (
              <div className="loading-state">
                <div className="spin spin-lg"></div>
                <p>Generating detailed conversation evaluation...</p>
              </div>
            )}

            {evalResult && (
              <div className="ai-box" style={{ marginTop: '1rem' }}>
                <h3>📊 Full Conversation Evaluation</h3>
                <div style={{ whitespace: 'pre-wrap' }}>{evalResult}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">📈 Real-time Scores</div>
          <span className="tag tag-blue">Updates dynamically</span>
        </div>
        <div className="voice-score-strip">
          <div className="vs-chip">
            <div className="vs-val">{scores.fluency}</div>
            <div className="vs-key">Fluency</div>
          </div>
          <div className="vs-chip">
            <div className="vs-val">{scores.vocabulary}</div>
            <div className="vs-key">Vocabulary</div>
          </div>
          <div className="vs-chip">
            <div className="vs-val">{scores.grammar}</div>
            <div className="vs-key">Grammar</div>
          </div>
          <div className="vs-chip">
            <div className="vs-val">{scores.coherence}</div>
            <div className="vs-key">Coherence</div>
          </div>
          <div className="vs-chip">
            <div className="vs-val">{scores.overall}</div>
            <div className="vs-key">Overall</div>
          </div>
        </div>
      </div>
    </div>
  );
};
