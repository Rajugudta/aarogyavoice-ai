import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const textToSpeechClient = new TextToSpeechClient();

app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

app.post('/api/voice/synthesize', async (req, res) => {
  const { text, languageCode, speakingRate } = req.body ?? {};
  if (
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 2000 ||
    !['en-IN', 'kn-IN'].includes(languageCode)
  ) {
    res.status(400).json({ error: 'Provide text and a supported language code.' });
    return;
  }

  const rate = typeof speakingRate === 'number'
    ? Math.max(0.78, Math.min(1.12, speakingRate))
    : 0.94;

  try {
    const [response] = await textToSpeechClient.synthesizeSpeech({
      input: { text: text.trim() },
      voice: {
        languageCode,
        ssmlGender: 'FEMALE',
        ...(languageCode === 'en-IN' ? { name: 'en-IN-Neural2-A' } : {}),
      },
      audioConfig: {
        audioEncoding: 'MP3',
        speakingRate: rate,
      },
    });

    if (!response.audioContent) {
      res.status(502).json({ error: 'Text-to-speech returned no audio.' });
      return;
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(response.audioContent));
  } catch (error) {
    console.error('Google Cloud Text-to-Speech error:', error);
    res.status(503).json({ error: 'Cloud text-to-speech is temporarily unavailable.' });
  }
});

app.post('/api/triage/analyze', async (req, res) => {
  try {
    const { transcript, patient, language, sensitivity } = req.body ?? {};

    if (!transcript || typeof transcript !== 'string' || transcript.trim().length < 5) {
      res.status(400).json({
        error: 'Please provide a symptom description of at least 5 characters.',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI triage key is not configured on the server. You can use the Clinical Protocol engine below or configure GEMINI_API_KEY in Settings > Secrets.',
        code: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    const systemInstruction = `You are AarogyaVoice AI, an expert clinical Emergency Severity Index (ESI) triage assistant.
Analyze the patient registration profile and spoken symptom transcript carefully.
Prioritize patient safety: escalate any life-threatening red flags (chest pain/pressure, dyspnea, neurological deficits, severe bleeding, anaphylaxis, syncope) immediately to Emergency (acuityScore 1 or 2, estimatedWaitMinutes 0).
Assign an appropriate department, physician (choose from Dr. Priya Sharma for Emergency/Cardiology, Dr. Vikram Mehta for Urgent/General Medicine/Pulmonology, or Nurse Kavita Rao for Self-Care), room number, concise physician clinical summary, calm patient guidance, and 2 relevant follow-up questions.
Keep all prose crisp, medically grounded, and empathetic.`;

    const prompt = `Patient Profile:
- Age: ${patient?.age ?? 'Unknown'}
- Gender: ${patient?.gender ?? 'Unknown'}
- Preferred Language: ${language ?? patient?.language ?? 'English'}
- Known Conditions / Allergies: ${patient?.knownConditions || 'None reported'}
- Acoustic Sensitivity Mode: ${sensitivity ?? 'High'}

Patient Voice Transcript:
"${transcript.trim()}"`;

    let response;
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                urgency: {
                  type: Type.STRING,
                  description: 'One of: Emergency, Urgent, Standard, Self-Care',
                },
                acuityScore: {
                  type: Type.INTEGER,
                  description: 'ESI acuity level from 1 (critical) to 5 (non-urgent)',
                },
                confidence: {
                  type: Type.INTEGER,
                  description: 'Clinical triage confidence percentage from 75 to 99',
                },
                chiefComplaint: {
                  type: Type.STRING,
                  description: 'Concise 2-5 word chief complaint',
                },
                extractedSymptoms: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      severity: { type: Type.STRING, description: 'High, Moderate, or Mild' },
                      duration: { type: Type.STRING },
                    },
                    required: ['name', 'severity', 'duration'],
                  },
                },
                redFlags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                recommendedDepartment: { type: Type.STRING },
                assignedDoctor: { type: Type.STRING },
                roomNumber: { type: Type.STRING },
                estimatedWaitMinutes: { type: Type.INTEGER },
                clinicalSummary: { type: Type.STRING },
                patientGuidance: { type: Type.STRING },
                followUpQuestions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'urgency',
                'acuityScore',
                'confidence',
                'chiefComplaint',
                'extractedSymptoms',
                'redFlags',
                'recommendedDepartment',
                'assignedDoctor',
                'roomNumber',
                'estimatedWaitMinutes',
                'clinicalSummary',
                'patientGuidance',
                'followUpQuestions',
              ],
            },
          },
        });
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : '';
        if (attempt === 0 && /(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED)/i.test(msg)) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        throw err;
      }
    }

    if (!response) {
      throw lastError;
    }

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({
        error: 'Gemini returned an empty response. Please retry or switch to Clinical ESI Protocol mode.',
        code: 'EMPTY_RESPONSE',
      });
      return;
    }

    const parsed = JSON.parse(rawText);
    const validUrgencies = new Set(['Emergency', 'Urgent', 'Standard', 'Self-Care']);
    const normalizedUrgency = validUrgencies.has(parsed.urgency) ? parsed.urgency : 'Standard';

    res.json({
      assessment: {
        ...parsed,
        urgency: normalizedUrgency,
        analysisSource: 'gemini-ai',
      },
    });
  } catch (err) {
    console.error('Gemini triage analysis error:', err);
    const rawMsg = err instanceof Error ? err.message : 'Unexpected server error';
    const isBusy = /(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand)/i.test(rawMsg);
    const friendlyError = isBusy
      ? 'Gemini AI is momentarily experiencing high demand. Please retry or run Clinical ESI Protocol screening.'
      : 'Unable to reach Gemini AI right now. You may retry or run Clinical ESI Protocol screening.';
    res.status(502).json({
      error: friendlyError,
      code: 'GEMINI_UPSTREAM_ERROR',
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AarogyaVoice AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
