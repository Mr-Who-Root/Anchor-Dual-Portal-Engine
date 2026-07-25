import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, ShieldAlert, Heart, Settings, Send, CheckCircle2, AlertCircle, HeartPulse, UserX, UserCheck, Play, Pause, Zap } from 'lucide-react';
import { API_BASE_URL } from '../config';

export default function UserPortal({ user, onUpdateUser, onLogout, onSwitchRole }) {
  const [showConfigModal, setShowConfigModal] = useState(
    !user.caregiver_email || !user.caregiver_name
  );

  const [caregiverName, setCaregiverName] = useState(user.caregiver_name || '');
  const [caregiverEmail, setCaregiverEmail] = useState(user.caregiver_email || '');
  const [configSaving, setConfigSaving] = useState(false);

  // Crisis Triage State
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [triageResult, setTriageResult] = useState(null);
  const [alertSuccess, setAlertSuccess] = useState(false);

  // Audio / Speech Synthesis State
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const synthRef = useRef(window.speechSynthesis);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';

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

  const toggleSpeechRecognition = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. You can type your distress statement below.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setInputText('');
      recognitionRef.current.start();
      setIsListening(true);
    }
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
        setShowConfigModal(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setConfigSaving(false);
    }
  };

  // Process Crisis Trigger (Zero-Typing or Voice)
  const triggerCrisis = async (customText = null) => {
    const textToSubmit = customText || inputText || "Emergency: I feel an overwhelming urge and need immediate grounding help.";
    setLoading(true);
    setTriageResult(null);
    setAlertSuccess(false);

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/user/triage?user_email=${encodeURIComponent(user.email)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input_text: textToSubmit })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Triage failed');

      setTriageResult(data);
      setAlertSuccess(true);
      speakGroundingScript(data.user_grounding_script);
    } catch (err) {
      console.error('Crisis trigger error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Speak script via SpeechSynthesis (TTS)
  const speakGroundingScript = (text) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.88;
    utterance.pitch = 0.95;

    utterance.onstart = () => setIsPlayingAudio(true);
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);

    synthRef.current.speak(utterance);
  };

  const toggleAudio = () => {
    if (!triageResult) return;
    if (isPlayingAudio) {
      synthRef.current?.cancel();
      setIsPlayingAudio(false);
    } else {
      speakGroundingScript(triageResult.user_grounding_script);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col selection:bg-zinc-800">
      
      {/* Top Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/80 backdrop-blur-md sticky top-0 z-30 px-4 md:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700/60 flex items-center justify-center text-zinc-300">
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-zinc-100 text-sm">Anchor Recovery Portal</h2>
              <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60 text-[10px] font-medium uppercase tracking-wider">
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
            onClick={() => setShowConfigModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition"
          >
            <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">
              {user.caregiver_email ? `Caregiver: ${user.caregiver_name || user.caregiver_email}` : 'Setup Caregiver'}
            </span>
            <Settings className="w-3 h-3 text-zinc-500 ml-0.5" />
          </button>

          <button
            onClick={onSwitchRole}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition"
          >
            <Heart className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Switch to Caregiver</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-900 text-zinc-500 hover:text-zinc-300 text-xs font-medium border border-zinc-800/80 transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 flex flex-col justify-center items-center space-y-7">
        
        {/* Caregiver Setup Banner if unconfigured */}
        {!user.caregiver_email && (
          <div className="w-full p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between text-zinc-300 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0" />
              <span>Caregiver setup required: Configure caregiver details for direct crisis notifications.</span>
            </div>
            <button
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium text-xs border border-zinc-700 shrink-0 transition"
            >
              Configure
            </button>
          </div>
        )}

        {/* Emergency Voice Hub */}
        <div className="w-full flex flex-col items-center text-center space-y-6">
          <div className="space-y-1.5">
            <span className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-medium uppercase tracking-wider inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              Zero-Typing Crisis Triage
            </span>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-zinc-100">
              Instant Recovery Grounding
            </h1>
            <p className="text-zinc-400 text-xs md:text-sm max-w-md mx-auto leading-relaxed">
              Tap the crisis button or record your distress statement to receive immediate grounding guidance.
            </p>
          </div>

          {/* Minimalist Crisis Button */}
          <div className="relative my-2">
            <button
              onClick={() => triggerCrisis()}
              disabled={loading}
              className={`w-36 h-36 md:w-44 md:h-44 rounded-full bg-zinc-900 hover:bg-zinc-800/90 border-2 border-rose-600/40 hover:border-rose-500 shadow-xl flex flex-col items-center justify-center gap-2 text-zinc-100 transition-all transform active:scale-95 cursor-pointer group ${
                loading ? 'opacity-70 animate-subtle-pulse' : ''
              }`}
            >
              <div className="p-3 rounded-full bg-rose-500/10 border border-rose-500/20 group-hover:bg-rose-500/20 transition">
                <Mic className="w-7 h-7 text-rose-400" />
              </div>
              <span className="font-semibold text-xs md:text-sm uppercase tracking-wider text-zinc-200">
                {loading ? 'Processing...' : 'CRISIS ALERT'}
              </span>
              <span className="text-[10px] text-zinc-500 uppercase tracking-wider">
                Tap for Triage
              </span>
            </button>
          </div>

          {/* Speech-to-Text Input Bar */}
          <div className="w-full max-w-lg bg-zinc-900/90 border border-zinc-800 rounded-xl p-2 flex items-center gap-2 shadow-sm">
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`p-2 rounded-lg transition ${
                isListening
                  ? 'bg-rose-950 border border-rose-800 text-rose-300'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200'
              }`}
              title={isListening ? 'Listening...' : 'Tap for voice input'}
            >
              {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>

            <input
              type="text"
              placeholder={isListening ? "Listening to your voice..." : "Or type what you are experiencing..."}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 bg-transparent text-zinc-100 placeholder-zinc-500 text-xs focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && triggerCrisis()}
            />

            <button
              onClick={() => triggerCrisis()}
              disabled={loading || (!inputText && !isListening)}
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 border border-zinc-700/60 transition"
              title="Submit Statement"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Triggers */}
          <div className="w-full max-w-lg">
            <div className="text-[10px] font-medium text-zinc-500 mb-2 uppercase tracking-wider text-left flex items-center gap-1">
              <Zap className="w-3 h-3 text-zinc-500" />
              <span>Rapid Distress Triggers:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() => triggerCrisis("I feel an overwhelming urge to relapse right now, I am extremely panicked.")}
                className="p-2.5 text-left rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition flex items-center gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>Overwhelming Urge</span>
              </button>

              <button
                onClick={() => triggerCrisis("I am experiencing severe physical anxiety, tremors, and racing panic.")}
                className="p-2.5 text-left rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition flex items-center gap-2"
              >
                <HeartPulse className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>Panic & Tremors</span>
              </button>

              <button
                onClick={() => triggerCrisis("I am feeling deeply isolated, vulnerable, and need emotional support.")}
                className="p-2.5 text-left rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition flex items-center gap-2"
              >
                <UserX className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span>Isolation Distress</span>
              </button>
            </div>
          </div>
        </div>

        {/* Gemini Grounding Output */}
        {triageResult && (
          <div className="w-full max-w-xl bg-zinc-900 border border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
              <h3 className="font-semibold text-zinc-200 text-xs uppercase tracking-wider">Grounding Script</h3>
              <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${
                triageResult.risk_level === 'HIGH_CRISIS' ? 'bg-rose-950/60 text-rose-300 border border-rose-800/80' :
                triageResult.risk_level === 'MODERATE' ? 'bg-amber-950/60 text-amber-300 border border-amber-800/80' :
                'bg-zinc-800 text-zinc-300 border border-zinc-700'
              }`}>
                {triageResult.risk_level}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/80 text-zinc-200 text-xs md:text-sm leading-relaxed">
              "{triageResult.user_grounding_script}"
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {/* TTS Controls */}
              <div className="flex items-center gap-3 bg-zinc-950 border border-zinc-800/80 p-3 rounded-xl">
                <button
                  onClick={toggleAudio}
                  className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 flex items-center justify-center transition shrink-0 border border-zinc-700/60"
                >
                  {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <div>
                  <div className="text-xs font-medium text-zinc-200 uppercase tracking-wider">
                    {isPlayingAudio ? 'Speaking...' : 'Audio Grounding'}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {isPlayingAudio ? 'Focus on breath' : 'Tap to listen'}
                  </div>
                </div>
              </div>

              {/* Breathing Helper */}
              <div className="flex items-center gap-3 bg-zinc-950 border border-zinc-800/80 p-3 rounded-xl">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></div>
                <div className="text-left">
                  <div className="text-xs font-medium text-zinc-200 uppercase tracking-wider">
                    Paced Breathing
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Inhale (4s) • Hold (4s) • Exhale (4s)
                  </div>
                </div>
              </div>
            </div>

            {/* Alert Confirmation */}
            {alertSuccess && (
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between text-zinc-400 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Alert dispatched to caregiver notification feed.</span>
                </div>
                <span className="text-[10px] uppercase font-medium text-zinc-500 tracking-wider">Sent</span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Caregiver Configuration Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-zinc-800 border border-zinc-700/60 text-zinc-300">
                <Heart className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Configure Caregiver</h3>
                <p className="text-zinc-500 text-xs">Caregiver contact for crisis alerts</p>
              </div>
            </div>

            <form onSubmit={handleSaveCaregiver} className="space-y-3.5 mt-4">
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider mb-1">
                  Caregiver's Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Caregiver name"
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 placeholder-zinc-600 text-xs focus:outline-none focus:border-zinc-700"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider mb-1">
                  Caregiver's Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="caregiver@domain.com"
                  value={caregiverEmail}
                  onChange={(e) => setCaregiverEmail(e.target.value)}
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 placeholder-zinc-600 text-xs focus:outline-none focus:border-zinc-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800/80">
                {user.caregiver_email && (
                  <button
                    type="button"
                    onClick={() => setShowConfigModal(false)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:bg-zinc-700 text-xs font-medium transition"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={configSaving}
                  className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80 font-medium text-zinc-100 text-xs transition"
                >
                  {configSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
