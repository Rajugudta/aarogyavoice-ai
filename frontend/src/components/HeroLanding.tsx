import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Mic, ShieldCheck, Stethoscope, Activity } from 'lucide-react';
import { VoiceOrb } from './VoiceOrb';
import { AnimatedCounter } from './AnimatedCounter';
import { AppView } from '../types/triage';

interface HeroLandingProps {
  onStartTriage: () => void;
  onNavigate: (view: AppView) => void;
  activeQueueCount: number;
  reducedMotion?: boolean;
}

const HERO_IMAGE = '/src/assets/images/hero_clinical_lounge_1795775764639.jpg';
const DR_PRIYA_IMAGE = '/src/assets/images/doctor_ananya_portrait_1795775763766.jpg';
const DR_VIKRAM_IMAGE = '/src/assets/images/doctor_vikram_portrait_1795775764653.jpg';

const AMBIENT_PHRASES = [
  '"Severe chest tightness radiating to left arm for 20 minutes..."',
  '"High fever of 103°F since last night with persistent cough..."',
  '"Throbbing migraine headache with light sensitivity..."',
];

export function HeroLanding({
  onStartTriage,
  onNavigate,
  activeQueueCount,
  reducedMotion = false,
}: HeroLandingProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [priyaImgFailed, setPriyaImgFailed] = useState(false);
  const [vikramImgFailed, setVikramImgFailed] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIdx((prev) => (prev + 1) % AMBIENT_PHRASES.length);
    }, 3600);
    return () => clearInterval(interval);
  }, []);

  // Subtle floating ambient particles on hero canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced =
      reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 137) % 100) / 100,
      y: ((i * 89) % 100) / 100,
      r: 2 + (i % 4) * 1.2,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.00018 + (i % 5) * 0.00006)),
      vy: -0.00022 - (i % 3) * 0.00008,
      lime: i % 3 === 0,
    }));

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -0.05) p.y = 1.05;
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;

        ctx.beginPath();
        ctx.arc(p.x * rect.width, p.y * rect.height, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.lime
          ? 'rgba(186, 255, 57, 0.45)'
          : 'rgba(17, 17, 17, 0.07)';
        ctx.fill();
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return (
    <div className="relative overflow-hidden">
      {/* Subtle floating particle field */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-[680px]"
      />

      {/* Section 1: Hero Split */}
      <section className="relative max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Hero Copy */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col justify-between py-2"
          >
            <div>
              <p className="text-xs sm:text-sm font-medium text-[#6E6E6E] dark:text-neutral-400 tracking-wide mb-5">
                Voice-First Clinical Intake · ESI Priority Engine · Multilingual Screening
              </p>

              <h1
                className="font-display font-bold tracking-tight text-[#111111] dark:text-white leading-[1.06] mb-6"
                style={{
                  fontSize: 'clamp(2.4rem, 4.4vw, 4rem)',
                  textWrap: 'balance',
                }}
              >
                Calm, instant patient triage through natural voice.
              </h1>

              <p className="text-base sm:text-lg text-[#6E6E6E] dark:text-neutral-300 leading-relaxed max-w-xl mb-9">
                Patients speak naturally in their own language. AarogyaVoice AI
                listens, detects emergency red flags in seconds, and routes every
                case to the right clinical bay with a live priority queue pass.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onStartTriage}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#BAFF39] hover:bg-[#aee832] active:scale-[0.98] text-[#0D1107] font-semibold text-base transition-all duration-150 shadow-[0_10px_30px_-8px_rgba(186,255,57,0.85)] cursor-pointer whitespace-nowrap"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>Start Voice Triage</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('doctor')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-black/[0.12] dark:border-white/[0.16] text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] font-medium text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Stethoscope className="w-4 h-4" aria-hidden="true" />
                  <span>Open Doctor Console</span>
                </button>
              </div>
            </div>

            <div className="pt-10 mt-10 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-6 gap-y-1.5 text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400">
              <span>Live Queue Active · {activeQueueCount} Patients</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>ESI Level 1–5 Protocol</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>Zero Wait-Room Clipboard Forms</span>
            </div>
          </motion.div>

          {/* Right Focal Carrier: Interactive Voice Orb Glass Card */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 flex flex-col justify-between rounded-[28px] glass-panel border border-black/[0.08] dark:border-white/[0.1] p-7 sm:p-8 soft-card-shadow"
          >
            <div className="flex items-center justify-between text-xs text-[#6E6E6E] dark:text-neutral-400">
              <span className="font-medium text-[#111111] dark:text-white">
                Acoustic Triage Core
              </span>
              <span className="font-mono-tabular">Ready · 48 kHz</span>
            </div>

            <div className="py-8 flex flex-col items-center justify-center">
              <VoiceOrb state="idle" size="lg" reducedMotion={reducedMotion} />
            </div>

            <div className="rounded-2xl bg-[#F6F8F5] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] p-4">
              <div className="flex items-center justify-between text-xs text-[#6E6E6E] dark:text-neutral-400 mb-1.5">
                <span>Live Acoustic Sample</span>
                <span className="font-mono-tabular">Auto-Screening</span>
              </div>
              <p className="text-sm font-medium text-[#111111] dark:text-white leading-snug min-h-[2.5rem]">
                {AMBIENT_PHRASES[phraseIdx]}
              </p>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Quantified Proof Strip */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 rounded-[24px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08] p-6 sm:p-8">
          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-white">
              <AnimatedCounter target={38} suffix="s" />
            </div>
            <p className="text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
              Median voice intake duration
            </p>
          </div>
          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-white">
              <AnimatedCounter target={98.4} decimals={1} suffix="%" />
            </div>
            <p className="text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
              Red-flag escalation accuracy
            </p>
          </div>
          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-white">
              <AnimatedCounter target={6} />
            </div>
            <p className="text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
              Regional & English voice profiles
            </p>
          </div>
          <div>
            <div className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-white">
              <AnimatedCounter target={24} suffix="/7" />
            </div>
            <p className="text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
              Continuous emergency routing
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Architectural Clinical Showcase + 3-Step Mechanism */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 rounded-[28px] overflow-hidden border border-black/[0.07] dark:border-white/[0.08] bg-[#F4F6F3] dark:bg-[#161916] min-h-[300px]">
            {!heroImgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit minimalist AarogyaVoice clinical triage reception lounge"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover min-h-[300px]"
              />
            ) : (
              <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F7F9F5] to-[#EAEFE5] dark:from-[#161A16] dark:to-[#101210]">
                <Activity className="w-10 h-10 text-[#6E6E6E] mb-3" aria-hidden="true" />
                <p className="font-display font-semibold text-[#111111] dark:text-white">
                  AarogyaVoice Clinical Lounge
                </p>
                <p className="text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
                  Calm, noise-isolated voice intake bays
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                Designed like a calm conversation, engineered for acute care.
              </h2>
              <p className="text-sm sm:text-base text-[#6E6E6E] dark:text-neutral-300 leading-relaxed">
                Every patient moves from arrival to clinician visibility in three structured steps without paper forms or bottlenecks.
              </p>
            </div>

            <div className="divide-y divide-black/[0.07] dark:divide-white/[0.08] border-y border-black/[0.07] dark:border-white/[0.08]">
              <div className="py-5">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#111111] dark:text-white">
                  01. Rapid Patient Check-In
                </h3>
                <p className="text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
                  Capture essential demographics, preferred language, and known medical history in under 15 seconds.
                </p>
              </div>
              <div className="py-5">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#111111] dark:text-white">
                  02. Acoustic Symptom Assessment
                </h3>
                <p className="text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
                  Real-time microphone capture and live transcript extract severity, onset duration, and emergency red flags.
                </p>
              </div>
              <div className="py-5">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#111111] dark:text-white">
                  03. Priority Queue Pass & Physician Sync
                </h3>
                <p className="text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
                  Emergency cases bypass standard waiting rooms while digital passes stream directly to the Doctor Console.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Clinical Oversight Team */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white">
              Clinician-in-the-loop oversight
            </h2>
            <p className="text-sm sm:text-base text-[#6E6E6E] dark:text-neutral-400 mt-1">
              Every AI-generated ESI score is paired with live physician triage review.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('doctor')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#111111] dark:text-white hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Inspect Live Doctor Queue</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Physician 1 */}
          <div className="flex items-center gap-5 p-6 rounded-[24px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08]">
            <div className="w-20 h-20 rounded-2xl overflow-hidden shrink-0 bg-white dark:bg-neutral-800 border border-black/[0.06]">
              {!priyaImgFailed ? (
                <img
                  src={DR_PRIYA_IMAGE}
                  alt="Dr. Priya Sharma, Chief Emergency Physician"
                  referrerPolicy="no-referrer"
                  onError={() => setPriyaImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display font-bold text-lg text-[#111111]">
                  PS
                </div>
              )}
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#111111] dark:text-white">
                Dr. Priya Sharma, MD
              </h3>
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-0.5">
                Chief Emergency Physician · Cardiology & Resuscitation Bay
              </p>
              <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 mt-2 leading-snug">
                “Instant voice red-flag extraction cuts door-to-ECG assessment lag by over 60% during peak intake.”
              </p>
            </div>
          </div>

          {/* Physician 2 */}
          <div className="flex items-center gap-5 p-6 rounded-[24px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08]">
            <div className="w-20 h-20 rounded-2xl overflow-hidden shrink-0 bg-white dark:bg-neutral-800 border border-black/[0.06]">
              {!vikramImgFailed ? (
                <img
                  src={DR_VIKRAM_IMAGE}
                  alt="Dr. Vikram Mehta, Acute Triage Lead"
                  referrerPolicy="no-referrer"
                  onError={() => setVikramImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display font-bold text-lg text-[#111111]">
                  VM
                </div>
              )}
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#111111] dark:text-white">
                Dr. Vikram Mehta, MD
              </h3>
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-0.5">
                Acute Care Lead · Pulmonology & Outpatient Suite B
              </p>
              <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 mt-2 leading-snug">
                “Structured transcripts give physicians immediate clinical context before the patient even enters the room.”
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-black/[0.06] dark:border-white/[0.08] py-8">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#111111] dark:text-[#BAFF39]" aria-hidden="true" />
            <span>AarogyaVoice AI · Clinical Decision Support Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="hover:text-[#111111] dark:hover:text-white cursor-pointer"
            >
              Reports
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="hover:text-[#111111] dark:hover:text-white cursor-pointer"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={onStartTriage}
              className="font-semibold text-[#111111] dark:text-white hover:underline cursor-pointer"
            >
              Begin Triage
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
