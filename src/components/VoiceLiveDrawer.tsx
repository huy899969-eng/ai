import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Save, Volume2, X } from 'lucide-react';
import { getOptionalIdToken } from '../lib/firebase.ts';
import { getStrings } from '../shared/i18n.ts';
import type { SupportedLanguage, VoicePreset } from '../shared/types.ts';
import {
  computeAudioRms,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from '../utils/audio.ts';

interface TranscriptEntry {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
}

interface VoiceLiveDrawerProps {
  isOpen: boolean;
  language: SupportedLanguage;
  onClose: () => void;
  onSaveTranscript: (entries: TranscriptEntry[]) => void;
}

export function VoiceLiveDrawer({
  isOpen,
  language,
  onClose,
  onSaveTranscript,
}: VoiceLiveDrawerProps) {
  const strings = getStrings(language);
  const [voices, setVoices] = useState<VoicePreset[]>([
    { id: 'Zephyr', name: 'Zephyr', description: 'Warm, clear & conversational' },
    { id: 'Kore', name: 'Kore', description: 'Calm & balanced' },
    { id: 'Puck', name: 'Puck', description: 'Bright & energetic' },
  ]);
  const [selectedVoice, setSelectedVoice] = useState('Zephyr');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [aiLevel, setAiLevel] = useState(0);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mutedRef = useRef(false);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { voices?: VoicePreset[] } | null) => {
        if (data?.voices && data.voices.length > 0) {
          setVoices(data.voices);
        }
      })
      .catch(() => {
        // Keep defaults
      });
  }, [isOpen]);

  const stopSession = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      void outputCtxRef.current.close();
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    nextStartTimeRef.current = 0;
    setMicLevel(0);
    setAiLevel(0);
    setStatus('idle');
  };

  useEffect(() => {
    if (!isOpen) {
      stopSession();
    }
    return () => {
      stopSession();
    };
  }, [isOpen]);

  const appendTranscript = (speaker: 'user' | 'assistant', chunk: string) => {
    const clean = chunk.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.replace(/\s+/g, ' ') },
        ];
      }
      return [...prev, { id: `${Date.now()}_${Math.random()}`, speaker, text: clean }];
    });
  };

  const playOutputChunk = (base64Pcm: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const float32 = pcm16Base64ToFloat32(base64Pcm);
    if (float32.length === 0) return;

    setAiLevel(computeAudioRms(float32));

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setAiLevel(0);
      }
    };
  };

  const startSession = async () => {
    setErrorText(null);
    setStatus('connecting');
    setTranscripts([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const token = await getOptionalIdToken();
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        lang: language,
        voice: selectedVoice,
      });
      if (token) params.set('token', token);

      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live?${params.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as {
          type?: string;
          data?: string;
          text?: string;
          error?: string;
        };
        if (msg.type === 'ready') {
          setStatus('connected');
        } else if (msg.type === 'audio' && msg.data) {
          playOutputChunk(msg.data);
        } else if (msg.type === 'inputTranscript' && msg.text) {
          appendTranscript('user', msg.text);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          appendTranscript('assistant', msg.text);
        } else if (msg.type === 'interrupted') {
          for (const src of activeSourcesRef.current) {
            try {
              src.stop();
            } catch {
              // Ignore
            }
          }
          activeSourcesRef.current.clear();
          if (outputCtxRef.current) {
            nextStartTimeRef.current = outputCtxRef.current.currentTime;
          }
          setAiLevel(0);
        } else if (msg.type === 'error') {
          setErrorText(msg.error || 'Voice connection error.');
          setStatus('error');
        } else if (msg.type === 'closed') {
          stopSession();
        }
      };

      ws.onerror = () => {
        setErrorText('Unable to connect to real-time voice stream.');
        setStatus('error');
      };

      ws.onopen = () => {
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (mutedRef.current || ws.readyState !== WebSocket.OPEN) {
            setMicLevel(0);
            return;
          }
          const samples = e.inputBuffer.getChannelData(0);
          setMicLevel(computeAudioRms(samples));
          const audioBase64 = float32ToPcm16Base64(samples);
          ws.send(JSON.stringify({ type: 'audio', audio: audioBase64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access is required for Live Voice.';
      setErrorText(msg);
      setStatus('error');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xl flex flex-col max-h-[88vh]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2
              id="voice-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              {strings.voiceTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {strings.voiceSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSession();
              onClose();
            }}
            aria-label="Close live voice drawer"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <label
              htmlFor="voice-preset-select"
              className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0"
            >
              {strings.voiceSelectLabel}
            </label>
            <select
              id="voice-preset-select"
              value={selectedVoice}
              disabled={status === 'connected' || status === 'connecting'}
              onChange={(e) => setSelectedVoice(e.target.value)}
              className="min-w-0 max-w-[260px] w-full truncate text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-50"
            >
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — {v.description}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
            {status === 'connecting' && strings.voiceConnecting}
            {status === 'connected' && strings.voiceConnected}
            {status === 'idle' && strings.voiceEnded}
          </span>
        </div>

        {/* Real-time RMS audio bar visualizer */}
        <div
          className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          data-testid="voice-audio-meters"
        >
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5" />
                {strings.voiceUserLabel}
              </span>
              <span className="tabular-nums font-mono">{Math.round(micLevel * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-transform duration-75 origin-left"
                style={{ transform: `scaleX(${Math.max(0.03, micLevel)})` }}
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                {strings.voiceAiLabel}
              </span>
              <span className="tabular-nums font-mono">{Math.round(aiLevel * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-transform duration-75 origin-left"
                style={{ transform: `scaleX(${Math.max(0.03, aiLevel)})` }}
              />
            </div>
          </div>
        </div>

        {errorText && (
          <div
            role="alert"
            className="mt-3 p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300"
          >
            {errorText}
          </div>
        )}

        <div className="mt-4 flex-1 min-h-[160px] overflow-y-auto space-y-2.5 pr-1">
          {transcripts.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-8">
              {status === 'connected'
                ? strings.voiceConnected
                : status === 'connecting'
                  ? strings.voiceConnecting
                  : strings.voiceSubtitle}
            </p>
          ) : (
            transcripts.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-lg text-sm ${
                  item.speaker === 'user'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white ml-6'
                    : 'bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50 text-slate-800 dark:text-slate-200 mr-6'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                  {item.speaker === 'user' ? strings.voiceUserLabel : strings.voiceAiLabel}
                </div>
                <p>{item.text}</p>
              </div>
            ))
          )}
        </div>

        <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {status === 'connected' || status === 'connecting' ? (
              <>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{muted ? strings.voiceUnmute : strings.voiceMute}</span>
                </button>
                <button
                  type="button"
                  onClick={stopSession}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>{strings.voiceStop}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={startSession}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Phone className="w-4 h-4" />
                <span>{strings.voiceStart}</span>
              </button>
            )}
          </div>

          {transcripts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSaveTranscript(transcripts);
                stopSession();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{strings.voiceSaveToChat}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
