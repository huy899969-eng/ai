import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { Modality, type LiveServerMessage } from '@google/genai';
import dotenv from 'dotenv';
import {
  ai,
  liveAi,
  ttsAi,
  getGeminiApiKey,
  buildSystemInstruction,
  buildChatContents,
  getThinkingLevel,
} from './server/gemini.ts';
import { verifyBearerToken } from './server/auth.ts';
import {
  clampMessageContent,
  extractGroundingSources,
  formatApiErrorMessage,
  isSupportedLanguage,
  MAX_SYSTEM_PROMPT_LENGTH,
} from './src/shared/validation.ts';
import type {
  AssistantMode,
  ChatTurnInput,
  SupportedLanguage,
  TextAttachment,
  VoicePreset,
} from './src/shared/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
let searchQuotaBlockedUntil = 0;
let primaryModelBlockedUntil = 0;
const CURATED_VOICES: VoicePreset[] = [
  { id: 'Zephyr', name: 'Zephyr', description: 'Warm, clear & conversational' },
  { id: 'Kore', name: 'Kore', description: 'Calm, expressive & balanced' },
  { id: 'Puck', name: 'Puck', description: 'Energetic & bright' },
  { id: 'Charon', name: 'Charon', description: 'Deep & composed' },
  { id: 'Fenrir', name: 'Fenrir', description: 'Crisp & articulate' },
];

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/voices', async (_req, res) => {
  try {
    if (!getGeminiApiKey()) {
      res.json({ voices: CURATED_VOICES });
      return;
    }
    const result = await liveAi.voices.list({
      type: ['prebuilt'],
      page_size: 20,
    });
    const list = (result.voices ?? []).slice(0, 12).map((v) => {
      const rawDesc = String(v.description ?? v.accent ?? 'Preset voice').trim();
      const shortDesc = rawDesc.length > 36 ? `${rawDesc.slice(0, 33).trimEnd()}...` : rawDesc;
      return {
        id: v.id ?? 'Zephyr',
        name: v.display_name ?? v.id ?? 'Zephyr',
        description: shortDesc,
      };
    });
    res.json({ voices: list.length > 0 ? list : CURATED_VOICES });
  } catch (error) {
    console.warn('Falling back to curated voices:', error instanceof Error ? error.message : error);
    res.json({ voices: CURATED_VOICES });
  }
});

app.post('/api/chat/stream', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const decoded = await verifyBearerToken(authHeader);
    if (!decoded) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
  }

  if (!getGeminiApiKey()) {
    res.status(503).json({
      error:
        'Missing GEMINI_API_KEY. Set GEMINI_API_KEY in Render Environment Variables (or AI Studio Settings > Secrets) and redeploy.',
    });
    return;
  }

  const body = req.body as {
    message?: unknown;
    history?: unknown;
    language?: unknown;
    mode?: unknown;
    useSearch?: unknown;
    deepThinking?: unknown;
    systemPrompt?: unknown;
    image?: { data?: unknown; mimeType?: unknown };
    textAttachment?: { name?: unknown; content?: unknown };
  };

  if (typeof body.message !== 'string' || body.message.trim().length === 0) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const language: SupportedLanguage =
    typeof body.language === 'string' && isSupportedLanguage(body.language)
      ? body.language
      : 'vi';
  const mode: AssistantMode =
    typeof body.mode === 'string' &&
    ['general', 'coder', 'translator', 'analyst'].includes(body.mode)
      ? (body.mode as AssistantMode)
      : 'general';
  const useSearch = body.useSearch !== false;
  const deepThinking = body.deepThinking === true;
  const customPrompt =
    typeof body.systemPrompt === 'string'
      ? body.systemPrompt.slice(0, MAX_SYSTEM_PROMPT_LENGTH)
      : undefined;

  const cleanMessage = clampMessageContent(body.message.trim());

  const history: ChatTurnInput[] = Array.isArray(body.history)
    ? body.history
        .filter(
          (item): item is ChatTurnInput =>
            Boolean(item) &&
            typeof item === 'object' &&
            ((item as ChatTurnInput).role === 'user' ||
              (item as ChatTurnInput).role === 'assistant') &&
            typeof (item as ChatTurnInput).content === 'string',
        )
        .map((item) => ({
          role: item.role,
          content: clampMessageContent(item.content),
        }))
    : [];

  let imageAttachment: { data: string; mimeType: string } | undefined;
  if (
    body.image &&
    typeof body.image.data === 'string' &&
    typeof body.image.mimeType === 'string' &&
    /^image\/(png|jpeg|jpg|webp|gif)$/.test(body.image.mimeType)
  ) {
    imageAttachment = {
      data: body.image.data,
      mimeType: body.image.mimeType,
    };
  }

  let textAttachment: TextAttachment | undefined;
  if (
    body.textAttachment &&
    typeof body.textAttachment.name === 'string' &&
    typeof body.textAttachment.content === 'string' &&
    body.textAttachment.content.length > 0
  ) {
    textAttachment = {
      name: body.textAttachment.name.trim().slice(0, 120) || 'attachment.txt',
      content: body.textAttachment.content.slice(0, 24000),
    };
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (payload: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const contents = buildChatContents(
      history,
      cleanMessage,
      imageAttachment,
      textAttachment,
    );
    const systemInstruction = buildSystemInstruction(language, customPrompt, mode);

    const runStream = async (modelName: string, enableSearchTool: boolean) => {
      const responseStream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          systemInstruction,
          ...(modelName === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: getThinkingLevel(deepThinking) } }
            : {}),
          ...(enableSearchTool ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });

      const allRawChunks: unknown[] = [];
      let streamedAnyText = false;

      for await (const chunk of responseStream) {
        if (chunk.text) {
          streamedAnyText = true;
          sendEvent({ type: 'chunk', text: chunk.text });
        }
        const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (Array.isArray(groundingChunks)) {
          allRawChunks.push(...groundingChunks);
        }
      }

      const sources = extractGroundingSources(allRawChunks);
      if (sources.length > 0) {
        sendEvent({ type: 'sources', sources });
      }
      return streamedAnyText;
    };

    const now = Date.now();
    const initialModel =
      now < primaryModelBlockedUntil ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen';
    const shouldSearch = useSearch && now >= searchQuotaBlockedUntil;

    if (useSearch && !shouldSearch) {
      sendEvent({ type: 'notice', code: 'search_quota_fallback' });
    }

    const isRetryableError = (err: unknown) => {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      const formatted = formatApiErrorMessage(err);
      return /429|503|quota|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand|overloaded/i.test(
        `${raw} ${formatted}`,
      );
    };

    const isQuotaError = (err: unknown) => {
      const raw = err instanceof Error ? err.message : String(err ?? '');
      const formatted = formatApiErrorMessage(err);
      return /429|quota|RESOURCE_EXHAUSTED/i.test(`${raw} ${formatted}`);
    };

    try {
      await runStream(initialModel, shouldSearch);
    } catch (primaryErr) {
      if (isRetryableError(primaryErr)) {
        if (shouldSearch && isQuotaError(primaryErr)) {
          searchQuotaBlockedUntil = Date.now() + 5 * 60 * 1000;
          sendEvent({ type: 'notice', code: 'search_quota_fallback' });
          try {
            await runStream(initialModel, false);
            sendEvent({ type: 'done' });
            res.end();
            return;
          } catch (noSearchErr) {
            if (!isRetryableError(noSearchErr)) {
              throw noSearchErr;
            }
          }
        }
        if (initialModel === 'gemini-4-hydrogen') {
          primaryModelBlockedUntil = Date.now() + 2 * 60 * 1000;
          await runStream('gemini-3.5-flash-lite', false);
        } else {
          // One brief retry on transient 503 if already using fallback model
          await new Promise((r) => setTimeout(r, 600));
          await runStream('gemini-3.5-flash-lite', false);
        }
      } else {
        throw primaryErr;
      }
    }

    sendEvent({ type: 'done' });
    res.end();
  } catch (error) {
    console.error('Gemini chat stream failed:', error);
    const message = formatApiErrorMessage(error);
    sendEvent({ type: 'error', error: message });
    res.end();
  }
});

app.post('/api/tts', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const decoded = await verifyBearerToken(authHeader);
    if (!decoded) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
  }

  if (!getGeminiApiKey()) {
    res.status(503).json({
      error:
        'Missing GEMINI_API_KEY. Set GEMINI_API_KEY in Render Environment Variables (or AI Studio Settings > Secrets) and redeploy.',
    });
    return;
  }

  const body = req.body as { text?: unknown; voiceName?: unknown };
  if (typeof body.text !== 'string' || body.text.trim().length === 0) {
    res.status(400).json({ error: 'Text is required for speech synthesis.' });
    return;
  }

  const cleanText = body.text.trim().slice(0, 2500);
  const voiceName =
    typeof body.voiceName === 'string' && /^[a-zA-Z0-9_\-]{2,40}$/.test(body.voiceName)
      ? body.voiceName
      : 'Zephyr';

  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: 'Clear, natural, warm conversational tone',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'No audio returned by speech model.' });
      return;
    }
    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (error) {
    console.error('TTS generation error:', error);
    res.status(500).json({
      error: formatApiErrorMessage(error),
    });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  // WebSocket bridge for Gemini Live API (gemini-4-live)
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/live' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url ?? '/ws/live', `http://${req.headers.host ?? 'localhost'}`);
    const token = reqUrl.searchParams.get('token');
    if (token) {
      const verified = await verifyBearerToken(`Bearer ${token}`);
      if (!verified) {
        clientWs.send(JSON.stringify({ type: 'error', error: 'Invalid authentication token.' }));
        clientWs.close();
        return;
      }
    }

    if (!getGeminiApiKey()) {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          error:
            'Missing GEMINI_API_KEY. Set GEMINI_API_KEY in Render Environment Variables (or AI Studio Settings > Secrets) and redeploy.',
        }),
      );
      clientWs.close();
      return;
    }

    const rawLang = reqUrl.searchParams.get('lang') ?? 'vi';
    const language: SupportedLanguage = isSupportedLanguage(rawLang) ? rawLang : 'vi';
    const rawVoice = reqUrl.searchParams.get('voice') ?? 'Zephyr';
    const voiceName = /^[a-zA-Z0-9_\-]{2,40}$/.test(rawVoice) ? rawVoice : 'Zephyr';

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;

    try {
      liveSession = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: buildSystemInstruction(language),
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'ready' }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                }),
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                }),
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: 'audio',
                    data: part.inlineData.data,
                  }),
                );
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turnComplete' }));
            }
          },
          onerror: (err) => {
            console.error('Gemini Live error:', err);
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  error: 'Live voice session encountered an error.',
                }),
              );
            }
          },
          onclose: () => {
            if (!isClosing && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'closed' }));
              clientWs.close();
            }
          },
        },
      });
    } catch (error) {
      console.error('Failed to connect to Gemini Live:', error);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            error:
              error instanceof Error
                ? error.message
                : 'Failed to initialize Gemini Live voice session.',
          }),
        );
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          audio?: string;
          text?: string;
        };
        if (msg.type === 'audio' && typeof msg.audio === 'string' && msg.audio.length > 0) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          liveSession.sendRealtimeInput({
            text: msg.text.trim().slice(0, 1000),
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      try {
        liveSession?.close();
      } catch {
        // Already closed
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
