import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, ShieldAlert, Heart, Settings, Send, CheckCircle2, AlertCircle, HeartPulse, UserX, UserCheck, Play, Pause, Zap, History, X, Clock, RefreshCw, Volume2 } from 'lucide-react';
import { API_BASE_URL } from '../config';
import Strands from './Strands';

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

  const [showRecentAlerts, setShowRecentAlerts] = useState(false);
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);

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
      const voices = synthRef.current?.getVoices() || [];
      const englishVoices = voices.filter((v) => v.lang.startsWith('en'));
      const voiceList = englishVoices.length ? englishVoices : voices;
      setAvailableVoices(voiceList);

      const premiumKeywords = [
        'Natural',
        'Neural',
        'Enhanced',
        'Premium',
        'Google US English',
        'Samantha',
        'Ava',
        'Zoe',
        'Serena',
        'Victoria',
        'Karen',
        'Microsoft Aria',
        'Microsoft Jenny',
      ];

      let best = null;
      for (const kw of premiumKeywords) {
        best = voiceList.find((v) => v.name.includes(kw));
        if (best) break;
      }

      const choice = best || voiceList.find((v) => v.localService) || voiceList[0];
      if (choice) {
        preferredVoiceRef.current = choice;
        setSelectedVoiceURI(choice.voiceURI);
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
      const res = await fetch(`${API_BASE_URL}/api/v1/user/configure-caregiver?user_email=${encodeURIComponent(user.email)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  const fetchRecentAlerts = useCallback(async () => {
    setAlertsLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/user/alerts?user_email=${encodeURIComponent(user.email)}`
      );
      if (!res.ok) throw new Error('Failed to load alerts');
      const data = await res.json();
      setRecentAlerts(data);
    } catch (err) {
      console.error('Fetch recent alerts error:', err);
    } finally {
      setAlertsLoading(false);
    }
  }, [user.email]);

  const openRecentAlerts = () => {
    setShowRecentAlerts(true);
    fetchRecentAlerts();
  };

  const formatAlertTime = (timestamp) => {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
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
      const res = await fetch(`${API_BASE_URL}/api/v1/user/triage?user_email=${encodeURIComponent(user.email)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_text: textToSubmit })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Triage failed');

      setTriageResult(data);
      setAlertSuccess(Boolean(user.caregiver_email));
      speakGroundingScript(data.user_grounding_script);
      if (showRecentAlerts) {
        fetchRecentAlerts();
      }
    } catch (err) {
      console.error('Crisis trigger error:', err);
      setTriageError(err.message || 'Could not reach grounding support. Please try again.');
    } finally {
      setLoading(false);
      setActiveTrigger(null);
    }
  };

  // Speak script via SpeechSynthesis with natural human breathing pauses between sentences
  const speakGroundingScript = (text) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);

    // Split text into individual natural sentences
    const sentences = text
      .replace(/—/g, ', ')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!sentences.length) return;

    setIsPlayingAudio(true);

    let index = 0;
    const speakNextSentence = () => {
      if (index >= sentences.length) {
        setIsPlayingAudio(false);
        return;
      }

      const sentence = sentences[index];
      const utterance = new SpeechSynthesisUtterance(sentence);

      if (preferredVoiceRef.current) {
        utterance.voice = preferredVoiceRef.current;
      }

      utterance.rate = 0.94; // Conversational human pace
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      utterance.onend = () => {
        index++;
        // Human breathing pause (320ms) between sentences
        speechTimeoutRef.current = setTimeout(speakNextSentence, 320);
      };

      utterance.onerror = () => {
        setIsPlayingAudio(false);
      };

      synthRef.current.speak(utterance);
    };

    speakNextSentence();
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

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 selection:bg-zinc-200">
      
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-30 px-4 md:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/bridgeway-logo.png"
            alt="BridgeWay Logo"
            className="w-8 h-8 rounded-lg border border-zinc-200 object-cover"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-zinc-900 text-sm">BridgeWay Recovery Portal</h2>
              <span className="px-2 py-0.5 rounded bg-zinc-200 text-zinc-600 border border-zinc-300/60 text-[10px] font-medium uppercase tracking-wider">
                User
              </span>
            </div>
            <p className="text-zinc-500 text-[11px]">
              {user.name || user.email}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openRecentAlerts}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 text-xs font-medium transition"
          >
            <History className="w-3.5 h-3.5 text-zinc-500" />
            <span className="hidden sm:inline">Recent Alerts</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 text-xs font-medium transition relative"
            title="Settings"
          >
            <Settings className="w-3.5 h-3.5 text-zinc-500" />
            <span className="hidden sm:inline">Settings</span>
            {!user.caregiver_email && (
              <span className="w-2 h-2 rounded-full bg-amber-500 absolute -top-0.5 -right-0.5 animate-pulse" />
            )}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 text-xs font-medium border border-zinc-200 transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 flex flex-col justify-center items-center space-y-7">
        
        {/* Caregiver Setup Banner if unconfigured */}
        {!user.caregiver_email && (
          <div className="w-full p-3 rounded-xl bg-white border border-zinc-200 flex items-center justify-between text-zinc-700 text-xs">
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
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Instant Recovery Grounding
            </h1>
            <p className="text-zinc-600 text-xs md:text-sm dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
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
              className={`w-36 h-36 md:w-44 md:h-44 rounded-full bg-white hover:bg-zinc-100 border-2 dark:bg-zinc-900 dark:hover:bg-zinc-800/90 transition-all transform active:scale-95 cursor-pointer group flex flex-col items-center justify-center gap-2 text-zinc-100 shadow-xl ${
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

              <span className="font-semibold text-xs md:text-sm uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                {isListening
                  ? 'LISTENING...'
                  : loading && activeTrigger === 'crisis'
                  ? "WE'RE WITH YOU..."
                  : 'CRISIS ALERT'}
              </span>
              <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
                {isListening ? 'Release or Tap to send' : 'Tap or Hold to Talk'}
              </span>
            </button>
          </div>

          {/* Live Voice Recording & Real-time Text Card (Active when listening) */}
          {isListening && (
            <div className="w-full max-w-lg bg-white border border-rose-300/60 dark:bg-zinc-900 dark:border-rose-800/60 rounded-2xl p-4 shadow-xl space-y-3 text-left animate-subtle-pulse">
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
              <div className="p-3 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-900 text-xs md:text-sm leading-relaxed min-h-[50px] flex items-center dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-100">
                {inputText ? (
                  <span className="text-zinc-100 font-medium">"{inputText}"</span>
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
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-xs font-medium transition"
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
          <div className="w-full max-w-lg bg-white/90 border border-zinc-200 dark:bg-zinc-900/90 dark:border-zinc-800 rounded-xl p-2 flex items-center gap-2 shadow-sm">
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`p-2 rounded-lg transition ${
                isListening
                  ? 'bg-rose-950 border border-rose-800 text-rose-300'
                  : 'bg-zinc-200 hover:bg-zinc-300 text-zinc-600 hover:text-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200'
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
              className="flex-1 bg-transparent text-zinc-900 placeholder-zinc-400 dark:text-zinc-100 dark:placeholder-zinc-500 text-xs focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && !loading && triggerCrisis(null, 'text')}
            />

            <button
              onClick={() => triggerCrisis(null, 'text')}
              disabled={loading || (!inputText && !isListening)}
              className="p-2 rounded-lg bg-zinc-200 hover:bg-zinc-300 disabled:opacity-40 text-zinc-800 border border-zinc-300/60 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-200 dark:border-zinc-700/60 transition"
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
                        ? 'bg-zinc-200 border-rose-400/60 text-zinc-900 dark:bg-zinc-800 dark:border-rose-500/40 dark:text-zinc-100'
                        : 'bg-white/90 hover:bg-zinc-100 border-zinc-200 text-zinc-700 dark:bg-zinc-900/80 dark:hover:bg-zinc-800 dark:border-zinc-800 dark:text-zinc-300 disabled:opacity-50 disabled:cursor-not-allowed'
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
          <div className="w-full max-w-xl bg-white/80 border border-zinc-200 dark:bg-zinc-900/80 dark:border-zinc-800 rounded-2xl p-7 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center text-center min-h-[170px] backdrop-blur-md">
            {/* Animated Strands Background */}
            <div className="absolute inset-0 pointer-events-none opacity-90">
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
            </div>

            <div className="relative z-10 space-y-1.5">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">Generating Grounding Guidance...</p>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">Take a slow breath — your compassionate response is being synthesized.</p>
            </div>
          </div>
        )}

        {triageError && !loading && (
          <div className="w-full max-w-xl p-4 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs">
            {triageError}
          </div>
        )}

        {/* Gemini Grounding Output */}
        {triageResult && !loading && (
          <div className="w-full max-w-xl bg-white border border-zinc-200 rounded-2xl p-5 shadow-xl space-y-4">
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
                    className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white flex items-center justify-center transition shrink-0 border border-zinc-800"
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
        <div className="fixed inset-0 z-50 bg-zinc-900/30 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl p-6 shadow-2xl relative space-y-4">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">Application Settings</h3>
                  <p className="text-zinc-500 text-xs">Caregiver alerts & voice customization</p>
                </div>
              </div>

              {user.caregiver_email && (
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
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
                      onClick={() => setShowSettingsModal(false)}
                      className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 text-xs font-medium transition"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={configSaving}
                    className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs transition border border-zinc-800 shadow-sm"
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
                    className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 font-semibold text-white text-xs transition border border-zinc-800 shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Recent Alerts Panel */}
      {showRecentAlerts && (
        <div className="fixed inset-0 z-50 bg-zinc-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[85vh] bg-white border border-zinc-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/80">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Recent Alerts</h3>
                <p className="text-zinc-500 text-xs mt-0.5">Your past crisis triage history</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchRecentAlerts}
                  disabled={alertsLoading}
                  className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 transition disabled:opacity-50"
                  title="Refresh"
                >
                  <RefreshCw className={`w-4 h-4 ${alertsLoading ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowRecentAlerts(false)}
                  className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {alertsLoading && recentAlerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-7 h-7 border-2 border-rose-500/30 border-t-rose-400 rounded-full animate-spin" />
                  <p className="text-xs text-zinc-500">Loading your alerts...</p>
                </div>
              ) : recentAlerts.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <History className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-zinc-800">No alerts found</p>
                  <p className="text-xs text-zinc-500 mt-1">Your crisis history will appear here after using triage.</p>
                </div>
              ) : (
                recentAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-zinc-500 text-[11px]">
                        <Clock className="w-3 h-3" />
                        <span>{formatAlertTime(alert.timestamp)}</span>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shrink-0 shadow-sm ${
                        alert.risk_level === 'HIGH_CRISIS'
                          ? 'bg-rose-600 text-white border border-rose-700'
                          : alert.risk_level === 'MODERATE'
                          ? 'bg-amber-600 text-white border border-amber-700'
                          : 'bg-emerald-600 text-white border border-emerald-700'
                      }`}>
                        {alert.risk_level}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-700 italic leading-relaxed">
                      &ldquo;{alert.input_text}&rdquo;
                    </p>
                    {alert.user_grounding_script && (
                      <p className="text-xs text-zinc-800 font-medium leading-relaxed border-t border-zinc-200/80 pt-2">
                        {alert.user_grounding_script}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
