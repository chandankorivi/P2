import React, { useState, useRef } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

interface VoiceSearchButtonProps {
  onTranscript: (text: string) => void;
  className?: string;
  size?: 'sm' | 'md';
  label?: string;
}

export function VoiceSearchButton({
  onTranscript,
  className = '',
  size = 'md',
  label,
}: VoiceSearchButtonProps) {
  const { lang } = useLanguage();
  const { notifyError, notifySuccess } = useAuth();
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const speechLang = lang === 'hi' ? 'hi-IN' : lang === 'te' ? 'te-IN' : 'en-IN';

  const startOrStop = () => {
    const win = window as any;
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      notifyError(
        'Voice search is not supported in this browser. Please use Google Chrome or Edge.'
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = speechLang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = String(event?.results?.[0]?.[0]?.transcript || '').trim();
        if (transcript) {
          onTranscript(transcript);
          notifySuccess(`Heard: "${transcript}"`);
        }
      };

      rec.onerror = (event: any) => {
        setListening(false);
        if (event?.error === 'not-allowed') {
          notifyError('Microphone permission denied. Please allow mic access to use voice search.');
        } else if (event?.error !== 'aborted') {
          notifyError('Could not hear clearly. Please try speaking again.');
        }
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      notifyError('Could not start voice search. Please try again.');
    }
  };

  const sizeClass =
    size === 'sm' ? 'p-2 rounded-lg' : 'p-2.5 rounded-xl';

  return (
    <button
      type="button"
      onClick={startOrStop}
      title={
        listening
          ? 'Stop listening'
          : lang === 'hi'
          ? 'बोलकर खोजें'
          : lang === 'te'
          ? 'మాట్లాడి వెతకండి'
          : 'Voice Search'
      }
      aria-label={label || 'Voice Search'}
      className={`inline-flex items-center justify-center gap-1.5 border transition shrink-0 ${sizeClass} ${
        listening
          ? 'bg-rose-600 border-rose-600 text-white animate-pulse shadow-sm'
          : 'bg-emerald-50 border-emerald-200 text-green-800 hover:bg-emerald-100'
      } ${className}`}
    >
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      {label && <span className="text-xs font-semibold hidden sm:inline">{listening ? 'Listening...' : label}</span>}
    </button>
  );
}
