import { motion } from 'motion/react';

interface VoiceOrbProps {
  state: 'idle' | 'listening' | 'analyzing' | 'ready';
  amplitude?: number; // 0 to 1
  size?: 'sm' | 'md' | 'lg';
  reducedMotion?: boolean;
}

export function VoiceOrb({
  state,
  amplitude = 0.25,
  size = 'lg',
  reducedMotion = false,
}: VoiceOrbProps) {
  const dimensions =
    size === 'sm'
      ? 'w-28 h-28'
      : size === 'md'
        ? 'w-44 h-44'
        : 'w-56 h-56 sm:w-64 sm:h-64';

  const coreScale =
    reducedMotion
      ? 1
      : state === 'listening'
        ? 1 + Math.min(0.28, amplitude * 0.35)
        : state === 'analyzing'
          ? [0.95, 1.08, 0.95]
          : [0.98, 1.03, 0.98];

  const ringScale =
    reducedMotion
      ? 1
      : state === 'listening'
        ? 1.12 + Math.min(0.35, amplitude * 0.45)
        : state === 'analyzing'
          ? [1.05, 1.24, 1.05]
          : [1.02, 1.09, 1.02];

  return (
    <div
      className={`relative flex items-center justify-center ${dimensions} select-none`}
      data-testid="ai-voice-orb"
      data-orb-state={state}
    >
      {/* Ambient soft outer aura */}
      <motion.div
        aria-hidden="true"
        animate={{
          scale: ringScale,
          opacity: state === 'listening' ? 0.55 : state === 'analyzing' ? 0.48 : 0.28,
        }}
        transition={
          state === 'listening'
            ? { duration: 0.12, ease: 'easeOut' }
            : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
        }
        className="absolute inset-0 rounded-full bg-[#BAFF39]/40 blur-2xl"
      />

      {/* Concentric acoustic halo ring 1 */}
      <motion.div
        aria-hidden="true"
        animate={
          reducedMotion
            ? {}
            : {
                rotate: 360,
                scale: state === 'listening' ? 1 + amplitude * 0.14 : 1,
              }
        }
        transition={{
          rotate: { duration: state === 'analyzing' ? 6 : 18, repeat: Infinity, ease: 'linear' },
          scale: { duration: 0.15 },
        }}
        className="absolute inset-3 rounded-full border border-[#BAFF39]/55 dark:border-[#BAFF39]/40"
        style={{
          background:
            'radial-gradient(circle at 30% 30%, rgba(186,255,57,0.22), rgba(255,255,255,0.05) 70%)',
        }}
      />

      {/* Concentric acoustic halo ring 2 */}
      <motion.div
        aria-hidden="true"
        animate={
          reducedMotion
            ? {}
            : {
                rotate: -360,
              }
        }
        transition={{
          duration: state === 'analyzing' ? 9 : 24,
          repeat: Infinity,
          ease: 'linear',
        }}
        className="absolute inset-6 rounded-full border border-dashed border-[#111111]/15 dark:border-white/20"
      />

      {/* Primary luminous AI core */}
      <motion.div
        animate={{ scale: coreScale }}
        transition={
          state === 'listening'
            ? { duration: 0.1, ease: 'easeOut' }
            : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
        }
        className="relative z-10 flex items-center justify-center w-[62%] h-[62%] rounded-full shadow-[0_14px_40px_-8px_rgba(186,255,57,0.7)] border border-white/80 dark:border-white/20 overflow-hidden"
        style={{
          background:
            state === 'analyzing'
              ? 'radial-gradient(circle at 35% 30%, #E7FFB8 0%, #BAFF39 45%, #7CC600 100%)'
              : 'radial-gradient(circle at 35% 30%, #F1FFD1 0%, #BAFF39 58%, #98E315 100%)',
        }}
      >
        {/* Inner specular glass highlight */}
        <div
          aria-hidden="true"
          className="absolute top-2 left-3 w-1/2 h-1/3 rounded-full bg-white/55 blur-[3px]"
        />

        {/* Minimal central acoustic waveform glyph */}
        <div className="relative z-10 flex items-center gap-1.5" aria-hidden="true">
          {[0.45, 0.85, 1, 0.72, 0.5].map((barWeight, idx) => (
            <motion.span
              key={idx}
              animate={
                reducedMotion
                  ? { scaleY: 0.6 }
                  : state === 'listening'
                    ? {
                        scaleY: [
                          0.35 + amplitude * barWeight * 0.4,
                          0.55 + amplitude * barWeight * 0.9,
                          0.35 + amplitude * barWeight * 0.4,
                        ],
                      }
                    : state === 'analyzing'
                      ? { scaleY: [0.35, 1.05, 0.35] }
                      : { scaleY: [0.45, 0.75 * barWeight + 0.2, 0.45] }
              }
              transition={{
                duration: state === 'listening' ? 0.32 : state === 'analyzing' ? 0.65 : 1.8,
                repeat: Infinity,
                delay: idx * 0.11,
                ease: 'easeInOut',
              }}
              className="w-1.5 h-8 rounded-full bg-[#0D1107]/85 origin-center"
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
}
