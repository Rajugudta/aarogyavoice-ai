export interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [alternativeIndex: number]: { transcript: string; confidence: number };
    };
  };
}

export interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

export interface VoiceProvider {
  getRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null;
  speak(text: string, locale: string, rate: number): Promise<void>;
  cancelSpeech(): void;
  supportsSpeechOutput(): boolean;
}

function findVoice(locale: string): SpeechSynthesisVoice | undefined {
  const normalizedLocale = locale.toLowerCase();
  const languageCode = normalizedLocale.split('-')[0];
  const voices = window.speechSynthesis.getVoices();

  return (
    voices.find((voice) => voice.lang.toLowerCase() === normalizedLocale) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(`${languageCode}-`))
  );
}

class CloudVoiceProvider implements VoiceProvider {
  private requestController: AbortController | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private audioUrl: string | null = null;
  private finishAudio: (() => void) | null = null;
  private finishBrowserSpeech: (() => void) | null = null;

  getRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
    if (typeof window === 'undefined') return null;
    const browserWindow = window as typeof window & {
      SpeechRecognition?: BrowserSpeechRecognitionConstructor;
      webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
    };
    return browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition ?? null;
  }

  async speak(text: string, locale: string, rate: number): Promise<void> {
    this.cancelSpeech();
    const controller = new AbortController();
    this.requestController = controller;

    try {
      if (!['en-IN', 'kn-IN'].includes(locale)) {
        throw new Error('Cloud TTS is not configured for this locale.');
      }
      const response = await fetch('/api/voice/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          languageCode: locale,
          speakingRate: rate,
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Cloud TTS request failed.');

      const audioBlob = await response.blob();
      if (controller.signal.aborted) return;
      await this.playAudio(audioBlob);
    } catch {
      if (!controller.signal.aborted) {
        await this.speakInBrowser(text, locale, rate);
      }
    } finally {
      if (this.requestController === controller) this.requestController = null;
    }
  }

  cancelSpeech(): void {
    this.requestController?.abort();
    this.requestController = null;
    if (this.supportsSpeechOutput()) window.speechSynthesis.cancel();
    this.finishBrowserSpeech?.();
    this.finishBrowserSpeech = null;
    this.audioElement?.pause();
    this.audioElement = null;
    this.finishAudio?.();
    this.finishAudio = null;
    if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
    this.audioUrl = null;
  }

  supportsSpeechOutput(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  private playAudio(blob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
      const audioUrl = URL.createObjectURL(blob);
      const audio = new Audio(audioUrl);
      this.audioUrl = audioUrl;
      this.audioElement = audio;

      const cleanup = () => {
        if (this.audioElement === audio) this.audioElement = null;
        if (this.audioUrl === audioUrl) {
          URL.revokeObjectURL(audioUrl);
          this.audioUrl = null;
        }
        this.finishAudio = null;
      };

      this.finishAudio = () => {
        cleanup();
        resolve();
      };
      audio.onended = () => this.finishAudio?.();
      audio.onerror = () => {
        cleanup();
        reject(new Error('Cloud audio could not be played.'));
      };
      audio.play().catch((error: unknown) => {
        cleanup();
        reject(error);
      });
    });
  }

  private speakInBrowser(text: string, locale: string, rate: number): Promise<void> {
    if (!this.supportsSpeechOutput()) return Promise.resolve();

    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      utterance.rate = Math.max(0.78, Math.min(1.12, rate));
      const voice = findVoice(locale);
      if (voice) utterance.voice = voice;

      const finish = () => {
        this.finishBrowserSpeech = null;
        resolve();
      };
      this.finishBrowserSpeech = finish;
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });
  }
}

export const voiceProvider: VoiceProvider = new CloudVoiceProvider();
