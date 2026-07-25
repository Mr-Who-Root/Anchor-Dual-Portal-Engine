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

  // Web Speech Recognition setup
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative selection:bg-slate-700">
      {/* Navigation Header */}
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-30 px-4 md:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-950 border border-indigo-800/80 flex items-center justify-center text-indigo-400 font-bold">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-100 text-base">Anchor Recovery Portal</h2>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-semibold uppercase tracking-wider">
                User
              </span>
            </div>
            <p className="text-slate-400 text-xs mt-0.5">
              User: <strong>{user.name || user.email}</strong>
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 md:gap-3">
          <button
            onClick={() => setShowConfigModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition"
          >
            <UserCheck className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">
              {user.caregiver_email ? `Caregiver: ${user.caregiver_name || user.caregiver_email}` : 'Setup Caregiver'}
            </span>
            <Settings className="w-3.5 h-3.5 text-slate-400 ml-1" />
          </button>

          <button
            onClick={onSwitchRole}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Heart className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">Switch to Caregiver</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 text-xs font-medium border border-slate-800 transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 flex flex-col justify-center items-center space-y-8">
        
        {/* Caregiver Setup Banner if unconfigured */}
        {!user.caregiver_email && (
          <div className="w-full p-3.5 rounded-xl bg-amber-950/40 border border-amber-800/60 flex items-center justify-between text-amber-200 text-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Caregiver setup required: Add caregiver details to enable direct crisis notifications.</span>
            </div>
            <button
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shrink-0 transition"
            >
              Configure
            </button>
          </div>
        )}

        {/* Emergency Voice Hub */}
        <div className="w-full flex flex-col items-center text-center space-y-6">
          <div className="space-y-1.5">
            <span className="px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500"></span>
              Zero-Typing Crisis Triage
            </span>
            <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-white">
              Instant Recovery Grounding
            </h1>
            <p className="text-slate-400 text-sm max-w-md mx-auto">
              Tap the crisis button or speak your distress statement to receive grounding guidance and alert your caregiver.
            </p>
          </div>

          {/* Crisis Button */}
          <div className="relative my-2">
            <button
              onClick={() => triggerCrisis()}
              disabled={loading}
              className={`w-40 h-40 md:w-48 md:h-48 rounded-full bg-rose-700 hover:bg-rose-600 border-4 border-rose-500/30 shadow-lg flex flex-col items-center justify-center gap-2 text-white transition-all transform active:scale-95 cursor-pointer ${
                loading ? 'opacity-75 animate-pulse' : ''
              }`}
            >
              <div className="p-3 rounded-full bg-white/10">
                <Mic className="w-8 h-8 text-white" />
              </div>
              <span className="font-bold text-base md:text-lg uppercase tracking-wider">
                {loading ? 'Processing...' : 'CRISIS ALERT'}
              </span>
              <span className="text-[10px] text-rose-200 uppercase tracking-widest">
                Tap for Triage
              </span>
            </button>
          </div>

          {/* Speech-to-Text Input Bar */}
          <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex items-center gap-2 shadow-sm">
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`p-2.5 rounded-lg transition ${
                isListening
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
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
              className="flex-1 bg-transparent text-slate-100 placeholder-slate-500 text-xs focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && triggerCrisis()}
            />

            <button
              onClick={() => triggerCrisis()}
              disabled={loading || (!inputText && !isListening)}
              className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 transition"
              title="Submit Statement"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Triggers (No emojis) */}
          <div className="w-full max-w-xl">
            <div className="text-[11px] font-semibold text-slate-400 mb-2 uppercase tracking-wider text-left flex items-center gap-1">
              <Zap className="w-3 h-3 text-slate-400" />
              <span>Rapid Distress Triggers:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() => triggerCrisis("I feel an overwhelming urge to relapse right now, I am extremely panicked.")}
                className="p-2.5 text-left rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-medium transition flex items-center gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Overwhelming Urge</span>
              </button>

              <button
                onClick={() => triggerCrisis("I am experiencing severe physical anxiety, tremors, and racing panic.")}
                className="p-2.5 text-left rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-medium transition flex items-center gap-2"
              >
                <HeartPulse className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Panic & Tremors</span>
              </button>

              <button
                onClick={() => triggerCrisis("I am feeling deeply isolated, vulnerable, and need emotional support.")}
                className="p-2.5 text-left rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-medium transition flex items-center gap-2"
              >
                <UserX className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span>Isolation Distress</span>
              </button>
            </div>
          </div>
        </div>

        {/* Gemini Grounding Output */}
        {triageResult && (
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-slate-100 text-sm uppercase tracking-wider">Grounding Script</h3>
              <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider ${
                triageResult.risk_level === 'HIGH_CRISIS' ? 'bg-rose-950 text-rose-300 border border-rose-800' :
                triageResult.risk_level === 'MODERATE' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                'bg-slate-800 text-slate-300 border border-slate-700'
              }`}>
                {triageResult.risk_level}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-200 text-sm leading-relaxed font-medium">
              "{triageResult.user_grounding_script}"
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center pt-1">
              {/* TTS Controls */}
              <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 p-3 rounded-xl">
                <button
                  onClick={toggleAudio}
                  className="w-10 h-10 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition shrink-0"
                >
                  {isPlayingAudio ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <div>
                  <div className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                    {isPlayingAudio ? 'Speaking Script...' : 'Audio Grounding'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isPlayingAudio ? 'Focus on breathing' : 'Tap play to listen'}
                  </div>
                </div>
              </div>

              {/* Breathing Helper */}
              <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 p-3 rounded-xl">
                <div className="w-3 h-3 rounded-full bg-teal-400 shrink-0"></div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-teal-300 uppercase tracking-wider">
                    Paced Breathing
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Inhale (4s) • Hold (4s) • Exhale (4s)
                  </div>
                </div>
              </div>
            </div>

            {/* Alert Confirmation */}
            {alertSuccess && (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-slate-300 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Alert recorded and dispatched to caregiver notification feed.</span>
                </div>
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Dispatched</span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Caregiver Configuration Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-teal-400">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Configure Caregiver</h3>
                <p className="text-slate-400 text-xs">Specify caregiver contact for direct notifications</p>
              </div>
            </div>

            <form onSubmit={handleSaveCaregiver} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Caregiver's Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Caregiver name"
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                  Caregiver's Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="caregiver@domain.com"
                  value={caregiverEmail}
                  onChange={(e) => setCaregiverEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 placeholder-slate-600 text-xs focus:outline-none focus:border-slate-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                {user.caregiver_email && (
                  <button
                    type="button"
                    onClick={() => setShowConfigModal(false)}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-medium transition"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={configSaving}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 font-semibold text-white text-xs transition"
                >
                  {configSaving ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
