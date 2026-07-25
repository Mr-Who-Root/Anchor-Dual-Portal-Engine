import React, { useState, useEffect, useRef, useCallback, Suspense, lazy } from 'react';
import { Mic, MicOff, ShieldAlert, Heart, Settings, Send, CheckCircle2, AlertCircle, HeartPulse, UserX, UserCheck, Play, Pause, Zap, Volume2, LogOut } from 'lucide-react';
import { apiFetch } from '../api';
import { useModalA11y } from '../hooks/useModalA11y';

const Strands = lazy(() => import('./Strands'));

export default function UserPortal({ user, onUpdateUser, onLogout }) {
  const [showSettingsModal, setShowSettingsModal] = useState(
    !user.caregiver_email || !user.caregiver_name
  );
  const [activeSettingsTab, setActiveSettingsTab] = useState('caregiver');

  const [caregiverName, setCaregiverName] = useState(user.caregiver_name || '');
  const [caregiverEmail, setCaregiverEmail] = useState(user.caregiver_email || '');
  const [configSaving, setConfigSaving] = useState(false);

  // Crisis Triage State
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTrigger, setActiveTrigger] = useState(null);
  const [triageResult, setTriageResult] = useState(null);
  const [alertSuccess, setAlertSuccess] = useState(false);
  const [triageError, setTriageError] = useState('');

  const closeSettingsModal = useCallback(() => {
    if (user.caregiver_email) {
      setShowSettingsModal(false);
    }
  }, [user.caregiver_email]);

  const settingsModalRef = useModalA11y(showSettingsModal, closeSettingsModal);

  // Audio / Speech Synthesis State
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const synthRef = useRef(window.speechSynthesis);
  const recognitionRef = useRef(null);
  const preferredVoiceRef = useRef(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = navigator.language || 'en-US';

      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join('');
        setInputText(transcript);
      };

      rec.onerror = (err) => {
        console.error('Speech recognition error:', err);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const speechTimeoutRef = useRef(null);

  useEffect(() => {
    const loadVoices = () => {
      const allVoices = synthRef.current?.getVoices() || [];
      if (!allVoices.length) return;

      // Score voices: higher = more human-sounding
      const scoreVoice = (v) => {
        let score = 0;
        const n = v.name.toLowerCase();
        // Neural / AI voices score highest
        if (n.includes('neural') || n.includes('natural')) score += 100;
        // macOS Siri voices are the most human on Mac
        if (n.includes('siri')) score += 90;
        // Named premium voices
        if (['samantha','ava','zoe','serena','karen','victoria','allison','susan','nicky'].some(k => n.includes(k))) score += 80;
        // Microsoft neural voices
        if (n.includes('aria') || n.includes('jenny') || n.includes('guy') || n.includes('davis')) score += 75;
        // Google voices
        if (n.includes('google') && n.includes('us')) score += 70;
        if (n.includes('google')) score += 50;
        // Enhanced / Premium markers
        if (n.includes('enhanced') || n.includes('premium')) score += 60;
        // Local service = higher quality than network
        if (v.localService) score += 20;
        // Prefer English
        if (v.lang.startsWith('en-US')) score += 30;
        else if (v.lang.startsWith('en')) score += 15;
        // Penalise obviously robotic names
        if (n.includes('espeak') || n.includes('festival') || n.includes('mbrola')) score -= 50;
        return score;
      };

      const sorted = [...allVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a));
      // Prefer English voices for the dropdown list, but allow all
      const englishVoices = sorted.filter(v => v.lang.startsWith('en'));
      const voiceList = englishVoices.length ? englishVoices : sorted;
      setAvailableVoices(voiceList);

      const best = sorted[0];
      if (best) {
        preferredVoiceRef.current = best;
        setSelectedVoiceURI(best.voiceURI);
        console.log('[BridgeWay Voice] Auto-selected:', best.name, '| score:', scoreVoice(best));
      }
    };

    loadVoices();
    window.speechSynthesis?.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis?.removeEventListener('voiceschanged', loadVoices);
      if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    };
  }, []);

  const handleVoiceChange = (uri) => {
    setSelectedVoiceURI(uri);
    const chosen = availableVoices.find((v) => v.voiceURI === uri);
    if (chosen) {
      preferredVoiceRef.current = chosen;
      console.log('[BridgeWay Voice Engine] User selected voice:', chosen.name);
    }
  };

  const holdTimeoutRef = useRef(null);
  const isHoldModeRef = useRef(false);

  const startListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. You can type your distress statement below.');
      return;
    }
    setInputText('');
    try {
      recognitionRef.current.start();
    } catch (e) {
      // Already running
    }
    setIsListening(true);
  };

  const stopListening = () => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
    } catch (e) {
      // Already stopped
    }
    setIsListening(false);
  };

  const toggleSpeechRecognition = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handlePressStart = () => {
    if (loading) return;
    isHoldModeRef.current = false;

    holdTimeoutRef.current = setTimeout(() => {
      isHoldModeRef.current = true;
      startListening();
    }, 250);
  };

  const handlePressEnd = () => {
    if (holdTimeoutRef.current) {
      clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }

    if (isHoldModeRef.current) {
      stopListening();
      setTimeout(() => {
        triggerCrisis(null, 'voice_hold');
        isHoldModeRef.current = false;
      }, 350);
    }
  };

  const handleButtonClick = () => {
    if (isHoldModeRef.current) {
      return;
    }
    toggleSpeechRecognition();
  };

  const handleSaveCaregiver = async (e) => {
    e.preventDefault();
    setConfigSaving(true);
    try {
      const res = await apiFetch('/api/v1/user/configure-caregiver', {
        method: 'POST',
        body: JSON.stringify({
          caregiver_name: caregiverName,
          caregiver_email: caregiverEmail
        })
      });
      if (res.ok) {
        onUpdateUser({
          ...user,
          caregiver_name: caregiverName,
          caregiver_email: caregiverEmail
        });
        setShowSettingsModal(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setConfigSaving(false);
    }
  };

  // Process Crisis Trigger (Zero-Typing or Voice)
  const triggerCrisis = async (customText = null, triggerId = 'manual') => {
    const textToSubmit = customText || inputText || "Emergency: I feel an overwhelming urge and need immediate grounding help.";
    setLoading(true);
    setActiveTrigger(triggerId);
    setTriageResult(null);
    setAlertSuccess(false);
    setTriageError('');

    try {
      const res = await apiFetch('/api/v1/user/triage', {
        method: 'POST',
        body: JSON.stringify({ input_text: textToSubmit })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Triage failed');

      setTriageResult(data);
      setAlertSuccess(Boolean(user.caregiver_email));
      speakGroundingScript(data.user_grounding_script);
    } catch (err) {
      console.error('Crisis trigger error:', err);
      setTriageError(err.message || 'Could not reach grounding support. Please try again.');
    } finally {
      setLoading(false);
      setActiveTrigger(null);
    }
  };

  // Speak script via SpeechSynthesis with deeply natural human phrasing
  const speakGroundingScript = (text) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);

    // Step 1: Normalise dashes and ellipses
    const cleaned = text
      .replace(/—/g, ', ')
      .replace(/\.\.\./g, ', ')
      .replace(/;/g, ', ');

    // Step 2: Split into sentences first
    const sentences = cleaned
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(Boolean);

    // Step 3: Split each sentence further at comma-phrase boundaries
    // This gives the engine tiny breath-gaps within long sentences
    const chunks = [];
    for (const sentence of sentences) {
      const parts = sentence
        .split(/,\s*/)
        .map(p => p.trim())
        .filter(Boolean);
      // Re-attach the comma so the engine pauses naturally after it
      parts.forEach((part, i) => {
        // Add comma back except on last part of the sentence which gets a period
        const punct = i < parts.length - 1 ? ', ' : '. ';
        chunks.push({ text: part + punct, isSentenceEnd: i === parts.length - 1 });
      });
    }

    if (!chunks.length) return;
    setIsPlayingAudio(true);

    let idx = 0;

    const speakChunk = () => {
      if (idx >= chunks.length) {
        setIsPlayingAudio(false);
        return;
      }

      const { text: chunkText, isSentenceEnd } = chunks[idx];
      const utterance = new SpeechSynthesisUtterance(chunkText);

      if (preferredVoiceRef.current) {
        utterance.voice = preferredVoiceRef.current;
      }

      // Prosody tuned for warm, calm, human-like delivery
      utterance.rate = 0.85;   // Noticeably slower than default (1.0) — like a calm therapist
      utterance.pitch = 0.95;  // Slightly lower = warmer, less anxious
      utterance.volume = 1.0;

      utterance.onend = () => {
        idx++;
        // Breathing gap: longer at sentence ends, shorter at comma phrases
        // Randomise slightly so it doesn't sound metronomic
        const base = isSentenceEnd ? 480 : 160;
        const jitter = Math.floor(Math.random() * 120); // 0–120ms random
        speechTimeoutRef.current = setTimeout(speakChunk, base + jitter);
      };

      utterance.onerror = () => {
        setIsPlayingAudio(false);
      };

      synthRef.current.speak(utterance);
    };

    speakChunk();
  };

  const quickTriggers = [
    {
      id: 'urge',
      label: 'Overwhelming Urge',
      icon: AlertCircle,
      text: 'I feel an overwhelming urge to relapse right now, I am extremely panicked.',
    },
    {
      id: 'panic',
      label: 'Panic & Tremors',
      icon: HeartPulse,
      text: 'I am experiencing severe physical anxiety, tremors, and racing panic.',
    },
    {
      id: 'isolation',
      label: 'Isolation Distress',
      icon: UserX,
      text: 'I am feeling deeply isolated, vulnerable, and need emotional support.',
    },
  ];

  const stopAudio = () => {
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    if (speechTimeoutRef.current) {
      clearTimeout(speechTimeoutRef.current);
    }
    setIsPlayingAudio(false);
  };

  const handleTestVoiceToggle = () => {
    if (isPlayingAudio) {
      stopAudio();
    } else {
      speakGroundingScript("Hello, I am your BridgeWay voice companion. Take a slow breath.");
    }
  };

  const toggleAudio = () => {
    if (!triageResult) return;
    if (isPlayingAudio) {
      stopAudio();
    } else {
      speakGroundingScript(triageResult.user_grounding_script);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 selection:bg-zinc-200">
      
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-30 px-4 md:px-8 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" role="banner">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/bridgeway-logo.png"
            alt="BridgeWay Logo"
            className="w-8 h-8 rounded-lg border border-zinc-200 object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="font-semibold text-zinc-900 text-sm leading-tight">
                <span className="sm:hidden">BridgeWay</span>
                <span className="hidden sm:inline">BridgeWay Recovery Portal</span>
              </h2>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded bg-zinc-200 text-zinc-600 border border-zinc-300/60 text-[10px] font-medium uppercase tracking-wider">
                User
              </span>
            </div>
            <p className="text-zinc-500 text-[11px] truncate max-w-[200px] sm:max-w-none">
              {user.name || user.email}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 text-xs font-medium transition relative"
            aria-label="Application settings"
          >
            <Settings className="w-3.5 h-3.5 text-zinc-500" />
            <span className="hidden sm:inline">Settings</span>
            {!user.caregiver_email && (
              <span className="w-2 h-2 rounded-full bg-amber-500 absolute top-0.5 right-0.5 sm:-top-0.5 sm:-right-0.5 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 text-xs font-medium border border-zinc-200 transition"
            aria-label="Log out"
          >
            <LogOut className="w-3.5 h-3.5 sm:hidden" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 flex flex-col justify-center items-center space-y-7" role="main">
        
        {/* Caregiver Setup Banner if unconfigured */}
        {!user.caregiver_email && (
          <div className="w-full p-3 rounded-xl bg-white border border-zinc-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-zinc-700 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Caregiver setup required: Configure caregiver details for direct crisis notifications.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSettingsTab('caregiver');
                setShowSettingsModal(true);
              }}
              className="px-3 py-1 rounded-lg bg-zinc-200 hover:bg-zinc-300 text-zinc-900 font-medium text-xs border border-zinc-300 shrink-0 transition"
            >
              Configure
            </button>
          </div>
        )}

        {/* Emergency Voice Hub */}
        <div className="w-full flex flex-col items-center text-center space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-zinc-900">
              Instant Recovery Grounding
            </h1>
            <p className="text-zinc-600 text-xs md:text-sm max-w-md mx-auto leading-relaxed">
              Tap the crisis button or record your distress statement to receive immediate grounding guidance.
            </p>
          </div>

          {/* Crisis Button */}
          <div className="relative my-2">
            {/* Outer Pulsing Aura when Listening */}
            {isListening && (
              <div className="absolute inset-0 rounded-full bg-rose-500/20 animate-ping pointer-events-none" />
            )}

            <button
              onClick={handleButtonClick}
              onMouseDown={handlePressStart}
              onMouseUp={handlePressEnd}
              onMouseLeave={handlePressEnd}
              onTouchStart={handlePressStart}
              onTouchEnd={handlePressEnd}
              disabled={loading}
              aria-label={
                isListening
                  ? 'Listening for crisis statement. Release or tap to send.'
                  : 'Crisis alert. Tap or hold to talk.'
              }
              aria-pressed={isListening}
              className={`w-40 h-40 sm:w-36 sm:h-36 md:w-44 md:h-44 rounded-full bg-white hover:bg-zinc-100 border-2 transition-all transform active:scale-95 cursor-pointer group flex flex-col items-center justify-center gap-1.5 px-3 text-zinc-900 shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
                isListening
                  ? 'border-rose-500 bg-rose-950/40 ring-4 ring-rose-500/20'
                  : 'border-rose-600/40 hover:border-rose-500'
              } ${loading ? 'opacity-70 animate-subtle-pulse' : ''}`}
            >
              {/* Animated Equalizer Waveform when active, or Mic Icon */}
              {isListening ? (
                <div className="flex items-center gap-1 h-7 my-1">
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-1" />
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-2" />
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-3" />
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-4" />
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-5" />
                </div>
              ) : (
                <div className="p-3 rounded-full bg-rose-500/10 border border-rose-500/20 group-hover:bg-rose-500/20 transition">
                  <Mic className="w-7 h-7 text-rose-400" />
                </div>
              )}

              <span className="font-semibold text-[10px] sm:text-xs md:text-sm uppercase tracking-wider text-zinc-800 text-center leading-tight">
                {isListening
                  ? 'LISTENING...'
                  : loading && activeTrigger === 'crisis'
                  ? "WE'RE WITH YOU..."
                  : 'CRISIS ALERT'}
              </span>
              <span className="text-[9px] sm:text-[10px] text-zinc-500 uppercase tracking-wider text-center leading-tight max-w-[7rem] sm:max-w-none">
                {isListening ? 'Release or Tap to send' : 'Tap or Hold to Talk'}
              </span>
            </button>
          </div>

          {/* Live Voice Recording & Real-time Text Card (Active when listening) */}
          {isListening && (
            <div className="w-full max-w-lg bg-white border border-rose-300/60 rounded-2xl p-4 shadow-xl space-y-3 text-left animate-subtle-pulse">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-400 font-medium text-xs uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span>Recording Live Speech...</span>
                </div>

                <div className="flex items-center gap-1">
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-1" />
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-2" />
                  <div className="w-1 bg-rose-400 rounded-full sound-bar-3" />
                </div>
              </div>

              {/* Live Transcribed Text */}
              <div className="p-3 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-900 text-xs md:text-sm leading-relaxed min-h-[50px] flex items-center">
                {inputText ? (
                  <span className="text-zinc-900 font-medium">"{inputText}"</span>
                ) : (
                  <span className="text-zinc-500 italic">Speak now... your words will appear here in real time.</span>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    toggleSpeechRecognition();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-zinc-200 hover:bg-zinc-300 text-zinc-700 text-xs font-medium transition"
                >
                  Cancel Voice
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleSpeechRecognition();
                    triggerCrisis(inputText || "Emergency: I need immediate grounding help.", 'voice');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Triage Statement</span>
                </button>
              </div>
            </div>
          )}

          {/* Speech-to-Text Input Bar */}
          <div className="w-full max-w-lg bg-white/90 border border-zinc-200 rounded-xl p-2 flex items-center gap-2 shadow-sm">
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`p-2 rounded-lg transition ${
                isListening
                  ? 'bg-rose-950 border border-rose-800 text-rose-300'
                  : 'bg-zinc-200 hover:bg-zinc-300 text-zinc-600 hover:text-zinc-800'
              }`}
              title={isListening ? 'Listening...' : 'Tap for voice input'}
            >
              {isListening ? <Mic className="w-4 h-4 text-rose-400" /> : <MicOff className="w-4 h-4" />}
            </button>

            <input
              type="text"
              placeholder={isListening ? "Listening to your voice..." : "Or type what you are experiencing..."}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 bg-transparent text-zinc-900 placeholder-zinc-400 text-xs focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && !loading && triggerCrisis(null, 'text')}
            />

            <button
              onClick={() => triggerCrisis(null, 'text')}
              disabled={loading || (!inputText && !isListening)}
              className="p-2 rounded-lg bg-zinc-200 hover:bg-zinc-300 disabled:opacity-40 text-zinc-800 border border-zinc-300/60 transition"
              title="Submit Statement"
            >
              {loading && activeTrigger === 'text' ? (
                <div className="w-3.5 h-3.5 border-2 border-zinc-400 border-t-zinc-100 rounded-full animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Quick Triggers */}
          <div className="w-full max-w-lg">
            <div className="text-[10px] font-medium text-zinc-500 mb-2 uppercase tracking-wider text-left flex items-center gap-1">
              <Zap className="w-3 h-3 text-zinc-500" />
              <span>Rapid Distress Triggers:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {quickTriggers.map((trigger) => {
                const Icon = trigger.icon;
                const isActive = loading && activeTrigger === trigger.id;
                return (
                  <button
                    key={trigger.id}
                    onClick={() => triggerCrisis(trigger.text, trigger.id)}
                    disabled={loading}
                    className={`p-2.5 text-left rounded-xl border text-xs font-medium transition flex items-center gap-2 ${
                      isActive
                        ? 'bg-zinc-200 border-rose-400/60 text-zinc-900'
                        : 'bg-white/90 hover:bg-zinc-100 border-zinc-200 text-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed'
                    }`}
                  >
                    {isActive ? (
                      <div className="w-3.5 h-3.5 border-2 border-rose-400/50 border-t-rose-400 rounded-full animate-spin shrink-0" />
                    ) : (
                      <Icon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    )}
                    <span>{isActive ? 'Hold on...' : trigger.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {loading && (
          <div className="w-full max-w-xl bg-white/80 border border-zinc-200 rounded-2xl p-7 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center text-center min-h-[170px] backdrop-blur-md" role="status" aria-live="polite">
            {/* Animated Strands Background */}
            <div className="absolute inset-0 pointer-events-none opacity-90">
              <Suspense fallback={null}>
                <Strands
                  colors={["#F43F5E", "#10B981", "#6366F1"]}
                  count={5}
                  speed={0.7}
                  amplitude={1.3}
                  waviness={1.4}
                  thickness={0.8}
                  glow={3.0}
                  taper={2.8}
                  spread={1.1}
                  intensity={0.85}
                  saturation={1.5}
                  scale={1.5}
                />
              </Suspense>
            </div>

            <div className="relative z-10 space-y-1.5">
              <p className="text-sm font-semibold text-zinc-900 tracking-tight">Generating Grounding Guidance...</p>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">Take a slow breath — your compassionate response is being synthesized.</p>
            </div>
          </div>
        )}

        {triageError && !loading && (
          <div className="w-full max-w-xl p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs" role="alert">
            {triageError}
          </div>
        )}

        {/* Gemini Grounding Output */}
        {triageResult && !loading && (
          <div className="w-full max-w-xl bg-white border border-zinc-200 rounded-2xl p-5 shadow-xl space-y-4" aria-live="polite">
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
              <h3 className="font-semibold text-zinc-900 text-xs uppercase tracking-wider">Grounding Script</h3>
              <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                triageResult.risk_level === 'HIGH_CRISIS' ? 'bg-rose-600 text-white border border-rose-700' :
                triageResult.risk_level === 'MODERATE' ? 'bg-amber-600 text-white border border-amber-700' :
                'bg-emerald-600 text-white border border-emerald-700'
              }`}>
                {triageResult.risk_level}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200/80 text-zinc-900 text-xs md:text-sm leading-relaxed">
              "{triageResult.user_grounding_script}"
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {/* TTS Controls & Voice Picker */}
              <div className="flex flex-col gap-2 bg-zinc-50 border border-zinc-200/80 p-3 rounded-xl">
                <div className="flex items-center gap-3">
                  <button
                    onClick={toggleAudio}
                    className="w-8 h-8 rounded-lg bg-zinc-200 hover:bg-zinc-300 text-zinc-800 flex items-center justify-center transition shrink-0 border border-zinc-300"
                  >
                    {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-zinc-900 uppercase tracking-wider">
                      {isPlayingAudio ? 'Speaking...' : 'Audio Grounding'}
                    </div>
                    <p className="text-[11px] text-zinc-500">Sentence breathing cadence</p>
                  </div>
                </div>
              </div>

              {/* Caregiver Alert Confirmation */}
              <div className="flex items-center gap-3 bg-zinc-50 border border-zinc-200/80 p-3 rounded-xl">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-zinc-900 uppercase tracking-wider">Caregiver Alerted</div>
                  <p className="text-[11px] text-zinc-500">Dispatched via BridgeWay engine</p>
                </div>
              </div>
            </div>

            {alertSuccess && user.caregiver_email && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>Caregiver notified — your alert is on their dashboard.</span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Settings Modal (Caregiver & Voice Customization) */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-zinc-900/30 backdrop-blur-sm flex items-center justify-center p-4" role="presentation">
          <div
            ref={settingsModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-6 shadow-2xl relative space-y-4"
          >
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="settings-modal-title" className="text-sm font-semibold text-zinc-900">Application Settings</h3>
                  <p className="text-zinc-500 text-xs">Caregiver alerts & voice customization</p>
                </div>
              </div>

              {user.caregiver_email && (
                <button
                  type="button"
                  onClick={closeSettingsModal}
                  aria-label="Close settings"
                  className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 transition text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Modal Navigation Tabs */}
            <div className="grid grid-cols-2 p-1 bg-zinc-100 rounded-xl border border-zinc-200/80">
              <button
                type="button"
                onClick={() => setActiveSettingsTab('caregiver')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition ${
                  activeSettingsTab === 'caregiver'
                    ? 'bg-white text-zinc-900 shadow-sm border border-zinc-200'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Caregiver</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSettingsTab('voice')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition ${
                  activeSettingsTab === 'voice'
                    ? 'bg-white text-zinc-900 shadow-sm border border-zinc-200'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Voice & Audio</span>
              </button>
            </div>

            {/* TAB 1: Caregiver Settings */}
            {activeSettingsTab === 'caregiver' && (
              <form onSubmit={handleSaveCaregiver} className="space-y-3.5 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                    Caregiver's Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Caregiver name"
                    value={caregiverName}
                    onChange={(e) => setCaregiverName(e.target.value)}
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-xs focus:outline-none focus:border-zinc-400 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                    Caregiver's Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="caregiver@domain.com"
                    value={caregiverEmail}
                    onChange={(e) => setCaregiverEmail(e.target.value)}
                    className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 text-xs focus:outline-none focus:border-zinc-400 focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200/80">
                  {user.caregiver_email && (
                    <button
                      type="button"
                      onClick={closeSettingsModal}
                  aria-label="Close settings"
                      className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-xs font-medium transition"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={configSaving}
                    className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs transition border border-zinc-700 shadow-sm"
                  >
                    {configSaving ? 'Saving...' : 'Save Caregiver'}
                  </button>
                </div>
              </form>
            )}

            {/* TAB 2: Voice & Audio Customization */}
            {activeSettingsTab === 'voice' && (
              <div className="space-y-4 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                    Voice Engine Selector
                  </label>
                  <select
                    value={selectedVoiceURI}
                    onChange={(e) => handleVoiceChange(e.target.value)}
                    className="w-full bg-zinc-50 border border-zinc-200 text-zinc-900 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-zinc-400 truncate"
                  >
                    {availableVoices.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">
                    Select a high-definition or Neural voice installed on your system for the most natural human sound.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900">Test Voice Sample</div>
                    <div className="text-[11px] text-zinc-500">Play a sample sentence with selected voice</div>
                  </div>

                  <button
                    type="button"
                    onClick={handleTestVoiceToggle}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition border ${
                      isPlayingAudio
                        ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100 shadow-sm'
                        : 'bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-800'
                    }`}
                  >
                    {isPlayingAudio ? (
                      <>
                        <Pause className="w-3 h-3 text-rose-600 animate-pulse" />
                        <span>Pause Sample</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 text-zinc-600" />
                        <span>Test Voice</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200/80">
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(false)}
                    aria-label="Close settings"
                    className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 font-semibold text-white text-xs transition border border-zinc-700 shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
