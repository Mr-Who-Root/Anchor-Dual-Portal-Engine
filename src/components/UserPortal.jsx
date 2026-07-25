import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2, VolumeX, ShieldAlert, Heart, Settings, Send, CheckCircle2, Sparkles, AlertTriangle, RefreshCw, UserCheck, Play, Pause } from 'lucide-react';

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
      alert('Speech recognition is not supported in this browser. You can type your distress prompt below.');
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
      const res = await fetch(`/api/v1/user/configure-caregiver?user_email=${encodeURIComponent(user.email)}`, {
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
      const res = await fetch(`/api/v1/user/triage?user_email=${encodeURIComponent(user.email)}`, {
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
    synthRef.current.cancel(); // Stop any ongoing speech

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.88; // Slower, calmer pitch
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative overflow-hidden selection:bg-indigo-500 selection:text-white">
      {/* Dark Indigo Recovery Background Elements */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-indigo-950/40 rounded-full blur-[140px] pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-blue-950/30 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Navigation Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-xl sticky top-0 z-30 px-4 md:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-400 font-bold shadow-lg shadow-indigo-600/20">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-100 tracking-tight text-base md:text-lg">Anchor Recovery Portal</h2>
              <span className="px-2 py-0.5 rounded-full bg-indigo-900/60 text-indigo-300 border border-indigo-700/50 text-[11px] font-semibold uppercase tracking-wider">
                User Mode
              </span>
            </div>
            <p className="text-slate-400 text-xs flex items-center gap-1.5 mt-0.5">
              <span>Logged in as: <strong>{user.name || user.email}</strong></span>
            </p>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Caregiver Config Pill */}
          <button
            onClick={() => setShowConfigModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 text-slate-300 text-xs font-medium transition"
            title="Configure Caregiver"
          >
            <UserCheck className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">
              {user.caregiver_email ? `Caregiver: ${user.caregiver_name || user.caregiver_email}` : 'Setup Caregiver'}
            </span>
            <Settings className="w-3.5 h-3.5 text-slate-400 ml-1" />
          </button>

          <button
            onClick={onSwitchRole}
            className="px-3 py-1.5 rounded-xl bg-teal-950/60 border border-teal-800/60 hover:bg-teal-900/60 text-teal-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Heart className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">Switch to Caregiver Portal</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/60 text-slate-400 hover:text-slate-200 text-xs font-medium transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 flex flex-col justify-center items-center z-10 space-y-8">
        
        {/* Caregiver Config Alert Banner (If not set up) */}
        {!user.caregiver_email && (
          <div className="w-full p-4 rounded-2xl bg-amber-950/50 border border-amber-800/60 flex items-center justify-between text-amber-200 text-xs md:text-sm">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
              <span><strong>Caregiver setup needed:</strong> Please add your caregiver's email so crisis alerts reach them instantly.</span>
            </div>
            <button
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs shrink-0 transition"
            >
              Configure Now
            </button>
          </div>
        )}

        {/* Emergency Zero-Typing Voice Hub */}
        <div className="w-full flex flex-col items-center text-center space-y-6">
          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-rose-950/80 border border-rose-800/60 text-rose-300 text-xs font-bold uppercase tracking-widest inline-flex items-center gap-1.5 shadow-lg shadow-rose-950/50">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              Zero-Typing Voice Engine
            </span>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white">
              Instant Recovery Grounding
            </h1>
            <p className="text-slate-400 text-sm md:text-base max-w-lg mx-auto">
              Tap the giant crisis button or speak your distress phrase to receive an immediate calming grounding audio and notify your caregiver.
            </p>
          </div>

          {/* Giant Crisis Mic Button */}
          <div className="relative my-4">
            {/* Pulsing Ripple Rings */}
            <div className={`absolute inset-0 rounded-full bg-rose-600/30 filter blur-xl transition-all duration-500 ${
              isListening || loading ? 'animate-ping opacity-75' : 'animate-pulse-slow'
            }`}></div>

            <button
              onClick={() => triggerCrisis()}
              disabled={loading}
              className={`relative w-44 h-44 md:w-52 md:h-52 rounded-full bg-gradient-to-tr from-rose-700 via-rose-600 to-rose-500 hover:from-rose-600 hover:to-rose-400 border-4 border-rose-400/40 shadow-2xl flex flex-col items-center justify-center gap-2 text-white transition-all transform hover:scale-105 active:scale-95 group cursor-pointer ${
                loading ? 'opacity-80 animate-pulse' : ''
              }`}
            >
              <div className="p-3.5 rounded-full bg-white/20 backdrop-blur-md group-hover:scale-110 transition duration-300">
                <Mic className="w-10 h-10 text-white" />
              </div>
              <span className="font-extrabold text-lg md:text-xl tracking-wide uppercase">
                {loading ? 'Grounding...' : 'ONE-TAP CRISIS'}
              </span>
              <span className="text-[11px] font-medium text-rose-100/80">
                Tap for Instant Triage
              </span>
            </button>
          </div>

          {/* Live Mic Speech-to-Text Bar */}
          <div className="w-full max-w-xl bg-slate-900/90 border border-slate-800/80 rounded-2xl p-3 md:p-4 flex items-center gap-3 shadow-xl">
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              className={`p-3 rounded-xl transition-all flex items-center justify-center ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
              title={isListening ? 'Listening... Tap to stop' : 'Tap to use voice input'}
            >
              {isListening ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            <input
              type="text"
              placeholder={isListening ? "Listening to your voice..." : "Or type what you are experiencing..."}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 bg-transparent border-none text-slate-100 placeholder-slate-500 text-sm focus:outline-none"
              onKeyDown={(e) => e.key === 'Enter' && triggerCrisis()}
            />

            <button
              onClick={() => triggerCrisis()}
              disabled={loading || (!inputText && !isListening)}
              className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition flex items-center justify-center"
              title="Send Crisis Statement"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Preset Quick Panic Triggers */}
          <div className="w-full max-w-xl">
            <div className="text-xs font-semibold text-slate-400 mb-2 uppercase tracking-wider text-left">
              ⚡ Rapid One-Tap Panic Triggers:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() => triggerCrisis("I feel an overwhelming urge to relapse right now, I am extremely panicked.")}
                className="p-2.5 text-left rounded-xl bg-slate-900/70 hover:bg-indigo-950/70 border border-slate-800/80 hover:border-indigo-700/60 text-slate-300 hover:text-indigo-200 text-xs font-medium transition"
              >
                🚨 Overwhelming Urge / Relapse Risk
              </button>

              <button
                onClick={() => triggerCrisis("I am experiencing severe physical anxiety, tremors, and racing panic.")}
                className="p-2.5 text-left rounded-xl bg-slate-900/70 hover:bg-indigo-950/70 border border-slate-800/80 hover:border-indigo-700/60 text-slate-300 hover:text-indigo-200 text-xs font-medium transition"
              >
                🫀 Severe Tremors & Panic Attack
              </button>

              <button
                onClick={() => triggerCrisis("I am feeling deeply isolated, vulnerable, and need emotional support.")}
                className="p-2.5 text-left rounded-xl bg-slate-900/70 hover:bg-indigo-950/70 border border-slate-800/80 hover:border-indigo-700/60 text-slate-300 hover:text-indigo-200 text-xs font-medium transition"
              >
                🌧️ Isolation & Emotional Crisis
              </button>
            </div>
          </div>
        </div>

        {/* Gemini Grounding Output & Audio Player */}
        {triageResult && (
          <div className="w-full max-w-2xl bg-gradient-to-b from-indigo-950/80 to-slate-900/90 border border-indigo-700/60 rounded-3xl p-6 md:p-8 shadow-2xl space-y-6 relative overflow-hidden animate-fade-in">
            {/* Top Risk & Dispatch Badge */}
            <div className="flex items-center justify-between border-b border-indigo-800/50 pb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-slate-100 text-base md:text-lg">Grounding Script</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                  triageResult.risk_level === 'HIGH_CRISIS' ? 'bg-rose-900/80 border border-rose-700 text-rose-200' :
                  triageResult.risk_level === 'MODERATE' ? 'bg-amber-900/80 border border-amber-700 text-amber-200' :
                  'bg-teal-900/80 border border-teal-700 text-teal-200'
                }`}>
                  {triageResult.risk_level}
                </span>
              </div>
            </div>

            {/* Grounding Script Text */}
            <div className="p-4 rounded-2xl bg-indigo-950/60 border border-indigo-800/40 text-slate-100 text-base md:text-lg leading-relaxed font-medium">
              "{triageResult.user_grounding_script}"
            </div>

            {/* Audio Grounding TTS & Breathing Guide */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center pt-2">
              {/* Speech Controls */}
              <div className="flex items-center gap-3 bg-slate-950/60 border border-indigo-900/60 p-4 rounded-2xl">
                <button
                  onClick={toggleAudio}
                  className="w-12 h-12 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30 transition shrink-0"
                >
                  {isPlayingAudio ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                </button>
                <div>
                  <div className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                    {isPlayingAudio ? 'Speaking Grounding Script...' : 'Listen Grounding Audio'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {isPlayingAudio ? 'Relax and breathe gently' : 'Tap play to speak aloud'}
                  </div>
                </div>
              </div>

              {/* Visual Breathing Indicator */}
              <div className="flex items-center justify-center gap-3 bg-slate-950/60 border border-indigo-900/60 p-4 rounded-2xl">
                <div className="relative w-8 h-8 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-teal-500/40 animate-breathe"></div>
                  <div className="w-4 h-4 rounded-full bg-teal-400"></div>
                </div>
                <div className="text-left">
                  <div className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                    Paced Breathing
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Inhale (4s) • Hold (4s) • Exhale (4s)
                  </div>
                </div>
              </div>
            </div>

            {/* Caregiver Alert Dispatch Confirmation */}
            {alertSuccess && (
              <div className="p-3.5 rounded-2xl bg-teal-950/50 border border-teal-800/60 flex items-center justify-between text-teal-200 text-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>
                    Crisis alert dispatched to <strong>{user.caregiver_name || user.caregiver_email || "Caregiver"}</strong>'s feed.
                  </span>
                </div>
                <span className="text-[10px] uppercase font-bold text-teal-400 tracking-wider">Dispatched</span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Caregiver Configuration Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-2xl bg-teal-950 border border-teal-800 text-teal-400">
                <Heart className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-white">Setup Caregiver</h3>
                <p className="text-slate-400 text-xs">Specify who receives your real-time crisis alerts</p>
              </div>
            </div>

            <form onSubmit={handleSaveCaregiver} className="space-y-4 mt-6">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Caregiver's Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sarah Rivera"
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Caregiver's Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="caregiver@anchor.org"
                  value={caregiverEmail}
                  onChange={(e) => setCaregiverEmail(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
                {user.caregiver_email && (
                  <button
                    type="button"
                    onClick={() => setShowConfigModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-medium transition"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={configSaving}
                  className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 font-bold text-white text-xs shadow-lg shadow-teal-600/30 transition flex items-center gap-2"
                >
                  {configSaving ? 'Saving...' : 'Save Caregiver Config'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
