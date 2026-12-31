import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  X,
  Send,
  Volume2,
  VolumeX,
  Sparkles,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS, type AppLanguage } from '../lib/i18n';
import { VoiceSearchButton } from './VoiceSearchButton';

interface AssistantMsg {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  suggestions?: string[];
  actions?: { label: string; to: string }[];
}

function getGreetingAndChips(
  lang: AppLanguage,
  name: string,
  role: 'farmer' | 'buyer',
  district: string
) {
  if (lang === 'hi') {
    return {
      text: `नमस्ते ${name || 'दोस्त'}! 😊 मैं आपका खेती मित्र हूँ। आप आसानी से पूछ सकते हैं — टाइप करें या माइक दबाकर बोलें!\n\n(${district} के पास के नतीजे पहले दिखाएँगे)`,
      suggestions:
        role === 'farmer'
          ? ['मेरे पास टमाटर के खरीदार', 'प्याज का भाव बताओ', '100 किलो ट्रांसपोर्ट खर्च', 'मेरे अनुरोध दिखाओ']
          : ['मेरे पास टमाटर के किसान', 'चावल का भाव बताओ', '200 किलो ट्रांसपोर्ट खर्च', 'मेरे अनुरोध दिखाओ'],
    };
  }
  if (lang === 'te') {
    return {
      text: `నమస్కారం ${name || 'మిత్రమా'}! 😊 నేను మీ రైతు మిత్రుడిని. టైప్ చేసి లేదా మైక్ నొక్కి సులభంగా అడగండి!\n\n(${district} దగ్గర ఉన్న వివరాలు ముందుగా చూపుతాను)`,
      suggestions:
        role === 'farmer'
          ? ['నా దగ్గర టమోటా కొనుగోలుదారులు', 'ఉల్లిపాయల ధర ఎంత?', '100 కిలోల రవాణా ఖర్చు', 'నా అభ్యర్థనలు చూపు']
          : ['నా దగ్గర టమోటా రైతులు', 'బియ్యం ధర ఎంత?', '200 కిలోల రవాణా ఖర్చు', 'నా అభ్యర్థనలు చూపు'],
    };
  }
  return {
    text: `Hi ${name || 'friend'}! 😊 I'm your friendly Farm Helper. Just type or tap the mic to ask anything simply!\n\nI'll show results closest to ${district} first.`,
    suggestions:
      role === 'farmer'
        ? [
            'Find Tomato buyers near me',
            'Onion market prices',
            'Transport cost for 100 kg',
            'Show my pending requests',
          ]
        : [
            'Find Tomato farmers near me',
            'Rice market prices',
            'Transport cost for 200 kg',
            'Show my pending requests',
          ],
  };
}

export function AiAssistant() {
  const { user } = useAuth();
  const { lang, setLang } = useLanguage();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [messages, setMessages] = useState<AssistantMsg[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const userDistrict = user?.location?.district || user?.location?.city || 'your area';
  const role: 'farmer' | 'buyer' = user?.role === 'buyer' ? 'buyer' : 'farmer';

  // Reset friendly greeting when opened or when user switches language
  useEffect(() => {
    if (!open) return;
    const { text, suggestions } = getGreetingAndChips(
      lang,
      user?.fullName?.split(' ')[0] || '',
      role,
      userDistrict
    );
    setMessages((prev) => {
      if (prev.length === 0 || (prev.length === 1 && prev[0].id === 'welcome')) {
        return [{ id: 'welcome', role: 'assistant', text, suggestions }];
      }
      return prev;
    });
  }, [open, lang, user?.fullName, role, userDistrict]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const speak = (text: string) => {
    if (!speakReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.replace(/[*•]/g, ''));
      utter.lang = lang === 'hi' ? 'hi-IN' : lang === 'te' ? 'te-IN' : 'en-IN';
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech errors
    }
  };

  const switchAssistantLang = (next: AppLanguage) => {
    setLang(next);
    const { text, suggestions } = getGreetingAndChips(
      next,
      user?.fullName?.split(' ')[0] || '',
      role,
      userDistrict
    );
    setMessages([{ id: 'welcome', role: 'assistant', text, suggestions }]);
  };

  const sendMessage = async (textOverride?: string) => {
    const msg = (textOverride ?? input).trim();
    if (!msg || sending) return;

    const userBubble: AssistantMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: msg,
    };
    setMessages((prev) => [...prev, userBubble]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const data = await apiRequest<{
        reply: string;
        suggestions?: string[];
        actions?: { label: string; to: string }[];
      }>('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: msg, lang }),
      });

      const assistantBubble: AssistantMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        suggestions: data.suggestions,
        actions: data.actions,
      };
      setMessages((prev) => [...prev, assistantBubble]);
      speak(data.reply);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text:
            lang === 'hi'
              ? 'माफ़ कीजिए, अभी जवाब नहीं मिल पाया। कृपया फिर से कोशिश करें!'
              : lang === 'te'
              ? 'క్షమించండి, ఇప్పుడు సమాధానం రాలేదు. దయచేసి మళ్ళీ ప్రయత్నించండి!'
              : 'Oops, something went wrong. Please try asking again!',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const headerTitle =
    lang === 'hi' ? 'खेती मित्र (AI सहायक)' : lang === 'te' ? 'రైతు మిత్రుడు (AI)' : 'Farm Helper (AI)';

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#09371f] hover:bg-[#041d10] text-white px-4 py-3 shadow-xl border border-emerald-400/40 transition"
          aria-label="Open AI Assistant"
        >
          <Sparkles className="h-5 w-5 text-emerald-300" />
          <span className="text-sm font-bold">{headerTitle}</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-16 right-3 left-3 sm:left-auto sm:w-[400px] lg:bottom-6 lg:right-6 z-50 h-[74vh] max-h-[620px] flex flex-col rounded-2xl bg-white border border-emerald-200 shadow-2xl overflow-hidden">
          {/* Header with Multi-Language Pill Switcher */}
          <div className="bg-gradient-to-r from-[#041d10] to-[#0f4e2c] text-white px-4 pt-3.5 pb-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Bot className="h-5 w-5 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{headerTitle}</p>
                  <p className="text-[11px] text-emerald-200 flex items-center gap-1 truncate">
                    <MapPin className="h-3 w-3 shrink-0" />
                    {userDistrict}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const next = !speakReplies;
                    setSpeakReplies(next);
                    if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                  }}
                  className="rounded-lg p-1.5 hover:bg-white/15 text-emerald-100"
                  title={speakReplies ? 'Mute voice replies' : 'Read replies aloud'}
                >
                  {speakReplies ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 hover:bg-white/15 text-white"
                  aria-label="Close AI Assistant"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Easy 1-tap Language Switcher inside AI Chat */}
            <div className="grid grid-cols-3 gap-1.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => switchAssistantLang(opt.code)}
                  className={`rounded-lg py-1 text-xs font-semibold transition border ${
                    lang === opt.code
                      ? 'bg-white text-green-950 border-white'
                      : 'bg-white/10 text-emerald-100 border-white/20 hover:bg-white/20'
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#f4f8f4]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-line shadow-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-green-800 text-white rounded-br-sm'
                      : 'bg-white border border-emerald-100 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {m.text.replace(/\*\*/g, '')}
                </div>

                {m.actions && m.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {m.actions.map((act) => (
                      <button
                        key={act.to}
                        onClick={() => {
                          navigate(act.to);
                          setOpen(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-green-800 text-white px-3 py-1 text-xs font-semibold hover:bg-green-900"
                      >
                        {act.label}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}

                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {m.suggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => sendMessage(s)}
                        className="rounded-full bg-white border border-emerald-200 text-green-900 px-2.5 py-1 text-[11px] font-medium hover:bg-emerald-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-xs text-slate-500 italic px-1">
                {lang === 'hi' ? 'सोच रहा हूँ...' : lang === 'te' ? 'ఆలోచిస్తున్నాను...' : 'Thinking...'}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar with Voice Button */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 bg-white border-t border-emerald-100 flex items-center gap-2"
          >
            <VoiceSearchButton
              size="sm"
              onTranscript={(text) => {
                setInput(text);
                sendMessage(text);
              }}
            />
            <input
              className="input-field !py-2 text-sm"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                lang === 'hi'
                  ? 'यहाँ लिखें या माइक दबाएं...'
                  : lang === 'te'
                  ? 'ఇక్కడ రాయండి లేదా మైక్ నొక్కండి...'
                  : 'Type or tap mic to speak...'
              }
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-primary !p-2.5"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
