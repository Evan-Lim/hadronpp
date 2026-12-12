import { ArrowLeft, ArrowRight, ArrowUp, Pause, Play, X } from 'lucide-react';
import type { ParticleGameHudState, PropagatorKind } from '../physics/particleGame.ts';

interface FeynmanHudProps {
  hud: ParticleGameHudState;
  onExit: () => void;
  onTogglePause: () => void;
  onTouchMoveLeft: (down: boolean) => void;
  onTouchMoveRight: (down: boolean) => void;
  onTouchJump: (down: boolean) => void;
  onTouchEmit: () => void;
}

/**
 * Minimalist publication-grade monochrome Feynman diagram (TikZ-Feynman style).
 */
function FeynmanDiagramSvg({
  propagator,
  inTop,
  inBottom,
  mediator,
  outTop,
  outBottom,
}: {
  propagator: PropagatorKind;
  inTop: string;
  inBottom: string;
  mediator: string;
  outTop: string;
  outBottom: string;
}) {
  // Textbook sinusoidal photon line
  const wavyPath =
    'M 68 32 Q 73 25 78 32 T 88 32 T 98 32 T 108 32 T 118 32 T 128 32 T 138 32 L 142 32';

  // Looped gluon coil
  const gluonPath =
    'M 68 32 C 74 22, 81 22, 79 32 C 77 39, 72 39, 78 32 C 84 22, 92 22, 90 32 C 88 39, 83 39, 89 32 C 95 22, 103 22, 101 32 C 99 39, 94 39, 100 32 C 106 22, 114 22, 112 32 C 110 39, 105 39, 111 32 C 117 22, 125 22, 123 32 C 121 39, 116 39, 122 32 C 128 22, 138 22, 142 32';

  const isSingleDecay = inBottom === '—';

  return (
    <svg
      viewBox="0 0 210 64"
      className="h-[58px] w-full text-[#202124] dark:text-[#E8EAED]"
      role="img"
      aria-label={`Feynman diagram: ${inTop} ${isSingleDecay ? '' : `+ ${inBottom} `}via ${mediator} to ${outTop} + ${outBottom}`}
    >
      {/* Incoming legs */}
      {isSingleDecay ? (
        <line x1="22" y1="32" x2="68" y2="32" stroke="currentColor" strokeWidth="1.5" />
      ) : (
        <>
          <line x1="24" y1="12" x2="68" y2="32" stroke="currentColor" strokeWidth="1.5" />
          <line x1="24" y1="52" x2="68" y2="32" stroke="currentColor" strokeWidth="1.5" />
          <polygon points="48,23 42,18 41,23" fill="currentColor" />
          <polygon points="48,41 41,41 42,46" fill="currentColor" />
        </>
      )}

      {/* Outgoing legs */}
      <line x1="142" y1="32" x2="186" y2="12" stroke="currentColor" strokeWidth="1.5" />
      <line x1="142" y1="32" x2="186" y2="52" stroke="currentColor" strokeWidth="1.5" />
      <polygon points="168,20 161,20 163,25" fill="currentColor" />
      <polygon points="168,44 163,39 161,44" fill="currentColor" />

      {/* Propagator */}
      {propagator === 'photon' && (
        <path d={wavyPath} fill="none" stroke="currentColor" strokeWidth="1.5" />
      )}
      {propagator === 'gluon' && (
        <path d={gluonPath} fill="none" stroke="currentColor" strokeWidth="1.35" />
      )}
      {(propagator === 'w_boson' || propagator === 'z_boson') && (
        <line
          x1="68"
          y1="32"
          x2="142"
          y2="32"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="5 3.5"
        />
      )}

      {/* Vertices */}
      <circle cx="68" cy="32" r="2.4" fill="currentColor" />
      <circle cx="142" cy="32" r="2.4" fill="currentColor" />

      {/* Labels */}
      <text
        x={isSingleDecay ? 18 : 20}
        y={isSingleDecay ? 32 : 12}
        textAnchor="end"
        dominantBaseline="middle"
        className="fill-current font-mono text-[10px] font-medium"
      >
        {inTop}
      </text>
      {!isSingleDecay && (
        <text
          x="20"
          y="52"
          textAnchor="end"
          dominantBaseline="middle"
          className="fill-current font-mono text-[10px] font-medium"
        >
          {inBottom}
        </text>
      )}
      <text
        x="105"
        y="19"
        textAnchor="middle"
        className="fill-[#5F6368] font-mono text-[9.5px] font-medium dark:fill-[#9AA0A6]"
      >
        {mediator}
      </text>
      <text
        x="190"
        y="12"
        textAnchor="start"
        dominantBaseline="middle"
        className="fill-current font-mono text-[10px] font-medium"
      >
        {outTop}
      </text>
      <text
        x="190"
        y="52"
        textAnchor="start"
        dominantBaseline="middle"
        className="fill-current font-mono text-[10px] font-medium"
      >
        {outBottom}
      </text>
    </svg>
  );
}

export function FeynmanHud({
  hud,
  onExit,
  onTogglePause,
  onTouchMoveLeft,
  onTouchMoveRight,
  onTouchJump,
  onTouchEmit,
}: FeynmanHudProps) {
  if (!hud.active) return null;

  const rx = hud.lastReaction;

  return (
    <>
      {/* Streamlined, austere scientific Feynman diagram & detector readout */}
      <aside
        data-testid="feynman-hud"
        aria-label="Feynman diagram and particle readout"
        className="pointer-events-auto fixed top-[62px] left-2.5 z-30 w-[224px] rounded border border-[#DADCE0] bg-white/95 px-2.5 py-2 text-[#202124] shadow-[0_2px_8px_rgba(32,33,36,0.08)] dark:border-[#3C4043] dark:bg-[#1A1B1E]/95 dark:text-[#E8EAED] sm:top-3 sm:left-3 sm:w-[238px]"
      >
        {/* Single hairline header: active particle state + score + close */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E8EAED] pb-1.5 dark:border-[#2D2E32]">
          <div className="flex items-baseline gap-2">
            <span
              data-testid="player-particle-symbol"
              title={hud.playerName}
              className="font-mono text-xs font-bold text-[#202124] dark:text-[#E8EAED]"
            >
              {hud.playerSymbol}
            </span>
            <span
              data-testid="particle-score"
              className="font-mono text-sm font-semibold tabular-nums text-[#202124] dark:text-[#E8EAED]"
            >
              {hud.score}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-[#5F6368] dark:text-[#9AA0A6]">
              ×{hud.combo} · {hud.altitudeMultiplier.toFixed(1)}h
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              data-testid="particle-pause-toggle"
              aria-pressed={hud.paused}
              aria-label={hud.paused ? 'Resume particle game' : 'Pause particle game'}
              title={hud.paused ? 'Resume (P)' : 'Pause (P)'}
              onClick={onTogglePause}
              className={`inline-flex h-5 w-5 items-center justify-center rounded transition-colors ${
                hud.paused
                  ? 'bg-[#E8F0FE] text-[#1A73E8] hover:bg-[#D2E3FC] dark:bg-[#1E314D] dark:text-[#8AB4F8]'
                  : 'text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#202124] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32] dark:hover:text-[#E8EAED]'
              }`}
            >
              {hud.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit particle platformer"
              title="Exit (Esc)"
              className="inline-flex h-5 w-5 items-center justify-center rounded text-[#5F6368] transition-colors hover:bg-[#F1F3F4] hover:text-[#202124] dark:text-[#9AA0A6] dark:hover:bg-[#2D2E32] dark:hover:text-[#E8EAED]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Clean borderless textbook Feynman diagram */}
        <div className="pt-1">
          <FeynmanDiagramSvg
            propagator={rx.propagator}
            inTop={rx.inTop}
            inBottom={rx.inBottom}
            mediator={rx.mediator}
            outTop={rx.outTop}
            outBottom={rx.outBottom}
          />
        </div>

        {/* Single monospace equation + score delta line */}
        <div className="mt-0.5 flex items-center justify-between gap-1.5 border-t border-[#E8EAED] pt-1 font-mono text-[10px] dark:border-[#2D2E32]">
          <span className="truncate text-[#3C4043] dark:text-[#BDC1C6]">{rx.equation}</span>
          {hud.paused ? (
            <span className="shrink-0 font-semibold tracking-wider text-[#1A73E8] dark:text-[#8AB4F8]">
              PAUSED
            </span>
          ) : rx.deltaPoints !== 0 ? (
            <span
              className={`shrink-0 font-semibold tabular-nums ${
                rx.isPositive
                  ? 'text-[#137333] dark:text-[#81C995]'
                  : 'text-[#B31412] dark:text-[#F28B82]'
              }`}
            >
              {rx.deltaPoints > 0 ? `+${rx.deltaPoints}` : rx.deltaPoints}
            </span>
          ) : (
            <span className="shrink-0 text-[#80868B]">A/D · Space · P</span>
          )}
        </div>
      </aside>

      {/* Mobile Touch Controls */}
      <div className="pointer-events-none fixed inset-x-3 bottom-[66px] z-30 flex items-center justify-between sm:hidden">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Move particle left"
            onPointerDown={() => onTouchMoveLeft(true)}
            onPointerUp={() => onTouchMoveLeft(false)}
            onPointerLeave={() => onTouchMoveLeft(false)}
            onPointerCancel={() => onTouchMoveLeft(false)}
            className="flex h-11 w-11 items-center justify-center rounded border border-[#DADCE0] bg-white text-[#202124] shadow-sm active:bg-[#F1F3F4] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:text-[#E8EAED]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Move particle right"
            onPointerDown={() => onTouchMoveRight(true)}
            onPointerUp={() => onTouchMoveRight(false)}
            onPointerLeave={() => onTouchMoveRight(false)}
            onPointerCancel={() => onTouchMoveRight(false)}
            className="flex h-11 w-11 items-center justify-center rounded border border-[#DADCE0] bg-white text-[#202124] shadow-sm active:bg-[#F1F3F4] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:text-[#E8EAED]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Emit virtual photon pulse"
            onPointerDown={onTouchEmit}
            className="flex h-11 min-w-[44px] items-center justify-center rounded border border-[#DADCE0] bg-white px-3 font-mono text-xs font-bold text-[#202124] shadow-sm active:bg-[#F1F3F4] dark:border-[#3C4043] dark:bg-[#1E1F22] dark:text-[#E8EAED]"
          >
            γ
          </button>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={() => onTouchJump(true)}
            onPointerUp={() => onTouchJump(false)}
            onPointerLeave={() => onTouchJump(false)}
            onPointerCancel={() => onTouchJump(false)}
            className="flex h-11 w-11 items-center justify-center rounded border border-[#1A73E8] bg-[#1A73E8] text-white shadow-sm active:bg-[#1557B0]"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}
