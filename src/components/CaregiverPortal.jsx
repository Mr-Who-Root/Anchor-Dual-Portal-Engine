import React, { useState, useEffect, useRef } from 'react';
import {
  HeartHandshake,
  Mic,
  MicOff,
  AlertCircle,
  Copy,
  Sparkles,
  Shield,
  Clock,
  Volume2,
  Check,
  RefreshCw,
  Send,
  Lock,
  User,
  MessageSquare,
  ShieldAlert,
  AlertOctagon,
  AlertTriangle,
  Activity,
  Zap,
  ChevronRight,
  Filter,
  CheckCircle2,
  Settings,
  Heart
} from 'lucide-react';
import { API_BASE_URL } from '../config';
import Strands from './Strands';

export default function CaregiverPortal({ user, onUpdateUser, onLogout }) {
  const [alerts, setAlerts] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [filterRisk, setFilterRisk] = useState('ALL');

  // Caregiver Settings Modal State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [caregiverName, setCaregiverName] = useState(user.name || '');
  const [caregiverEmail, setCaregiverEmail] = useState(user.email || '');
  const [configSaving, setConfigSaving] = useState(false);

  // Caregiver Co-Pilot State
  const [situationText, setSituationText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState(null);
  const [copiedScript, setCopiedScript] = useState(false);

  // Per-Alert Co-Pilot Inline State with localStorage persistence
  const storageKey = `bridgeway_caregiver_responses_${user.email || 'guest'}`;
  const [generatingAlertId, setGeneratingAlertId] = useState(null);
  const [alertResponses, setAlertResponses] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(alertResponses));
    } catch (e) {
      console.error('Failed to save caregiver responses to localStorage', e);
    }
  }, [alertResponses, storageKey]);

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
      rec.lang = navigator.language || 'en-US';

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
      const res = await fetch(
        `${API_BASE_URL}/api/v1/caregiver/alerts?caregiver_email=${encodeURIComponent(
          user.email
        )}`
      );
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
      alert(
        'Speech recognition is not supported in this browser. You can type your situation statement below.'
      );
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

  const handleCopilotSubmit = async (e, customText = null, alertId = null) => {
    e?.preventDefault();
    const queryText = customText || situationText;
    if (!queryText) return;

    if (alertId) {
      setGeneratingAlertId(alertId);
    } else {
      setCopilotLoading(true);
      setCopilotResult(null);
    }

    setCopiedScript(false);

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/caregiver/copilot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          situation_description: queryText,
          alert_id: alertId || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Co-Pilot request failed');

      if (alertId) {
        setAlertResponses((prev) => ({ ...prev, [alertId]: data }));
      } else {
        setCopilotResult(data);
      }
    } catch (err) {
      console.error('Co-pilot error:', err);
    } finally {
      if (alertId) {
        setGeneratingAlertId(null);
      } else {
        setCopilotLoading(false);
      }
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

  // Filtered Alerts
  const filteredAlerts = alerts.filter((item) => {
    if (filterRisk === 'ALL') return true;
    return item.risk_level === filterRisk;
  });

  const highRiskCount = alerts.filter((a) => a.risk_level === 'HIGH_CRISIS').length;

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900 selection:bg-zinc-200 dark:bg-zinc-950 dark:text-zinc-100 dark:selection:bg-zinc-800">
      
      {/* Top Header */}
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/80 sticky top-0 z-30 px-4 md:px-8 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/bridgeway-logo.png"
            alt="BridgeWay Logo"
            className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-800 object-cover"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                BridgeWay Caregiver Portal
              </h2>
              <span className="px-2 py-0.5 rounded bg-teal-500/10 text-teal-700 border border-teal-500/20 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30 text-[10px] font-medium uppercase tracking-wider">
                Caregiver Co-Pilot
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
            className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1.5 transition"
            title="Refresh Alert Feed"
          >
            <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden sm:inline">Refresh Feed</span>
          </button>

          <button
            onClick={() => setShowSettingsModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:border-zinc-800 text-zinc-700 text-xs dark:text-zinc-300 font-medium transition"
            title="Caregiver Settings"
          >
            <Settings className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-900 text-xs font-medium border border-zinc-200 dark:bg-zinc-950 dark:hover:bg-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-300 dark:border-zinc-800/80 transition"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Hero Stats & Status Overview */}
      <div className="bg-white/50 dark:bg-zinc-900/50 border-b border-zinc-200/80 dark:border-zinc-800/80 px-4 md:px-8 py-4">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-3">
          
          <div className="p-3 rounded-xl bg-white border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800/80 shadow-sm flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">Status</div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Engine Active</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800/80 shadow-sm flex items-center gap-3">
            <div className="p-2 rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">Total Crisis Alerts</div>
              <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {alerts.length}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800/80 shadow-sm flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">High Risk Count</div>
              <div className="text-sm font-bold text-rose-600 dark:text-rose-400">
                {highRiskCount}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white border border-zinc-200/80 dark:bg-zinc-900 dark:border-zinc-800/80 shadow-sm flex items-center gap-3">
            <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">AI Co-Pilot</div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                De-Escalation Ready
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Main Content Grid */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">

        {/* LEFT COLUMN: Active Crisis Feed */}
        <section className="lg:col-span-6 space-y-5 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-600 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">
                  Active Crisis Feed
                </h2>
                <p className="text-zinc-500 text-xs">Real-time alerts & de-escalation actions</p>
              </div>
            </div>

            {/* Risk Level Filter Pills */}
            <div className="flex items-center gap-1 bg-zinc-200/60 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
              <button
                onClick={() => setFilterRisk('ALL')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                  filterRisk === 'ALL'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilterRisk('HIGH_CRISIS')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                  filterRisk === 'HIGH_CRISIS'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'text-zinc-500 hover:text-rose-500'
                }`}
              >
                High Crisis
              </button>
            </div>
          </div>

          {/* Alert Cards List */}
          <div className="space-y-4 flex-1 overflow-y-auto max-h-[720px] pr-1">
            {filteredAlerts.length === 0 ? (
              <div className="p-10 text-center bg-white/80 border border-zinc-200/80 dark:bg-zinc-900/60 dark:border-zinc-800/80 rounded-2xl text-zinc-500 space-y-2.5">
                <Shield className="w-8 h-8 text-zinc-400 dark:text-zinc-600 mx-auto" />
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  No active alerts found
                </p>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  When your linked recovery user triggers a crisis statement, it will appear here in real time.
                </p>
              </div>
            ) : (
              filteredAlerts.map((alertItem) => {
                const isGeneratingThis = generatingAlertId === alertItem.id;
                const inlineResponse = alertResponses[alertItem.id];

                return (
                  <div
                    key={alertItem.id}
                    className="p-5 rounded-2xl bg-white border border-zinc-200/90 dark:bg-zinc-900 dark:border-zinc-800/90 space-y-4 shadow-sm hover:shadow-md transition"
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-zinc-100 border border-zinc-200 dark:bg-zinc-800 dark:border-zinc-700/60 flex items-center justify-center text-zinc-700 dark:text-zinc-300 font-medium text-xs">
                          <User className="w-4 h-4 text-zinc-500" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {alertItem.user_name}
                          </div>
                          <div className="text-[10px] text-zinc-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-zinc-400" />
                            <span>{alertItem.timestamp}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm ${
                          alertItem.risk_level === 'HIGH_CRISIS'
                            ? 'bg-rose-600 text-white border border-rose-700'
                            : alertItem.risk_level === 'MODERATE'
                            ? 'bg-amber-600 text-white border border-amber-700'
                            : 'bg-emerald-600 text-white border border-emerald-700'
                        }`}
                      >
                        {alertItem.risk_level}
                      </span>
                    </div>

                    {/* User Trigger Statement */}
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 text-zinc-800 dark:bg-zinc-950 dark:border-zinc-800/80 dark:text-zinc-200 text-xs leading-relaxed italic">
                      "{alertItem.input_text}"
                    </div>

                    {/* Standard Caregiver Recommended Action */}
                    <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1 dark:bg-zinc-950 dark:border-zinc-800/80">
                      <div className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Zap className="w-3 h-3 text-amber-500" />
                        <span>Recommended Action</span>
                      </div>
                      <p className="text-xs text-zinc-800 dark:text-zinc-200 font-normal leading-relaxed">
                        {alertItem.recommended_caregiver_action}
                      </p>
                    </div>

                    {/* Action Bar with "Generate Response" Button */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => copyToClipboard(alertItem.recommended_caregiver_action, alertItem.id)}
                        className="py-1.5 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 text-xs font-medium flex items-center justify-center gap-1.5 transition border border-zinc-200 dark:border-zinc-700/60"
                      >
                        {copiedId === alertItem.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-400" />
                        )}
                        <span>{copiedId === alertItem.id ? 'Copied Action' : 'Copy Action'}</span>
                      </button>

                      <button
                        onClick={(e) => {
                          setSituationText(alertItem.input_text);
                          handleCopilotSubmit(e, alertItem.input_text, alertItem.id);
                        }}
                        disabled={isGeneratingThis}
                        className="flex-1 py-1.5 px-3.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-teal-600 dark:hover:bg-teal-500 text-xs font-semibold flex items-center justify-center gap-1.5 transition shadow-sm border border-zinc-800 dark:border-teal-500/50 disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-teal-400 dark:text-teal-200" />
                        <span>
                          {isGeneratingThis
                            ? 'Generating Response...'
                            : inlineResponse
                            ? 'Regenerate Response'
                            : 'Generate Response'}
                        </span>
                      </button>
                    </div>

                    {/* INLINE WebGL Strands Generation Loading Card */}
                    {isGeneratingThis && (
                      <div className="w-full bg-white/80 dark:bg-zinc-950/80 border border-teal-500/30 rounded-xl p-5 shadow-inner relative overflow-hidden flex flex-col items-center justify-center text-center min-h-[140px] backdrop-blur-md">
                        <div className="absolute inset-0 pointer-events-none opacity-90">
                          <Strands
                            colors={['#06B6D4', '#10B981', '#7C3AED']}
                            count={5}
                            speed={0.7}
                            amplitude={1.2}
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
                        <div className="relative z-10 space-y-1">
                          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                            Synthesizing Crisis De-Escalation Script...
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Customizing vocal tone & boundary rules for user crisis.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* INLINE Generated Response Output */}
                    {inlineResponse && !isGeneratingThis && (
                      <div className="p-4 rounded-xl bg-teal-500/5 border border-teal-500/30 dark:bg-teal-950/20 space-y-3 mt-3">
                        <div className="flex items-center justify-between border-b border-teal-500/20 pb-2">
                          <div className="flex items-center gap-1.5 text-teal-700 dark:text-teal-300 font-semibold text-xs uppercase tracking-wider">
                            <MessageSquare className="w-3.5 h-3.5 text-teal-500" />
                            <span>Generated De-Escalation Script</span>
                          </div>
                          <button
                            onClick={() => copyToClipboard(inlineResponse.de_escalation_script, `alert_res_${alertItem.id}`)}
                            className="px-2 py-0.5 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-teal-800 dark:text-teal-200 text-xs font-medium flex items-center gap-1 transition"
                          >
                            {copiedId === `alert_res_${alertItem.id}` ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3 text-teal-500" />
                            )}
                            <span>{copiedId === `alert_res_${alertItem.id}` ? 'Copied Script' : 'Copy Script'}</span>
                          </button>
                        </div>

                        <div className="p-3 rounded-lg bg-white/90 dark:bg-zinc-950 border border-teal-500/20 text-zinc-900 dark:text-zinc-100 text-xs leading-relaxed font-medium italic">
                          "{inlineResponse.de_escalation_script}"
                        </div>

                        {/* Psychological Boundaries */}
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1">
                            <AlertOctagon className="w-3 h-3" />
                            <span>Actions to Avoid</span>
                          </div>
                          <ul className="space-y-1">
                            {inlineResponse.psychological_boundaries.map((b, idx) => (
                              <li key={idx} className="flex items-start gap-1.5 text-[11px] text-zinc-700 dark:text-zinc-300">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1 shrink-0" />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Vocal Tone */}
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400 pt-1 border-t border-teal-500/20">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-200">Recommended Tone: </span>
                          <span>{inlineResponse.recommended_tone}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: Interactive AI Caregiver Co-Pilot */}
        <section className="lg:col-span-6 space-y-5 flex flex-col">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-600 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300">
              <Sparkles className="w-4 h-4 text-teal-500" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">
                AI Caregiver Co-Pilot Studio
              </h2>
              <p className="text-zinc-500 text-xs">Situational guidance & custom de-escalation builder</p>
            </div>
          </div>

          {/* Form Box */}
          <div className="bg-white border border-zinc-200/90 rounded-2xl p-5 dark:bg-zinc-900 dark:border-zinc-800/90 shadow-sm space-y-4">
            <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Describe Any Situation or Crisis Scenario
            </label>

            <div className="relative">
              <textarea
                rows={3}
                placeholder="Describe current situation e.g.: 'They locked themselves in the bedroom after an argument and are refusing to open...'"
                value={situationText}
                onChange={(e) => setSituationText(e.target.value)}
                className="w-full p-3.5 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-100 placeholder-zinc-400 text-xs focus:outline-none focus:border-zinc-400 transition resize-none"
              />

              <button
                type="button"
                onClick={toggleMic}
                className={`absolute bottom-3 right-3 p-1.5 rounded-lg transition ${
                  isListening
                    ? 'bg-rose-500 text-white border border-rose-600 animate-pulse'
                    : 'bg-zinc-200 hover:bg-zinc-300 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300'
                }`}
                title={isListening ? 'Listening...' : 'Tap for voice input'}
              >
                {isListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() =>
                  setSituationText("They locked themselves in the bedroom after an argument and won't answer.")
                }
                className="px-2.5 py-1 rounded-xl bg-zinc-100 border border-zinc-200 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-950 dark:border-zinc-800 dark:hover:bg-zinc-800 dark:text-zinc-300 text-xs font-medium transition flex items-center gap-1.5"
              >
                <Lock className="w-3 h-3 text-zinc-400" />
                <span>Locked in Room</span>
              </button>
              <button
                onClick={() =>
                  setSituationText('They are hyperventilating and shouting that they want to give up.')
                }
                className="px-2.5 py-1 rounded-xl bg-zinc-100 border border-zinc-200 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-950 dark:border-zinc-800 dark:hover:bg-zinc-800 dark:text-zinc-300 text-xs font-medium transition flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3 h-3 text-zinc-400" />
                <span>Active Panic & Yelling</span>
              </button>
            </div>

            <button
              onClick={(e) => handleCopilotSubmit(e)}
              disabled={copilotLoading || !situationText}
              className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold dark:bg-zinc-800 dark:hover:bg-zinc-700 transition flex items-center justify-center gap-2 text-xs uppercase tracking-wider shadow-sm border border-zinc-800 dark:border-zinc-700/80 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              <span>{copilotLoading ? 'Synthesizing...' : 'Generate Guidance'}</span>
            </button>
          </div>

          {/* Co-Pilot Response Generation Card (Strands Animation) */}
          {copilotLoading && (
            <div className="w-full bg-white/80 border border-zinc-200/80 rounded-2xl p-6 dark:bg-zinc-900/80 dark:border-zinc-800/80 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center text-center min-h-[160px] backdrop-blur-md">
              <div className="absolute inset-0 pointer-events-none opacity-90">
                <Strands
                  colors={['#06B6D4', '#10B981', '#7C3AED']}
                  count={5}
                  speed={0.7}
                  amplitude={1.2}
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
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                  Synthesizing De-Escalation Guidance...
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Generating personalized scripts & psychological boundary rules.
                </p>
              </div>
            </div>
          )}

          {/* Main Co-Pilot Output */}
          {copilotResult && !copilotLoading && (
            <div className="space-y-3.5">
              {/* Card 1: Script */}
              <div className="p-4 rounded-2xl bg-white border border-zinc-200/90 dark:bg-zinc-900 dark:border-zinc-800/90 space-y-2.5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-zinc-900 dark:text-zinc-100 font-semibold text-xs uppercase tracking-wider">
                    <MessageSquare className="w-3.5 h-3.5 text-teal-500" />
                    <span>De-Escalation Script</span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(copilotResult.de_escalation_script, 'copilot')}
                    className="px-2 py-0.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:border-zinc-700/60 dark:text-zinc-300 text-xs font-medium flex items-center gap-1 transition"
                  >
                    {copiedScript ? (
                      <Check className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <Copy className="w-3 h-3 text-zinc-400" />
                    )}
                    <span>{copiedScript ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 text-zinc-900 dark:bg-zinc-950 dark:border-zinc-800/80 dark:text-zinc-100 text-xs md:text-sm leading-relaxed font-medium italic">
                  "{copilotResult.de_escalation_script}"
                </div>
              </div>

              {/* Card 2: Psychological Boundaries */}
              <div className="p-4 rounded-2xl bg-white border border-zinc-200/90 dark:bg-zinc-900 dark:border-zinc-800/90 space-y-2.5 shadow-sm">
                <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold text-xs uppercase tracking-wider">
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-500" />
                  <span>Psychological Boundaries (Actions to Avoid)</span>
                </div>

                <ul className="space-y-1.5">
                  {copilotResult.psychological_boundaries.map((boundary, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0"></span>
                      <span>{boundary}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card 3: Tone */}
              <div className="p-4 rounded-2xl bg-white border border-zinc-200/90 dark:bg-zinc-900 dark:border-zinc-800/90 space-y-2.5 shadow-sm">
                <div className="flex items-center gap-1.5 text-zinc-900 dark:text-zinc-100 font-semibold text-xs uppercase tracking-wider">
                  <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Vocal Tone & Posture</span>
                </div>

                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-zinc-700 dark:bg-zinc-950 dark:border-zinc-800/80 dark:text-zinc-300 text-xs leading-relaxed">
                  {copilotResult.recommended_tone}
                </div>
              </div>
            </div>
          )}
        </section>

      </main>

      {/* Caregiver Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-zinc-900/40 backdrop-blur-sm dark:bg-zinc-950/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl relative space-y-4">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-zinc-100 border border-zinc-200 dark:bg-zinc-800 dark:border-zinc-700/60 text-zinc-700 dark:text-zinc-300">
                  <Settings className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Caregiver Settings</h3>
                  <p className="text-zinc-500 text-xs">Manage your profile details</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition text-xs"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (onUpdateUser) {
                  onUpdateUser({
                    name: caregiverName,
                    email: caregiverEmail,
                  });
                }
                setShowSettingsModal(false);
              }}
              className="space-y-4 pt-1"
            >
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-100 text-xs focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={caregiverEmail}
                  onChange={(e) => setCaregiverEmail(e.target.value)}
                  className="w-full px-3.5 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-100 text-xs focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200/80 dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 text-xs font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-teal-600 dark:hover:bg-teal-500 text-xs font-semibold transition"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
