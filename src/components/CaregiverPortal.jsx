import React, { useState, useEffect, useRef } from 'react';
import { HeartHandshake, Mic, MicOff, AlertCircle, Copy, PhoneCall, Sparkles, Shield, Clock, Volume2, Check, RefreshCw, Send, Lock, User, ArrowLeft, MessageSquare, ShieldAlert, AlertOctagon, AlertTriangle } from 'lucide-react';
import { API_BASE_URL } from '../config';

export default function CaregiverPortal({ user, onLogout, onSwitchRole }) {
  const [alerts, setAlerts] = useState([]);
  const [copiedId, setCopiedId] = useState(null);

  // Caregiver Co-Pilot State
  const [situationText, setSituationText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const recognitionRef = useRef(null);

  useEffect(() => {
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 4000);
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
      const res = await fetch(`${API_BASE_URL}/api/v1/caregiver/alerts?caregiver_email=${encodeURIComponent(user.email)}`);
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
      alert('Speech recognition is not supported in this browser. You can type your situation statement below.');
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
      const res = await fetch(`${API_BASE_URL}/api/v1/caregiver/copilot`, {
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col selection:bg-zinc-800">
      
      {/* Header */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/80 backdrop-blur-md sticky top-0 z-30 px-4 md:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700/60 flex items-center justify-center text-zinc-300">
            <HeartHandshake className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-zinc-100 text-sm">Caregiver Co-Pilot Portal</h2>
              <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700/60 text-[10px] font-medium uppercase tracking-wider">
                Caregiver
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
            onClick={fetchAlerts}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition"
            title="Refresh Alert Feed"
          >
            <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Refresh Feed</span>
          </button>

          <button
            onClick={onSwitchRole}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Switch to User Portal</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-900 text-zinc-500 hover:text-zinc-300 text-xs font-medium border border-zinc-800/80 transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* LEFT COLUMN: Active Crisis Feed */}
        <section className="lg:col-span-6 space-y-5 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-100 tracking-tight">Active Crisis Feed</h2>
                <p className="text-zinc-500 text-xs">Real-time alerts from linked user</p>
              </div>
            </div>

            <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              Live ({alerts.length})
            </span>
          </div>

          {/* Alert Cards */}
          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[620px] pr-1">
            {alerts.length === 0 ? (
              <div className="p-8 text-center bg-zinc-900/60 border border-zinc-800/80 rounded-2xl text-zinc-500 space-y-2">
                <Shield className="w-7 h-7 text-zinc-600 mx-auto" />
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">No active alerts</p>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">When your linked user triggers a crisis statement, it will appear here in real time.</p>
              </div>
            ) : (
              alerts.map((alertItem) => (
                <div
                  key={alertItem.id}
                  className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800/80 space-y-3 shadow-sm"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded bg-zinc-800 border border-zinc-700/60 flex items-center justify-center text-zinc-300 font-medium text-xs">
                        <User className="w-3 h-3 text-zinc-400" />
                      </div>
                      <div>
                        <div className="text-xs font-medium text-zinc-200">{alertItem.user_name}</div>
                        <div className="text-[10px] text-zinc-500 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-600" />
                          <span>{alertItem.timestamp}</span>
                        </div>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${
                      alertItem.risk_level === 'HIGH_CRISIS' ? 'bg-rose-950/60 border border-rose-800/80 text-rose-300' :
                      alertItem.risk_level === 'MODERATE' ? 'bg-amber-950/60 border border-amber-800/80 text-amber-300' :
                      'bg-zinc-800 border border-zinc-700/60 text-zinc-300'
                    }`}>
                      {alertItem.risk_level}
                    </span>
                  </div>

                  {/* Trigger Statement */}
                  <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 text-zinc-300 text-xs leading-relaxed italic">
                    "{alertItem.input_text}"
                  </div>

                  {/* Recommended Action Box */}
                  <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-1">
                    <div className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-zinc-400" />
                      <span>Suggested Caregiver Action</span>
                    </div>
                    <p className="text-xs text-zinc-200 font-normal leading-relaxed">
                      {alertItem.recommended_caregiver_action}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => copyToClipboard(alertItem.recommended_caregiver_action, alertItem.id)}
                      className="flex-1 py-1.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition border border-zinc-700/60"
                    >
                      {copiedId === alertItem.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-zinc-400" />}
                      <span>{copiedId === alertItem.id ? 'Copied' : 'Copy Action'}</span>
                    </button>

                    <a
                      href={`tel:555-0199`}
                      className="py-1.5 px-3 rounded-xl bg-zinc-800 border border-zinc-700/60 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Call User</span>
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: AI Caregiver Co-Pilot */}
        <section className="lg:col-span-6 space-y-5 flex flex-col">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-100 tracking-tight">AI Caregiver Co-Pilot</h2>
              <p className="text-zinc-500 text-xs">Situational de-escalation guidance generator</p>
            </div>
          </div>

          {/* Form */}
          <div className="bg-zinc-900 border border-zinc-800/80 rounded-2xl p-5 shadow-sm space-y-4">
            <label className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
              Describe Situation or High-Stress Scenario
            </label>

            <div className="relative">
              <textarea
                rows={3}
                placeholder="Describe current situation e.g.: 'They locked themselves in the bedroom after an argument and are refusing to open...'"
                value={situationText}
                onChange={(e) => setSituationText(e.target.value)}
                className="w-full p-3 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 placeholder-zinc-600 text-xs focus:outline-none focus:border-zinc-700 transition resize-none"
              />

              <button
                type="button"
                onClick={toggleMic}
                className={`absolute bottom-3 right-3 p-1.5 rounded-lg transition ${
                  isListening
                    ? 'bg-rose-950 border border-rose-800 text-rose-300'
                    : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                }`}
                title={isListening ? 'Listening...' : 'Tap for voice input'}
              >
                {isListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Situation Presets */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSituationText("They locked themselves in the bedroom after an argument and won't answer.")}
                className="px-2.5 py-1 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-medium transition flex items-center gap-1.5"
              >
                <Lock className="w-3 h-3 text-zinc-500" />
                <span>Locked in Room</span>
              </button>
              <button
                onClick={() => setSituationText("They are hyperventilating and shouting that they want to give up.")}
                className="px-2.5 py-1 rounded-xl bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-medium transition flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3 h-3 text-zinc-500" />
                <span>Active Panic & Yelling</span>
              </button>
            </div>

            <button
              onClick={handleCopilotSubmit}
              disabled={copilotLoading || !situationText}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80 disabled:opacity-40 font-medium text-zinc-100 transition flex items-center justify-center gap-2 text-xs uppercase tracking-wider"
            >
              {copilotLoading ? (
                <div className="w-4 h-4 border-2 border-zinc-400 border-t-zinc-100 rounded-full animate-spin"></div>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Generate Guidance</span>
                </>
              )}
            </button>
          </div>

          {/* Co-Pilot Output */}
          {copilotResult && (
            <div className="space-y-3.5">
              {/* Card 1: What to Say */}
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-zinc-300 font-medium text-xs uppercase tracking-wider">
                    <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                    <span>De-Escalation Script</span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(copilotResult.de_escalation_script, 'copilot')}
                    className="px-2 py-0.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/60 text-zinc-300 text-xs font-medium flex items-center gap-1 transition"
                  >
                    {copiedScript ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-zinc-400" />}
                    <span>{copiedScript ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 text-zinc-200 text-xs md:text-sm leading-relaxed">
                  "{copilotResult.de_escalation_script}"
                </div>
              </div>

              {/* Card 2: Psychological Boundaries */}
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800/80 space-y-2.5">
                <div className="flex items-center gap-1.5 text-rose-400 font-medium text-xs uppercase tracking-wider">
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-400" />
                  <span>Psychological Boundaries (Actions to Avoid)</span>
                </div>

                <ul className="space-y-1.5">
                  {copilotResult.psychological_boundaries.map((boundary, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-zinc-300 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400/80 mt-1.5 shrink-0"></span>
                      <span>{boundary}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card 3: Tone */}
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800/80 space-y-2.5">
                <div className="flex items-center gap-1.5 text-zinc-300 font-medium text-xs uppercase tracking-wider">
                  <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Vocal Tone & Posture</span>
                </div>

                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 text-zinc-300 text-xs leading-relaxed">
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
