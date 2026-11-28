import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import {
  PatientRegistrationData,
  TranscriptEntry,
  TriageAssessment,
  TriageSettings,
} from '../types/triage';
import { VOICE_SAMPLE_SCENARIOS } from '../data/seedCases';
import { analyzeTriage, submitVoiceTranscript } from '../services/api';
import { BrowserSpeechRecognition, voiceProvider } from '../services/voiceProvider';
import { evaluateClinicalRules, selectSafeTriageAssessment } from '../utils/triageEngine';
import { VoiceOrb } from './VoiceOrb';
import { TriageStepper } from './TriageStepper';

interface VoiceAssessmentProps {
  patient: PatientRegistrationData;
  patientId: string | number | null;
  settings: TriageSettings;
  onBackToRegister: () => void;
  onAnalysisComplete: (
    transcriptEntries: TranscriptEntry[],
    rawTranscript: string,
    assessment: TriageAssessment
  ) => Promise<void>;
}

const WAVE_BAR_COUNT = 28;

const LANGUAGE_TO_BCP47: Record<string, string> = {
  English: 'en-IN',
  Kannada: 'kn-IN',
  Hindi: 'hi-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Marathi: 'mr-IN',
  Bengali: 'bn-IN',
};

const VOICE_PROMPTS: Record<'English' | 'Kannada', string[]> = {
  English: ['Hello, what symptoms do you have?', 'How are you feeling now?'],
  Kannada: ['ನಮಸ್ಕಾರ, ನಿಮಗೆ ಯಾವ ಲಕ್ಷಣಗಳಿವೆ?', 'ಈಗ ನಿಮಗೆ ಹೇಗನಿಸುತ್ತಿದೆ?'],
};

export function VoiceAssessment({
  patient,
  patientId,
  settings,
  onBackToRegister,
  onAnalysisComplete,
}: VoiceAssessmentProps) {
  const [isListening, setIsListening] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisPhase, setAnalysisPhase] = useState('Extracting acoustic symptoms');
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [amplitude, setAmplitude] = useState(0.2);
  const [waveBars, setWaveBars] = useState<number[]>(
    Array.from({ length: WAVE_BAR_COUNT }, () => 0.18)
  );
  const [symptomInput, setSymptomInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([
    {
      id: 'intro-1',
      speaker: 'AarogyaVoice',
      text: VOICE_PROMPTS[patient.language === 'Kannada' ? 'Kannada' : 'English'][0],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const questionIndexRef = useRef(0);
  const greetingStartedRef = useRef(false);

  const stopAudioPipeline = () => {
    voiceProvider.cancelSpeech();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setIsListening(false);
    setInterimText('');
    setAmplitude(0.2);
    setWaveBars(Array.from({ length: WAVE_BAR_COUNT }, () => 0.18));
  };

  useEffect(() => {
    return () => stopAudioPipeline();
  }, []);

  const appendPatientUtterance = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setSymptomInput((prev) => (prev ? `${prev} ${clean}` : clean));
    setTranscriptEntries((prev) => [
      ...prev,
      {
        id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        speaker: 'Patient',
        text: clean,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const startSpeechRecognition = () => {
    const SpeechRecognitionCtor = voiceProvider.getRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setMicNotice(
        'Speech recognition is unavailable in this browser. Type your symptoms in the text field below.'
      );
      setIsListening(false);
      return;
    }

    const rec = new SpeechRecognitionCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = LANGUAGE_TO_BCP47[patient.language] || 'en-IN';
    rec.onresult = (event) => {
      let interim = '';
      let finalPhrase = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const phrase = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalPhrase += `${phrase} `;
        } else {
          interim += phrase;
        }
      }
      setInterimText(interim);

      const cleanPhrase = finalPhrase.trim();
      if (!cleanPhrase) return;

      appendPatientUtterance(cleanPhrase);
      if (questionIndexRef.current === 0) {
        questionIndexRef.current = 1;
        rec.stop();
        setIsListening(false);

        const followUp = VOICE_PROMPTS[
          patient.language === 'Kannada' ? 'Kannada' : 'English'
        ][1];
        setTranscriptEntries((prev) => [
          ...prev,
          {
            id: `assistant-${Date.now()}`,
            speaker: 'AarogyaVoice',
            text: followUp,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);

        void voiceProvider
          .speak(followUp, LANGUAGE_TO_BCP47[patient.language] || 'en-IN', 0.94)
          .then(() => startSpeechRecognition());
      } else {
        stopAudioPipeline();
      }
    };
    rec.onerror = () => {
      setMicNotice(
        'Live speech transcription paused. Feel free to edit or type symptoms directly below.'
      );
    };
    rec.onend = () => {
      setInterimText('');
    };
    try {
      rec.start();
      recognitionRef.current = rec;
      setIsListening(true);
    } catch {
      setMicNotice('Speech recognition could not start. Type your symptoms in the text field below.');
      setIsListening(false);
    }
  };

  const toggleMicrophone = async () => {
    if (isListening) {
      stopAudioPipeline();
      return;
    }

    setMicNotice(null);
    setApiError(null);

    if (!voiceProvider.getRecognitionConstructor()) {
      setMicNotice(
        'Speech recognition is unavailable in this browser. Type your symptoms in the text field below.'
      );
      return;
    }

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const audioCtx = new AudioContextCtor();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const sampleLoop = () => {
          analyser.getByteFrequencyData(dataArray);
          let total = 0;
          const bars: number[] = [];
          for (let i = 0; i < WAVE_BAR_COUNT; i++) {
            const val = dataArray[i % dataArray.length] / 255;
            total += val;
            bars.push(Math.max(0.15, Math.min(1, val * 1.4)));
          }
          setAmplitude(Math.min(1, (total / WAVE_BAR_COUNT) * 1.8));
          setWaveBars(bars);
          rafRef.current = requestAnimationFrame(sampleLoop);
        };
        rafRef.current = requestAnimationFrame(sampleLoop);
      }
    } catch {
      setMicNotice(
        'Microphone access is unavailable in this browser session. You can type your symptoms or choose a voice scenario below.'
      );
      startSpeechRecognition();
      return;
    }

    startSpeechRecognition();
  };

  useEffect(() => {
    if (greetingStartedRef.current) return;
    greetingStartedRef.current = true;

    const greeting = VOICE_PROMPTS[
      patient.language === 'Kannada' ? 'Kannada' : 'English'
    ][0];
    void voiceProvider
      .speak(greeting, LANGUAGE_TO_BCP47[patient.language] || 'en-IN', 0.94)
      .then(() => toggleMicrophone());
  }, [patient.language]);

  const simulateVoiceScenario = (scenarioTranscript: string) => {
    stopAudioPipeline();
    setMicNotice(null);
    setApiError(null);
    setSymptomInput(scenarioTranscript);
    setTranscriptEntries([
      transcriptEntries[0],
      {
        id: `pt-${Date.now()}`,
        speaker: 'Patient',
        text: scenarioTranscript,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);

    if (settings.ttsVoiceEnabled) {
      void voiceProvider.speak(
        patient.language === 'Kannada'
          ? 'ಲಕ್ಷಣಗಳನ್ನು ದಾಖಲಿಸಲಾಗಿದೆ. ಈಗ ವಿಶ್ಲೇಷಣೆ ಮಾಡಬಹುದು.'
          : 'Thank you. I have recorded your symptoms. We can analyze them now.',
        LANGUAGE_TO_BCP47[patient.language] || 'en-IN',
        1
      );
    }
  };

  const runAnalysis = async (mode: 'fastapi' | 'protocol' = 'fastapi') => {
    const cleanText = symptomInput.trim();
    if (cleanText.length < 5) {
      setApiError('Please speak, select a sample scenario, or type at least 5 characters describing your symptoms.');
      return;
    }

    stopAudioPipeline();
    setApiError(null);
    setIsAnalyzing(true);
    setAnalysisPhase('Parsing symptom timeline & severity');

    if (patientId === null) {
      setIsAnalyzing(false);
      setApiError('Patient registration is missing. Please return to registration and try again.');
      return;
    }

    const finalEntries: TranscriptEntry[] =
      transcriptEntries.some((e) => e.speaker === 'Patient')
        ? transcriptEntries
        : [
            ...transcriptEntries,
            {
              id: `pt-${Date.now()}`,
              speaker: 'Patient',
              text: cleanText,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ];

    try {
      const savedTranscript = await submitVoiceTranscript(patientId, cleanText);

      if (mode === 'protocol') {
        const localAssessment = evaluateClinicalRules(cleanText, Number(patient.age) || undefined);
        setIsAnalyzing(false);
        await onAnalysisComplete(finalEntries, cleanText, localAssessment);
        return;
      }

      setAnalysisPhase('Screening emergency red flags & ESI priority');
      const localAssessment = evaluateClinicalRules(cleanText, Number(patient.age) || undefined);
      const symptoms = savedTranscript.extracted_symptoms.length > 0
        ? savedTranscript.extracted_symptoms
        : localAssessment.extractedSymptoms.map((symptom) => symptom.name);
      const fastApiAssessment = await analyzeTriage(symptoms);
      const assessment = selectSafeTriageAssessment(fastApiAssessment, localAssessment);
      setIsAnalyzing(false);
      await onAnalysisComplete(finalEntries, cleanText, assessment);
    } catch (error) {
      setIsAnalyzing(false);
      setApiError(
        error instanceof Error
          ? error.message
          : 'Network error while connecting to the triage server. You can retry or run Clinical Protocol screening.'
      );
    }
  };

  const resetTranscript = () => {
    stopAudioPipeline();
    questionIndexRef.current = 0;
    setSymptomInput('');
    setApiError(null);
    setMicNotice(null);
    setTranscriptEntries([transcriptEntries[0]]);
  };

  return (
    <section className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <TriageStepper
        currentStep="voice"
        canAccessVoice={true}
        onStepClick={(step) => {
          if (step === 'register') onBackToRegister();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Animated Voice Orb + Acoustic Waveform + Mic Controls */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-5 rounded-[28px] glass-panel border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-8 soft-card-shadow flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-[#6E6E6E] dark:text-neutral-400">
            <span className="font-medium text-[#111111] dark:text-white">
              {patient.fullName} · {patient.age}y
            </span>
            <span>{patient.language} Intake</span>
          </div>

          <div className="py-6 flex flex-col items-center justify-center">
            <VoiceOrb
              state={isAnalyzing ? 'analyzing' : isListening ? 'listening' : 'idle'}
              amplitude={amplitude}
              size="lg"
              reducedMotion={settings.reducedMotion}
            />

            <p className="mt-5 text-sm font-medium text-[#111111] dark:text-white">
              {isAnalyzing
                ? analysisPhase
                : isListening
                  ? 'Listening to patient voice...'
                  : 'Tap microphone to begin speaking'}
            </p>

            {/* 28-bar Acoustic Waveform */}
            <div
              className="mt-5 h-10 flex items-center justify-center gap-1 w-full max-w-[260px]"
              aria-hidden="true"
            >
              {waveBars.map((bar, i) => (
                <span
                  key={i}
                  style={{
                    transform: `scaleY(${isListening ? bar : isAnalyzing ? 0.45 + (i % 3) * 0.2 : 0.2})`,
                  }}
                  className={`w-1 h-8 rounded-full transition-transform duration-100 origin-center ${
                    isListening || isAnalyzing
                      ? 'bg-[#111111] dark:bg-[#BAFF39]'
                      : 'bg-black/[0.14] dark:bg-white/[0.18]'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleMicrophone}
                disabled={isAnalyzing}
                className={`flex-1 inline-flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-full font-semibold text-sm transition-all cursor-pointer ${
                  isListening
                    ? 'bg-[#111111] text-white dark:bg-white dark:text-[#111111]'
                    : 'bg-[#BAFF39] hover:bg-[#aee832] text-[#0D1107] shadow-[0_8px_24px_-6px_rgba(186,255,57,0.8)]'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                    <span>Stop Microphone</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>Start Microphone</span>
                  </>
                )}
              </button>

              <button
                type="button"
                aria-label="Reset transcript"
                onClick={resetTranscript}
                disabled={isAnalyzing}
                className="w-12 h-12 rounded-full border border-black/[0.1] dark:border-white/[0.14] flex items-center justify-center text-[#6E6E6E] dark:text-neutral-300 hover:text-[#111111] dark:hover:text-white hover:bg-black/[0.04] cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {micNotice && (
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 text-center leading-snug">
                {micNotice}
              </p>
            )}
          </div>
        </motion.div>

        {/* Right: Live Transcript + Quick Scenarios + Symptom Editor + Analyze CTA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06 }}
          className="lg:col-span-7 rounded-[28px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-8 soft-card-shadow flex flex-col justify-between space-y-6"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#111111] dark:text-white">
                  Live Clinical Transcript
                </h1>
                <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-0.5">
                  Speak naturally or load a clinical voice scenario to test instant ESI routing.
                </p>
              </div>
              <span className="text-xs font-mono-tabular text-[#6E6E6E] dark:text-neutral-400">
                Sensitivity: {settings.voiceSensitivity}
              </span>
            </div>

            {/* Transcript Stream */}
            <div
              className="mt-4 space-y-3 max-h-[210px] overflow-y-auto pr-1"
              aria-live="polite"
            >
              {transcriptEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={`p-3.5 rounded-2xl text-sm ${
                    entry.speaker === 'AarogyaVoice'
                      ? 'bg-[#F6F8F5] dark:bg-white/[0.04] text-[#6E6E6E] dark:text-neutral-300'
                      : 'bg-[#F2FCE2] dark:bg-[#BAFF39]/10 text-[#111111] dark:text-white border border-[#BAFF39]/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs opacity-70 mb-1">
                    <span className="font-semibold">{entry.speaker}</span>
                    <span className="font-mono-tabular">{entry.timestamp}</span>
                  </div>
                  <p className="leading-relaxed">{entry.text}</p>
                </div>
              ))}
              {interimText && (
                <div className="p-3 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.03] text-sm text-[#6E6E6E] italic">
                  {interimText}...
                </div>
              )}
            </div>

            {/* Clinical Voice Scenarios */}
            <div className="mt-5">
              <p className="text-xs font-medium text-[#6E6E6E] dark:text-neutral-400 mb-2">
                Sample Patient Voice Scenarios
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {VOICE_SAMPLE_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => simulateVoiceScenario(sc.transcript)}
                    className="px-3.5 py-2.5 rounded-xl border border-black/[0.08] dark:border-white/[0.12] bg-[#FAFBF9] dark:bg-white/[0.03] hover:border-[#111111] dark:hover:border-[#BAFF39] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-[#111111] dark:text-white">
                      {sc.label}
                    </span>
                    <span className="text-[11px] text-[#6E6E6E] dark:text-neutral-400 shrink-0">
                      {sc.urgencyHint}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Transcript / Manual Entry */}
            <div className="mt-5">
              <label
                htmlFor="symptom-transcript"
                className="flex items-center justify-between text-xs font-medium text-[#6E6E6E] dark:text-neutral-400 mb-2"
              >
                <span>Symptom Statement (Editable before analysis)</span>
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{symptomInput.length} chars</span>
                </span>
              </label>
              <textarea
                id="symptom-transcript"
                rows={3}
                value={symptomInput}
                onChange={(e) => setSymptomInput(e.target.value)}
                placeholder="Describe symptoms, pain location, duration, fever, or breathing difficulty..."
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white placeholder:text-[#6E6E6E]/60 focus:outline-none focus:ring-2 focus:ring-[#BAFF39] resize-none"
              />
            </div>
          </div>

          {/* API Error / Fallback Choice */}
          {apiError && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-snug">{apiError}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runAnalysis('protocol')}
                  className="px-4 py-2 rounded-full bg-[#111111] dark:bg-[#BAFF39] text-white dark:text-[#0D1107] text-xs font-semibold cursor-pointer"
                >
                  Run Clinical ESI Protocol Instead
                </button>
                <button
                  type="button"
                  onClick={() => runAnalysis('fastapi')}
                  className="px-4 py-2 rounded-full border border-black/15 dark:border-white/20 text-xs font-medium cursor-pointer"
                >
                  Retry FastAPI Analysis
                </button>
              </div>
            </div>
          )}

          {/* Actions Footer */}
          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToRegister}
              disabled={isAnalyzing}
              className="text-sm font-medium text-[#6E6E6E] dark:text-neutral-400 hover:text-[#111111] dark:hover:text-white cursor-pointer whitespace-nowrap"
            >
              Edit Patient
            </button>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => runAnalysis('protocol')}
                disabled={isAnalyzing}
                className="px-4 py-3 rounded-full border border-black/[0.1] dark:border-white/[0.14] text-xs sm:text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] cursor-pointer whitespace-nowrap"
              >
                Quick ESI Screening
              </button>

              <button
                type="button"
                onClick={() => runAnalysis('fastapi')}
                disabled={isAnalyzing}
                className="inline-flex items-center gap-2 px-5 sm:px-6 py-3 rounded-full bg-[#BAFF39] hover:bg-[#aee832] disabled:opacity-70 text-[#0D1107] font-semibold text-sm transition-all shadow-[0_8px_24px_-6px_rgba(186,255,57,0.8)] cursor-pointer whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Analyzing Symptoms...</span>
                  </>
                ) : (
                  <>
                    <span>Analyze Symptoms</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
