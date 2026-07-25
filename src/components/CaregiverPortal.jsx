import React, { useState, useEffect, useRef } from 'react';
import { HeartHandshake, Mic, MicOff, AlertCircle, Copy, PhoneCall, Sparkles, Shield, Clock, Volume2, Check, RefreshCw, Send, Lock, User, ArrowLeft } from 'lucide-react';

export default function CaregiverPortal({ user, onLogout, onSwitchRole }) {
  const [alerts, setAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  // Caregiver Co-Pilot State
  const [situationText, setSituationText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState(null);
  const [copiedScript, setCopiedScript] = useState(false);

  // Web Speech Recognition for Caregiver Mic
  const recognitionRef = useRef(null);

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 4000); // Auto refresh alerts every 4 seconds
    return () => clearInterval(interval);
  }, [user.email]);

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
        setSituationText(transcript);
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

  const fetchAlerts = async () => {
    try {
      const res = await fetch(`/api/v1/caregiver/alerts?caregiver_email=${encodeURIComponent(user.email)}`);
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch (err) {
      console.error('Fetch alerts error:', err);
    }
  };

  const toggleMic = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. You can type your situation below.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setSituationText('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleCopilotSubmit = async (e) => {
    e?.preventDefault();
    if (!situationText) return;
    setCopilotLoading(true);
    setCopilotResult(null);
    setCopiedScript(false);

    try {
      const res = await fetch('/api/v1/caregiver/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ situation_description: situationText })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Co-Pilot request failed');
      setCopilotResult(data);
    } catch (err) {
      console.error('Co-pilot error:', err);
    } finally {
      setCopilotLoading(false);
    }
  };

  const copyToClipboard = (text, id = 'script') => {
    navigator.clipboard.writeText(text);
    if (id === 'copilot') {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } else {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col relative selection:bg-teal-500 selection:text-white">
      {/* Calming Teal & Slate Background Gradient */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-teal-950/30 rounded-full blur-[140px] pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-slate-900/40 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Header */}
      <header className="border-b border-teal-900/40 bg-slate-900/80 backdrop-blur-xl sticky top-0 z-30 px-4 md:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-600/30 border border-teal-500/40 flex items-center justify-center text-teal-400 font-bold shadow-lg shadow-teal-600/20">
            <HeartHandshake className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-100 tracking-tight text-base md:text-lg">Caregiver Co-Pilot Portal</h2>
              <span className="px-2 py-0.5 rounded-full bg-teal-950/80 text-teal-300 border border-teal-700/60 text-[11px] font-semibold uppercase tracking-wider">
                Caregiver Mode
              </span>
            </div>
            <p className="text-slate-400 text-xs flex items-center gap-1.5 mt-0.5">
              <span>Logged in as: <strong>{user.name || user.email}</strong></span>
            </p>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 md:gap-3">
          <button
            onClick={fetchAlerts}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 text-xs font-medium flex items-center gap-1 transition"
            title="Refresh Live Alert Feed"
          >
            <RefreshCw className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">Refresh Alerts</span>
          </button>

          <button
            onClick={onSwitchRole}
            className="px-3 py-1.5 rounded-xl bg-indigo-950/60 border border-indigo-800/60 hover:bg-indigo-900/60 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Switch to User Recovery</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-xl bg-slate-800/60 hover:bg-slate-700/60 text-slate-400 hover:text-slate-200 text-xs font-medium transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Grid Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 z-10">

        {/* TOP SECTION / LEFT COLUMN: Active Crisis Alerts Feed */}
        <section className="lg:col-span-6 space-y-6 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-950/80 border border-rose-800/60 text-rose-400">
                <AlertCircle className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white tracking-tight">Active Crisis Feed</h2>
                <p className="text-slate-400 text-xs">Real-time alerts triggered by your linked recovery user</p>
              </div>
            </div>

            <span className="px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-xs font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              Live Feed ({alerts.length})
            </span>
          </div>

          {/* Alert Cards Container */}
          <div className="space-y-4 flex-1 overflow-y-auto max-h-[650px] pr-1">
            {alerts.length === 0 ? (
              <div className="p-8 text-center bg-slate-900/50 border border-slate-800/80 rounded-3xl text-slate-400 space-y-2">
                <Shield className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-medium">No recent crisis alerts.</p>
                <p className="text-xs text-slate-500">When your loved one triggers an emergency, it will appear here instantly.</p>
              </div>
            ) : (
              alerts.map((alertItem) => (
                <div
                  key={alertItem.id}
                  className={`p-5 rounded-3xl border transition-all duration-300 space-y-4 shadow-xl ${
                    alertItem.risk_level === 'HIGH_CRISIS'
                      ? 'bg-rose-950/30 border-rose-800/60 shadow-rose-950/20'
                      : alertItem.risk_level === 'MODERATE'
                      ? 'bg-amber-950/30 border-amber-800/60 shadow-amber-950/20'
                      : 'bg-slate-900/80 border-slate-800/80'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-200 font-bold text-xs">
                        <User className="w-4 h-4 text-teal-400" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-100">{alertItem.user_name}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{alertItem.timestamp}</span>
                        </div>
                      </div>
                    </div>

                    <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                      alertItem.risk_level === 'HIGH_CRISIS' ? 'bg-rose-900/80 border border-rose-700 text-rose-200' :
                      alertItem.risk_level === 'MODERATE' ? 'bg-amber-900/80 border border-amber-700 text-amber-200' :
                      'bg-teal-900/80 border border-teal-700 text-teal-200'
                    }`}>
                      {alertItem.risk_level}
                    </span>
                  </div>

                  {/* Trigger Quote */}
                  <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800/80 text-slate-200 text-xs leading-relaxed italic">
                    "{alertItem.input_text}"
                  </div>

                  {/* Recommended Action Box */}
                  <div className="p-3.5 rounded-2xl bg-teal-950/40 border border-teal-800/40 space-y-1.5">
                    <div className="text-[11px] font-bold text-teal-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                      <span>Suggested Caregiver Action</span>
                    </div>
                    <p className="text-xs text-slate-200 font-medium leading-relaxed">
                      {alertItem.recommended_caregiver_action}
                    </p>
                  </div>

                  {/* Card Quick Buttons */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => copyToClipboard(alertItem.recommended_caregiver_action, alertItem.id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                    >
                      {copiedId === alertItem.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      <span>{copiedId === alertItem.id ? 'Copied Action' : 'Copy Action'}</span>
                    </button>

                    <a
                      href={`tel:555-0199`}
                      className="py-2 px-4 rounded-xl bg-emerald-950/80 border border-emerald-700/60 hover:bg-emerald-900/80 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Call User</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* BOTTOM / RIGHT COLUMN: Caregiver AI Co-Pilot (Zero-Panic Helper) */}
        <section className="lg:col-span-6 space-y-6 flex flex-col">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-950/80 border border-teal-800/60 text-teal-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">AI Caregiver Co-Pilot</h2>
              <p className="text-slate-400 text-xs">Zero-Panic Helper: Get instant de-escalation scripts & boundaries</p>
            </div>
          </div>

          {/* Co-Pilot Input Form */}
          <div className="bg-slate-900/90 border border-slate-800/80 rounded-3xl p-6 shadow-2xl space-y-4">
            <label className="block text-xs font-bold text-teal-300 uppercase tracking-wider">
              Headline Question: "Not sure what to say or do?"
            </label>

            <div className="relative">
              <textarea
                rows={3}
                placeholder="Describe raw panic or situation e.g.: 'They locked themselves in the bedroom after an argument, I don't know what to say...'"
                value={situationText}
                onChange={(e) => setSituationText(e.target.value)}
                className="w-full p-4 bg-slate-950 border border-slate-800 rounded-2xl text-slate-100 placeholder-slate-500 text-xs md:text-sm focus:outline-none focus:border-teal-500 transition resize-none"
              />

              <button
                type="button"
                onClick={toggleMic}
                className={`absolute bottom-3 right-3 p-2.5 rounded-xl transition ${
                  isListening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
                title={isListening ? 'Listening...' : 'Tap for voice input'}
              >
                {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>
            </div>

            {/* Quick Situation Presets */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => setSituationText("They locked themselves in the bedroom after an argument and won't answer.")}
                className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-teal-700/60 text-slate-300 hover:text-teal-200 text-xs font-medium transition"
              >
                🔒 Locked in room
              </button>
              <button
                onClick={() => setSituationText("They are hyperventilating and yelling that they want to give up.")}
                className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-teal-700/60 text-slate-300 hover:text-teal-200 text-xs font-medium transition"
              >
                🗣️ Yelling / Panic
              </button>
            </div>

            <button
              onClick={handleCopilotSubmit}
              disabled={copilotLoading || !situationText}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-teal-500 hover:from-teal-500 hover:to-teal-400 disabled:opacity-50 font-bold text-white shadow-lg shadow-teal-600/30 transition flex items-center justify-center gap-2"
            >
              {copilotLoading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate De-Escalation Script & Advice</span>
                </>
              )}
            </button>
          </div>

          {/* Gemini Co-Pilot Response Output Cards */}
          {copilotResult && (
            <div className="space-y-4 animate-fade-in">
              {/* Card 1: 🗣️ De-escalation Script */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-teal-700/60 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-teal-300 font-bold text-sm">
                    <span className="text-lg">🗣️</span>
                    <span>What to Say (De-escalation Script)</span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(copilotResult.de_escalation_script, 'copilot')}
                    className="px-3 py-1 rounded-xl bg-teal-950 border border-teal-800 hover:bg-teal-900 text-teal-200 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-teal-400" />}
                    <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-teal-950/40 border border-teal-800/40 text-slate-100 text-sm md:text-base leading-relaxed font-medium">
                  "{copilotResult.de_escalation_script}"
                </div>
              </div>

              {/* Card 2: 🛑 Psychological Boundaries (What NOT to do) */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-rose-800/60 shadow-xl space-y-3">
                <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
                  <span className="text-lg">🛑</span>
                  <span>Psychological Boundaries (What NOT to do)</span>
                </div>

                <ul className="space-y-2">
                  {copilotResult.psychological_boundaries.map((boundary, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs md:text-sm text-slate-300 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-2 shrink-0"></span>
                      <span>{boundary}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card 3: 🎙️ Recommended Tone */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-indigo-800/60 shadow-xl space-y-3">
                <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm">
                  <span className="text-lg">🎙️</span>
                  <span>Recommended Vocal Tone & Posture</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-800/40 text-slate-200 text-xs md:text-sm leading-relaxed">
                  {copilotResult.recommended_tone}
                </div>
              </div>
            </div>
          )}
        </section>

      </main>
    </div>
  );
}
