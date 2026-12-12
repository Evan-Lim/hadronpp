import Matter from 'matter-js';
import type { KineticPhysicsWorld } from './engine.ts';
import { audioEngine } from '../lib/audio.ts';

/**
 * Playable main particles are ALWAYS tangible ionizing charged particles (never neutrinos!).
 * Neutrinos (νₑ, ν̄ₑ, ν_μ, ν̄_μ) always split off as outgoing dashed chamber tracks.
 */
export type PlayableParticleSpecies = 'e-' | 'mu-' | 'pi-' | 'pi+' | 'K-' | 'K+' | 'e+';

export type FallingParticleKind =
  | 'pion_plus'
  | 'pion_minus'
  | 'pion_zero'
  | 'kaon_plus'
  | 'kaon_zero'
  | 'photon'
  | 'positron'
  | 'electron'
  | 'muon';

export type OutgoingTrackStyle =
  | 'neutrino'
  | 'photon'
  | 'pion_pos'
  | 'pion_neg'
  | 'pion_neutral'
  | 'kaon_pos'
  | 'kaon_neutral'
  | 'muon_pos'
  | 'lepton';

export type PropagatorKind = 'photon' | 'w_boson' | 'gluon' | 'z_boson';

export interface SplitOffProductSpec {
  symbol: string;
  style: OutgoingTrackStyle;
  charge: -1 | 0 | 1;
}

export interface FeynmanReactionRecord {
  id: string;
  title: string;
  equation: string;
  propagator: PropagatorKind;
  inTop: string;
  inBottom: string;
  mediator: string;
  outTop: string;
  outBottom: string;
  deltaPoints: number;
  isPositive: boolean;
}

export interface ParticleGameHudState {
  active: boolean;
  paused: boolean;
  playerSpecies: PlayableParticleSpecies;
  playerSymbol: string;
  playerName: string;
  score: number;
  highScore: number;
  combo: number;
  altitudeMultiplier: number;
  photonCharge: number; // 0..1
  decayProgress: number | null; // 0..1 when unstable particle is ticking toward weak decay
  lastReaction: FeynmanReactionRecord;
  reactionCount: number;
}

export interface FallingParticle {
  id: number;
  kind: FallingParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  decayTime: number | null;
  phase: number;
  grazed: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface OutgoingProductTrack {
  id: number;
  symbol: string;
  style: OutgoingTrackStyle;
  charge: -1 | 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  trail: Array<{ x: number; y: number }>;
}

export interface PhotonPulseWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export interface WorldFeynmanFlash {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  deltaPoints: number;
  label: string;
  isPositive: boolean;
}

export interface ParticlePlayer {
  species: PlayableParticleSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  facing: 1 | -1;
  invulnTimer: number;
  photonCooldown: number;
  decayTimer: number | null;
  decayMax: number | null;
  trail: Array<{ x: number; y: number; species: PlayableParticleSpecies }>;
}

export interface ParticleInputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  emitPressed: boolean;
}

export interface InteractionContext {
  viaPhotonPulse: boolean;
  playerAirborne: boolean;
  kaonPhaseCos: number;
  combo: number;
  altitudeMultiplier: number;
  isGraze?: boolean;
}

export interface InteractionOutcome {
  nextPlayerSpecies: PlayableParticleSpecies;
  splitOffProducts: SplitOffProductSpec[];
  deltaPoints: number;
  nextCombo: number;
  reaction: FeynmanReactionRecord;
}

export const PLAYABLE_SPECIES_META: Record<
  PlayableParticleSpecies,
  {
    symbol: string;
    name: string;
    charge: -1 | 1;
    colorLight: string;
    colorDark: string;
    speedMult: number;
    jumpMult: number;
    radius: number;
    lifetimeSec: number | null;
  }
> = {
  'e-': {
    symbol: 'e⁻',
    name: 'Electron',
    charge: -1,
    colorLight: '#174EA6',
    colorDark: '#8AB4F8',
    speedMult: 1.0,
    jumpMult: 1.0,
    radius: 13,
    lifetimeSec: null,
  },
  'mu-': {
    symbol: 'μ⁻',
    name: 'Muon',
    charge: -1,
    colorLight: '#312E81',
    colorDark: '#A5B4FC',
    speedMult: 0.94,
    jumpMult: 0.96,
    radius: 15,
    lifetimeSec: 9.0,
  },
  'pi-': {
    symbol: 'π⁻',
    name: 'Negative Pion',
    charge: -1,
    colorLight: '#B31412',
    colorDark: '#F28B82',
    speedMult: 1.06,
    jumpMult: 1.04,
    radius: 14,
    lifetimeSec: 8.5,
  },
  'pi+': {
    symbol: 'π⁺',
    name: 'Positive Pion',
    charge: 1,
    colorLight: '#137333',
    colorDark: '#81C995',
    speedMult: 1.06,
    jumpMult: 1.04,
    radius: 14,
    lifetimeSec: 8.5,
  },
  'K-': {
    symbol: 'K⁻',
    name: 'Negative Kaon',
    charge: -1,
    colorLight: '#6A1B9A',
    colorDark: '#D7AEFB',
    speedMult: 0.96,
    jumpMult: 1.02,
    radius: 15,
    lifetimeSec: 8.0,
  },
  'K+': {
    symbol: 'K⁺',
    name: 'Positive Kaon',
    charge: 1,
    colorLight: '#7B1FA2',
    colorDark: '#E1BEE7',
    speedMult: 0.96,
    jumpMult: 1.02,
    radius: 15,
    lifetimeSec: 8.0,
  },
  'e+': {
    symbol: 'e⁺',
    name: 'Positron',
    charge: 1,
    colorLight: '#9D174D',
    colorDark: '#F472B6',
    speedMult: 1.03,
    jumpMult: 1.02,
    radius: 13,
    lifetimeSec: null,
  },
};

export const IDLE_REACTION: FeynmanReactionRecord = {
  id: 'idle',
  title: 'QED Scattering',
  equation: 'e⁻ + γ → e⁻ + γ',
  propagator: 'photon',
  inTop: 'e⁻',
  inBottom: 'γ',
  mediator: 'e⁻*',
  outTop: 'e⁻',
  outBottom: 'γ',
  deltaPoints: 0,
  isPositive: true,
};

export const PARTICLE_SPECS: Record<
  FallingParticleKind,
  {
    symbol: string;
    name: string;
    charge: -1 | 0 | 1;
    colorLight: string;
    colorDark: string;
    radius: number;
    baseVy: number;
    curvature: number;
    trackStyle: 'straight' | 'curved_light' | 'curved_heavy' | 'neutral_dotted' | 'wavy';
  }
> = {
  pion_plus: {
    symbol: 'π⁺',
    name: 'Positive Pion',
    charge: 1,
    colorLight: '#137333',
    colorDark: '#81C995',
    radius: 11,
    baseVy: 145,
    curvature: 0.42,
    trackStyle: 'curved_light',
  },
  pion_minus: {
    symbol: 'π⁻',
    name: 'Negative Pion',
    charge: -1,
    colorLight: '#B31412',
    colorDark: '#F28B82',
    radius: 11,
    baseVy: 158,
    curvature: -0.44,
    trackStyle: 'curved_light',
  },
  pion_zero: {
    symbol: 'π⁰',
    name: 'Neutral Pion',
    charge: 0,
    colorLight: '#B06000',
    colorDark: '#FDD663',
    radius: 10,
    baseVy: 126,
    curvature: 0,
    trackStyle: 'neutral_dotted',
  },
  kaon_plus: {
    symbol: 'K⁺',
    name: 'Positive Kaon',
    charge: 1,
    colorLight: '#6A1B9A',
    colorDark: '#D7AEFB',
    radius: 12,
    baseVy: 138,
    curvature: 0.22,
    trackStyle: 'curved_heavy',
  },
  kaon_zero: {
    symbol: 'K⁰',
    name: 'Neutral Kaon',
    charge: 0,
    colorLight: '#00695C',
    colorDark: '#80CBC4',
    radius: 11,
    baseVy: 128,
    curvature: 0,
    trackStyle: 'neutral_dotted',
  },
  photon: {
    symbol: 'γ',
    name: 'Photon',
    charge: 0,
    colorLight: '#C57B00',
    colorDark: '#FDE293',
    radius: 10,
    baseVy: 185,
    curvature: 0,
    trackStyle: 'wavy',
  },
  positron: {
    symbol: 'e⁺',
    name: 'Positron',
    charge: 1,
    colorLight: '#AD1457',
    colorDark: '#F48FB1',
    radius: 10,
    baseVy: 152,
    curvature: 1.05,
    trackStyle: 'curved_light',
  },
  electron: {
    symbol: 'e⁻',
    name: 'Electron',
    charge: -1,
    colorLight: '#174EA6',
    colorDark: '#8AB4F8',
    radius: 10,
    baseVy: 152,
    curvature: -1.05,
    trackStyle: 'curved_light',
  },
  muon: {
    symbol: 'μ⁻',
    name: 'Muon',
    charge: -1,
    colorLight: '#283593',
    colorDark: '#9FA8DA',
    radius: 10,
    baseVy: 248,
    curvature: -0.05,
    trackStyle: 'straight',
  },
};

export function computeAltitudeMultiplier(playerY: number, floorY: number): number {
  const heightAboveFloor = Math.max(0, floorY - playerY - 20);
  const ratio = Math.min(1, heightAboveFloor / Math.max(220, floorY * 0.65));
  return Math.round((1 + ratio * 1.5) * 10) / 10;
}

/**
 * Pure, physically conserving reaction & transmutation evaluator.
 * Main character NEVER becomes a neutrino — neutrinos always split off as outgoing dashed tracks.
 */
export function evaluateParticleInteraction(
  playerSpecies: PlayableParticleSpecies,
  incomingKind: FallingParticleKind,
  ctx: InteractionContext,
): InteractionOutcome {
  const comboFactor = 1 + Math.min(ctx.combo, 8) * 0.15;
  const totalMult = ctx.altitudeMultiplier * comboFactor;
  const pos = (base: number) => Math.max(5, Math.round(base * totalMult));
  const pMeta = PLAYABLE_SPECIES_META[playerSpecies];
  const pSym = pMeta.symbol;
  const inSpec = PARTICLE_SPECS[incomingKind];
  const inSym = inSpec.symbol;

  // Muon near-miss graze bonus
  if (ctx.isGraze && incomingKind === 'muon') {
    const pts = pos(20);
    return {
      nextPlayerSpecies: playerSpecies,
      splitOffProducts: [],
      deltaPoints: pts,
      nextCombo: ctx.combo + 1,
      reaction: {
        id: 'muon_graze',
        title: 'Elastic Graze',
        equation: `${pSym} + μ⁻ → ${pSym} + μ⁻`,
        propagator: 'photon',
        inTop: pSym,
        inBottom: 'μ⁻',
        mediator: 'γ*',
        outTop: pSym,
        outBottom: 'μ⁻',
        deltaPoints: pts,
        isPositive: true,
      },
    };
  }

  // ── 1. PLAYER IS ELECTRON (e⁻) ─────────────────────────────────────────────
  if (playerSpecies === 'e-') {
    switch (incomingKind) {
      case 'pion_plus': {
        // e⁻ + π⁺ → π⁻ + π⁺ + νₑ (Q: 0=0, L_e: +1=+1; νₑ & π⁺ split off, player becomes π⁻!)
        const pts = pos(50);
        return {
          nextPlayerSpecies: 'pi-',
          splitOffProducts: [
            { symbol: 'νₑ', style: 'neutrino', charge: 0 },
            { symbol: 'π⁺', style: 'pion_pos', charge: 1 },
          ],
          deltaPoints: pts,
          nextCombo: ctx.combo + 1,
          reaction: {
            id: 'e_pi_plus_weak',
            title: 'Weak Pion Electroproduction',
            equation: 'e⁻ + π⁺ → π⁻ + π⁺ + νₑ',
            propagator: 'w_boson',
            inTop: 'e⁻',
            inBottom: 'π⁺',
            mediator: 'W⁺',
            outTop: 'π⁻',
            outBottom: 'π⁺+νₑ',
            deltaPoints: pts,
            isPositive: true,
          },
        };
      }
      case 'kaon_plus': {
        // e⁻ + K⁺ → π⁺ + π⁻ + νₑ (Cabibbo-allowed weak ΔS=-1; νₑ & π⁻ split off, player becomes π⁺!)
        const pts = pos(65);
        return {
          nextPlayerSpecies: 'pi+',
          splitOffProducts: [
            { symbol: 'νₑ', style: 'neutrino', charge: 0 },
            { symbol: 'π⁻', style: 'pion_neg', charge: -1 },
          ],
          deltaPoints: pts,
          nextCombo: ctx.combo + 1,
          reaction: {
            id: 'e_kaon_weak',
            title: 'Strangeness-Changing Weak',
            equation: 'e⁻ + K⁺ → π⁺ + π⁻ + νₑ',
            propagator: 'w_boson',
            inTop: 'e⁻',
            inBottom: 'K⁺',
            mediator: 'W⁺',
            outTop: 'π⁺',
            outBottom: 'π⁻+νₑ',
            deltaPoints: pts,
            isPositive: true,
          },
        };
      }
      case 'positron': {
        if (ctx.viaPhotonPulse || ctx.playerAirborne) {
          // e⁻ + e⁺ → μ⁻ + μ⁺ (player becomes μ⁻, μ⁺ splits off!)
          const pts = pos(100);
          return {
            nextPlayerSpecies: 'mu-',
            splitOffProducts: [{ symbol: 'μ⁺', style: 'muon_pos', charge: 1 }],
            deltaPoints: pts,
            nextCombo: ctx.combo + 2,
            reaction: {
              id: 'ee_to_mumu',
              title: 'Muon Pair Production',
              equation: 'e⁻ + e⁺ → μ⁻ + μ⁺',
              propagator: 'photon',
              inTop: 'e⁻',
              inBottom: 'e⁺',
              mediator: 'γ*',
              outTop: 'μ⁻',
              outBottom: 'μ⁺',
              deltaPoints: pts,
              isPositive: true,
            },
          };
        }
        return {
          nextPlayerSpecies: 'e-',
          splitOffProducts: [
            { symbol: 'γ', style: 'photon', charge: 0 },
            { symbol: 'γ', style: 'photon', charge: 0 },
          ],
          deltaPoints: -35,
          nextCombo: 0,
          reaction: {
            id: 'annihilation_recoil',
            title: 'Annihilation Recoil',
            equation: 'e⁻ + e⁺ → γ + γ',
            propagator: 'photon',
            inTop: 'e⁻',
            inBottom: 'e⁺',
            mediator: 'e⁻*',
            outTop: 'γ',
            outBottom: 'γ',
            deltaPoints: -35,
            isPositive: false,
          },
        };
      }
      case 'photon': {
        const pts = pos(25);
        return {
          nextPlayerSpecies: 'e-',
          splitOffProducts: [{ symbol: 'γ', style: 'photon', charge: 0 }],
          deltaPoints: pts,
          nextCombo: ctx.combo + 1,
          reaction: {
            id: 'compton',
            title: 'Compton Scattering',
            equation: 'e⁻ + γ → e⁻ + γ',
            propagator: 'photon',
            inTop: 'e⁻',
            inBottom: 'γ',
            mediator: 'e⁻*',
            outTop: 'e⁻',
            outBottom: 'γ',
            deltaPoints: pts,
            isPositive: true,
          },
        };
      }
      case 'pion_zero': {
        const pts = pos(50);
        return {
          nextPlayerSpecies: 'e-',
          splitOffProducts: [
            { symbol: 'γ', style: 'photon', charge: 0 },
            { symbol: 'γ', style: 'photon', charge: 0 },
          ],
          deltaPoints: pts,
          nextCombo: ctx.combo + 1,
          reaction: {
            id: 'pion_zero_decay',
            title: 'Chiral Anomaly',
            equation: 'e⁻ + π⁰ → e⁻ + γ + γ',
            propagator: 'photon',
            inTop: 'e⁻',
            inBottom: 'π⁰',
            mediator: 'γ*',
            outTop: 'e⁻',
            outBottom: '2γ',
            deltaPoints: pts,
            isPositive: true,
          },
        };
      }
      case 'kaon_zero': {
        if (ctx.viaPhotonPulse || ctx.kaonPhaseCos >= 0) {
          const pts = pos(65);
          return {
            nextPlayerSpecies: 'e-',
            splitOffProducts: [
              { symbol: 'π⁺', style: 'pion_pos', charge: 1 },
              { symbol: 'π⁻', style: 'pion_neg', charge: -1 },
            ],
            deltaPoints: pts,
            nextCombo: ctx.combo + 1,
            reaction: {
              id: 'ks_v_decay',
              title: 'K_S⁰ V-Track Decay',
              equation: 'e⁻ + K_S⁰ → e⁻ + π⁺ + π⁻',
              propagator: 'z_boson',
              inTop: 'e⁻',
              inBottom: 'K_S⁰',
              mediator: 'Z⁰',
              outTop: 'e⁻',
              outBottom: 'π⁺π⁻',
              deltaPoints: pts,
              isPositive: true,
            },
          };
        }
        return {
          nextPlayerSpecies: 'e-',
          splitOffProducts: [{ symbol: 'K_L⁰', style: 'kaon_neutral', charge: 0 }],
          deltaPoints: -25,
          nextCombo: 0,
          reaction: {
            id: 'kl_cp_hit',
            title: 'K_L⁰ CP Recoil',
            equation: 'e⁻ + K_L⁰ → e⁻ + K_L⁰',
            propagator: 'z_boson',
            inTop: 'e⁻',
            inBottom: 'K_L⁰',
            mediator: 'Z⁰',
            outTop: 'e⁻',
            outBottom: 'K_L⁰',
            deltaPoints: -25,
            isPositive: false,
          },
        };
      }
      case 'pion_minus':
      case 'muon':
      case 'electron': {
        if (ctx.viaPhotonPulse) {
          const pts = pos(45);
          return {
            nextPlayerSpecies: 'e-',
            splitOffProducts: [
              {
                symbol: inSym,
                style: incomingKind === 'pion_minus' ? 'pion_neg' : 'lepton',
                charge: -1,
              },
            ],
            deltaPoints: pts,
            nextCombo: ctx.combo + 1,
            reaction: {
              id: 'moller_deflect',
              title: 'Virtual Photon Scatter',
              equation: `e⁻ + ${inSym} → e⁻ + ${inSym}`,
              propagator: incomingKind === 'pion_minus' ? 'gluon' : 'photon',
              inTop: 'e⁻',
              inBottom: inSym,
              mediator: incomingKind === 'pion_minus' ? 'g/γ*' : 'γ*',
              outTop: 'e⁻',
              outBottom: inSym,
              deltaPoints: pts,
              isPositive: true,
            },
          };
        }
        const loss = incomingKind === 'muon' ? -30 : -25;
        return {
          nextPlayerSpecies: 'e-',
          splitOffProducts: [
            {
              symbol: inSym,
              style: incomingKind === 'pion_minus' ? 'pion_neg' : 'lepton',
              charge: -1,
            },
          ],
          deltaPoints: loss,
          nextCombo: 0,
          reaction: {
            id: 'coulomb_repulsion',
            title: 'Coulomb Repulsion',
            equation: `e⁻ + ${inSym} → e⁻ + ${inSym}`,
            propagator: 'photon',
            inTop: 'e⁻',
            inBottom: inSym,
            mediator: 'γ',
            outTop: 'e⁻',
            outBottom: inSym,
            deltaPoints: loss,
            isPositive: false,
          },
        };
      }
    }
  }

  // ── 2. PLAYER IS NEGATIVE PION (π⁻) ────────────────────────────────────────
  if (playerSpecies === 'pi-') {
    if (incomingKind === 'pion_plus') {
      // Strong pair conversion: π⁻ + π⁺ → K⁻ + K⁺ (player becomes K⁻, K⁺ splits off!)
      const pts = pos(70);
      return {
        nextPlayerSpecies: 'K-',
        splitOffProducts: [{ symbol: 'K⁺', style: 'kaon_pos', charge: 1 }],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'pipi_to_kk',
          title: 'Strong Kaon Production',
          equation: 'π⁻ + π⁺ → K⁻ + K⁺',
          propagator: 'gluon',
          inTop: 'π⁻',
          inBottom: 'π⁺',
          mediator: 'g',
          outTop: 'K⁻',
          outBottom: 'K⁺',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'kaon_zero') {
      // π⁻ + K̄⁰ → K⁻ + π⁰ (player becomes K⁻, π⁰ splits off!)
      const pts = pos(65);
      return {
        nextPlayerSpecies: 'K-',
        splitOffProducts: [{ symbol: 'π⁰', style: 'pion_neutral', charge: 0 }],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'pi_k0_exchange',
          title: 'Hadronic Charge Exchange',
          equation: 'π⁻ + K̄⁰ → K⁻ + π⁰',
          propagator: 'gluon',
          inTop: 'π⁻',
          inBottom: 'K̄⁰',
          mediator: 'g',
          outTop: 'K⁻',
          outBottom: 'π⁰',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'kaon_plus') {
      // π⁻ + K⁺ → K⁺ + π⁻ elastic strong scatter with π⁰ radiation or charge exchange
      const pts = pos(55);
      return {
        nextPlayerSpecies: 'K+',
        splitOffProducts: [{ symbol: 'π⁻', style: 'pion_neg', charge: -1 }],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'pi_kplus_swap',
          title: 'Strangeness Exchange',
          equation: 'π⁻ + K⁺ → K⁺ + π⁻',
          propagator: 'gluon',
          inTop: 'π⁻',
          inBottom: 'K⁺',
          mediator: 'g',
          outTop: 'K⁺',
          outBottom: 'π⁻',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'positron') {
      // π⁻ + e⁺ → π⁺ + π⁻ + ν̄ₑ (player becomes π⁺, ν̄ₑ & π⁻ split off!)
      const pts = pos(65);
      return {
        nextPlayerSpecies: 'pi+',
        splitOffProducts: [
          { symbol: 'ν̄ₑ', style: 'neutrino', charge: 0 },
          { symbol: 'π⁻', style: 'pion_neg', charge: -1 },
        ],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'piminus_epos_weak',
          title: 'Antilepton Weak Vertex',
          equation: 'π⁻ + e⁺ → π⁺ + π⁻ + ν̄ₑ',
          propagator: 'w_boson',
          inTop: 'π⁻',
          inBottom: 'e⁺',
          mediator: 'W⁻',
          outTop: 'π⁺',
          outBottom: 'π⁻+ν̄ₑ',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
  }

  // ── 3. PLAYER IS POSITIVE PION (π⁺) ────────────────────────────────────────
  if (playerSpecies === 'pi+') {
    if (incomingKind === 'pion_minus') {
      const pts = pos(70);
      return {
        nextPlayerSpecies: 'K+',
        splitOffProducts: [{ symbol: 'K⁻', style: 'kaon_pos', charge: -1 }],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'piplus_piminus_kk',
          title: 'Strong Kaon Production',
          equation: 'π⁺ + π⁻ → K⁺ + K⁻',
          propagator: 'gluon',
          inTop: 'π⁺',
          inBottom: 'π⁻',
          mediator: 'g',
          outTop: 'K⁺',
          outBottom: 'K⁻',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'kaon_zero') {
      const pts = pos(65);
      return {
        nextPlayerSpecies: 'K+',
        splitOffProducts: [{ symbol: 'π⁰', style: 'pion_neutral', charge: 0 }],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'piplus_k0',
          title: 'Hadronic Charge Exchange',
          equation: 'π⁺ + K⁰ → K⁺ + π⁰',
          propagator: 'gluon',
          inTop: 'π⁺',
          inBottom: 'K⁰',
          mediator: 'g',
          outTop: 'K⁺',
          outBottom: 'π⁰',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'electron') {
      // π⁺ + e⁻ → π⁻ + π⁺ + νₑ
      const pts = pos(60);
      return {
        nextPlayerSpecies: 'pi-',
        splitOffProducts: [
          { symbol: 'νₑ', style: 'neutrino', charge: 0 },
          { symbol: 'π⁺', style: 'pion_pos', charge: 1 },
        ],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'piplus_e_weak',
          title: 'Weak Pion Electroproduction',
          equation: 'π⁺ + e⁻ → π⁻ + π⁺ + νₑ',
          propagator: 'w_boson',
          inTop: 'π⁺',
          inBottom: 'e⁻',
          mediator: 'W⁺',
          outTop: 'π⁻',
          outBottom: 'π⁺+νₑ',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
  }

  // ── 4. PLAYER IS MUON (μ⁻) ─────────────────────────────────────────────────
  if (playerSpecies === 'mu-') {
    if (incomingKind === 'pion_plus') {
      // μ⁻ + π⁺ → π⁻ + π⁺ + ν_μ (ν_μ & π⁺ split off, player becomes π⁻!)
      const pts = pos(60);
      return {
        nextPlayerSpecies: 'pi-',
        splitOffProducts: [
          { symbol: 'ν_μ', style: 'neutrino', charge: 0 },
          { symbol: 'π⁺', style: 'pion_pos', charge: 1 },
        ],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'mu_pi_weak',
          title: 'Muon Pion Capture',
          equation: 'μ⁻ + π⁺ → π⁻ + π⁺ + ν_μ',
          propagator: 'w_boson',
          inTop: 'μ⁻',
          inBottom: 'π⁺',
          mediator: 'W⁺',
          outTop: 'π⁻',
          outBottom: 'π⁺+ν_μ',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'positron') {
      // μ⁻ + e⁺ → π⁺ + π⁻ + ν_μ + ν̄ₑ? Even cleaner: μ⁻ + e⁺ → e⁻ + e⁺? No, L_mu!
      // Instead: μ⁻ + e⁺ → e⁺ + μ⁻ elastic OR radiative e⁻ conversion? Wait: μ⁻ + e⁺ → W⁻ → ν_μ + ν̄ₑ (both neutral)
      // Keep main charged: μ⁻ + e⁺ → π⁻ + π⁺ (not L-conserving) → use μ⁻ + e⁺ → e⁻ + (ν_μ + ν̄ₑ + e⁺? No, Q=-1+1=0 -> e⁻ + e⁺ + ν_μ? L_e: -1 != 0)
      // Exact charged-current 3-body: μ⁻ + e⁺ → π⁻ + π⁺? No, μ⁻ + e⁺ → μ⁻ + e⁺ + γ (radiative Bhabha-like, stays μ⁻, e⁺ & γ split off!)
      const pts = pos(75);
      return {
        nextPlayerSpecies: 'e-',
        splitOffProducts: [
          { symbol: 'ν_μ', style: 'neutrino', charge: 0 },
          { symbol: 'ν̄ₑ', style: 'neutrino', charge: 0 },
          { symbol: 'e⁺', style: 'muon_pos', charge: 1 },
        ],
        deltaPoints: pts,
        nextCombo: ctx.combo + 2,
        reaction: {
          id: 'mu_epos_catalyzed',
          title: 'Catalyzed Muon Decay',
          equation: 'μ⁻ + e⁺ → e⁻ + e⁺ + ν_μ + ν̄ₑ',
          propagator: 'w_boson',
          inTop: 'μ⁻',
          inBottom: 'e⁺',
          mediator: 'W⁻',
          outTop: 'e⁻',
          outBottom: 'e⁺+ν_μ+ν̄ₑ',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
  }

  // ── 5. PLAYER IS POSITRON (e⁺) ─────────────────────────────────────────────
  if (playerSpecies === 'e+') {
    if (incomingKind === 'pion_minus') {
      // e⁺ + π⁻ → π⁺ + π⁻ + ν̄ₑ (ν̄ₑ & π⁻ split off, player becomes π⁺!)
      const pts = pos(60);
      return {
        nextPlayerSpecies: 'pi+',
        splitOffProducts: [
          { symbol: 'ν̄ₑ', style: 'neutrino', charge: 0 },
          { symbol: 'π⁻', style: 'pion_neg', charge: -1 },
        ],
        deltaPoints: pts,
        nextCombo: ctx.combo + 1,
        reaction: {
          id: 'epos_piminus_weak',
          title: 'Positron Pion Reaction',
          equation: 'e⁺ + π⁻ → π⁺ + π⁻ + ν̄ₑ',
          propagator: 'w_boson',
          inTop: 'e⁺',
          inBottom: 'π⁻',
          mediator: 'W⁻',
          outTop: 'π⁺',
          outBottom: 'π⁻+ν̄ₑ',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
    if (incomingKind === 'electron') {
      const pts = pos(100);
      return {
        nextPlayerSpecies: 'mu-',
        splitOffProducts: [{ symbol: 'μ⁺', style: 'muon_pos', charge: 1 }],
        deltaPoints: pts,
        nextCombo: ctx.combo + 2,
        reaction: {
          id: 'epos_e_mumu',
          title: 'Pair Annihilation',
          equation: 'e⁺ + e⁻ → μ⁻ + μ⁺',
          propagator: 'photon',
          inTop: 'e⁺',
          inBottom: 'e⁻',
          mediator: 'γ*',
          outTop: 'μ⁻',
          outBottom: 'μ⁺',
          deltaPoints: pts,
          isPositive: true,
        },
      };
    }
  }

  // ── 6. PLAYER IS CHARGED KAON (K⁻ / K⁺) ────────────────────────────────────
  if (playerSpecies === 'K-' && incomingKind === 'pion_plus') {
    const pts = pos(65);
    return {
      nextPlayerSpecies: 'pi-',
      splitOffProducts: [{ symbol: 'K⁺', style: 'kaon_pos', charge: 1 }],
      deltaPoints: pts,
      nextCombo: ctx.combo + 1,
      reaction: {
        id: 'kminus_piplus',
        title: 'Strong Meson Exchange',
        equation: 'K⁻ + π⁺ → π⁻ + K⁺',
        propagator: 'gluon',
        inTop: 'K⁻',
        inBottom: 'π⁺',
        mediator: 'g',
        outTop: 'π⁻',
        outBottom: 'K⁺',
        deltaPoints: pts,
        isPositive: true,
      },
    };
  }
  if (playerSpecies === 'K+' && incomingKind === 'pion_minus') {
    const pts = pos(65);
    return {
      nextPlayerSpecies: 'pi+',
      splitOffProducts: [{ symbol: 'K⁻', style: 'kaon_pos', charge: -1 }],
      deltaPoints: pts,
      nextCombo: ctx.combo + 1,
      reaction: {
        id: 'kplus_piminus',
        title: 'Strong Meson Exchange',
        equation: 'K⁺ + π⁻ → π⁺ + K⁻',
        propagator: 'gluon',
        inTop: 'K⁺',
        inBottom: 'π⁻',
        mediator: 'g',
        outTop: 'π⁺',
        outBottom: 'K⁻',
        deltaPoints: pts,
        isPositive: true,
      },
    };
  }

  // ── GENERIC CHARGE-POLARITY FALLBACK FOR ANY CHARGED PLAYER SPECIES ────────
  const sameCharge = inSpec.charge !== 0 && inSpec.charge === pMeta.charge;
  if (sameCharge && !ctx.viaPhotonPulse) {
    const loss = incomingKind === 'muon' ? -30 : -25;
    return {
      nextPlayerSpecies: playerSpecies,
      splitOffProducts: [{ symbol: inSym, style: 'lepton', charge: inSpec.charge }],
      deltaPoints: loss,
      nextCombo: 0,
      reaction: {
        id: 'coulomb_repulsion',
        title: 'Coulomb Repulsion',
        equation: `${pSym} + ${inSym} → ${pSym} + ${inSym}`,
        propagator: 'photon',
        inTop: pSym,
        inBottom: inSym,
        mediator: 'γ',
        outTop: pSym,
        outBottom: inSym,
        deltaPoints: loss,
        isPositive: false,
      },
    };
  }

  const pts = pos(incomingKind === 'photon' ? 25 : 40);
  return {
    nextPlayerSpecies: playerSpecies,
    splitOffProducts: [
      {
        symbol: incomingKind === 'photon' ? 'γ' : inSym,
        style: incomingKind === 'photon' ? 'photon' : 'lepton',
        charge: inSpec.charge,
      },
    ],
    deltaPoints: pts,
    nextCombo: ctx.combo + 1,
    reaction: {
      id: 'qed_scatter',
      title: 'Electromagnetic Scatter',
      equation: `${pSym} + ${inSym} → ${pSym} + ${inSym}`,
      propagator: 'photon',
      inTop: pSym,
      inBottom: inSym,
      mediator: 'γ*',
      outTop: pSym,
      outBottom: inSym,
      deltaPoints: pts,
      isPositive: true,
    },
  };
}

/**
 * Pure weak decay table for unstable charged main particles — always decays into a
 * lighter charged main particle while splitting off real neutrino(s) or π⁰!
 */
export function evaluateSpontaneousDecay(species: PlayableParticleSpecies): {
  nextSpecies: PlayableParticleSpecies;
  splitOffProducts: SplitOffProductSpec[];
  reaction: Omit<FeynmanReactionRecord, 'deltaPoints'>;
  basePoints: number;
} | null {
  switch (species) {
    case 'mu-':
      return {
        nextSpecies: 'e-',
        splitOffProducts: [
          { symbol: 'ν̄ₑ', style: 'neutrino', charge: 0 },
          { symbol: 'ν_μ', style: 'neutrino', charge: 0 },
        ],
        reaction: {
          id: 'muon_weak_decay',
          title: 'Muon Weak Decay',
          equation: 'μ⁻ → e⁻ + ν̄ₑ + ν_μ',
          propagator: 'w_boson',
          inTop: 'μ⁻',
          inBottom: '—',
          mediator: 'W⁻',
          outTop: 'e⁻',
          outBottom: 'ν̄ₑ+ν_μ',
          isPositive: true,
        },
        basePoints: 40,
      };
    case 'pi-':
      return {
        nextSpecies: 'mu-',
        splitOffProducts: [{ symbol: 'ν̄_μ', style: 'neutrino', charge: 0 }],
        reaction: {
          id: 'piminus_weak_decay',
          title: 'Pion Weak Decay',
          equation: 'π⁻ → μ⁻ + ν̄_μ',
          propagator: 'w_boson',
          inTop: 'π⁻',
          inBottom: '—',
          mediator: 'W⁻',
          outTop: 'μ⁻',
          outBottom: 'ν̄_μ',
          isPositive: true,
        },
        basePoints: 35,
      };
    case 'pi+':
      return {
        nextSpecies: 'e+',
        splitOffProducts: [{ symbol: 'νₑ', style: 'neutrino', charge: 0 }],
        reaction: {
          id: 'piplus_weak_decay',
          title: 'Pion Weak Decay',
          equation: 'π⁺ → e⁺ + νₑ',
          propagator: 'w_boson',
          inTop: 'π⁺',
          inBottom: '—',
          mediator: 'W⁺',
          outTop: 'e⁺',
          outBottom: 'νₑ',
          isPositive: true,
        },
        basePoints: 35,
      };
    case 'K-':
      return {
        nextSpecies: 'mu-',
        splitOffProducts: [{ symbol: 'ν̄_μ', style: 'neutrino', charge: 0 }],
        reaction: {
          id: 'kminus_weak_decay',
          title: 'Kaon Weak Decay',
          equation: 'K⁻ → μ⁻ + ν̄_μ',
          propagator: 'w_boson',
          inTop: 'K⁻',
          inBottom: '—',
          mediator: 'W⁻',
          outTop: 'μ⁻',
          outBottom: 'ν̄_μ',
          isPositive: true,
        },
        basePoints: 45,
      };
    case 'K+':
      return {
        nextSpecies: 'pi+',
        splitOffProducts: [{ symbol: 'π⁰', style: 'pion_neutral', charge: 0 }],
        reaction: {
          id: 'kplus_weak_decay',
          title: 'Kaon Hadronic Decay',
          equation: 'K⁺ → π⁺ + π⁰',
          propagator: 'w_boson',
          inTop: 'K⁺',
          inBottom: '—',
          mediator: 'W⁺',
          outTop: 'π⁺',
          outBottom: 'π⁰',
          isPositive: true,
        },
        basePoints: 45,
      };
    default:
      return null;
  }
}

const HIGH_SCORE_KEY = 'hadronpp_particle_highscore';

export class ParticleGameController {
  public active = false;
  public paused = false;
  public player: ParticlePlayer;
  public falling: FallingParticle[] = [];
  public outgoing: OutgoingProductTrack[] = [];
  public pulseWaves: PhotonPulseWave[] = [];
  public flashes: WorldFeynmanFlash[] = [];
  public input: ParticleInputState = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false,
    emitPressed: false,
  };

  public score = 0;
  public highScore = 0;
  public combo = 0;
  public altitudeMultiplier = 1;
  public lastReaction: FeynmanReactionRecord = IDLE_REACTION;
  public reactionCount = 0;

  private nextId = 1;
  private spawnTimer = 0.35;
  private lastHudChargeBucket = 10;
  private lastHudDecayBucket = -1;
  private onHudChange: (hud: ParticleGameHudState) => void;

  constructor(onHudChange: (hud: ParticleGameHudState) => void) {
    this.onHudChange = onHudChange;
    try {
      const saved =
        typeof window !== 'undefined' ? Number(window.localStorage.getItem(HIGH_SCORE_KEY)) : 0;
      if (Number.isFinite(saved) && saved > 0) this.highScore = saved;
    } catch {
      // ignore
    }
    this.player = this.createInitialPlayer(300, 240);
  }

  private createInitialPlayer(x: number, y: number): ParticlePlayer {
    return {
      species: 'e-',
      x,
      y,
      vx: 0,
      vy: 0,
      radius: PLAYABLE_SPECIES_META['e-'].radius,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      facing: 1,
      invulnTimer: 0,
      photonCooldown: 0,
      decayTimer: null,
      decayMax: null,
      trail: [],
    };
  }

  public start(world: KineticPhysicsWorld) {
    this.active = true;
    this.paused = false;
    this.score = 0;
    this.combo = 0;
    this.reactionCount = 0;
    this.lastReaction = IDLE_REACTION;
    this.falling = [];
    this.outgoing = [];
    this.pulseWaves = [];
    this.flashes = [];
    this.spawnTimer = 0.25;
    this.clearInputs();

    const floorY = world.getFloorTopY();
    let spawnX = world.width * 0.5;
    let spawnY = floorY - 120;
    const solids = world.getAllSolidPlatformBodies();
    if (solids.length > 0) {
      let bestBody: Matter.Body | null = null;
      let bestScore = Infinity;
      for (const b of solids) {
        const distCenter = Math.abs(b.position.x - world.width * 0.5);
        if (distCenter < bestScore) {
          bestScore = distCenter;
          bestBody = b;
        }
      }
      if (bestBody) {
        spawnX = Math.max(40, Math.min(world.width - 40, bestBody.position.x));
        spawnY = Math.max(96, bestBody.bounds.min.y - 36);
      }
    }

    this.player = this.createInitialPlayer(spawnX, spawnY);
    this.altitudeMultiplier = computeAltitudeMultiplier(spawnY, floorY);
    this.lastHudChargeBucket = 10;
    this.lastHudDecayBucket = -1;

    this.spawnSkyParticle(world.width, 'pion_plus');
    this.spawnSkyParticle(world.width, 'muon');
    this.spawnSkyParticle(world.width, 'photon');
    this.emitHud();
  }

  public stop() {
    this.active = false;
    this.paused = false;
    this.clearInputs();
    this.falling = [];
    this.outgoing = [];
    this.pulseWaves = [];
    this.flashes = [];
    this.emitHud();
  }

  public togglePause() {
    if (!this.active) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.clearInputs();
    }
    this.emitHud();
  }

  public clearInputs() {
    this.input.left = false;
    this.input.right = false;
    this.input.jumpHeld = false;
    this.input.jumpPressed = false;
    this.input.emitPressed = false;
  }

  public getHudSnapshot(): ParticleGameHudState {
    const meta = PLAYABLE_SPECIES_META[this.player.species];
    return {
      active: this.active,
      paused: this.paused,
      playerSpecies: this.player.species,
      playerSymbol: meta.symbol,
      playerName: meta.name,
      score: this.score,
      highScore: this.highScore,
      combo: this.combo,
      altitudeMultiplier: this.altitudeMultiplier,
      photonCharge: Math.max(0, Math.min(1, 1 - this.player.photonCooldown / 0.45)),
      decayProgress:
        this.player.decayTimer !== null && this.player.decayMax
          ? Math.max(0, Math.min(1, this.player.decayTimer / this.player.decayMax))
          : null,
      lastReaction: this.lastReaction,
      reactionCount: this.reactionCount,
    };
  }

  private emitHud() {
    this.onHudChange(this.getHudSnapshot());
  }

  private spawnSkyParticle(viewportWidth: number, forcedKind?: FallingParticleKind) {
    const roll = Math.random();
    const needsElectronBeam = PLAYABLE_SPECIES_META[this.player.species].charge > 0;

    let kind: FallingParticleKind;
    if (forcedKind) {
      kind = forcedKind;
    } else if (needsElectronBeam && roll < 0.16) {
      kind = 'electron';
    } else if (roll < 0.22) {
      kind = 'pion_plus';
    } else if (roll < 0.39) {
      kind = 'pion_minus';
    } else if (roll < 0.50) {
      kind = 'pion_zero';
    } else if (roll < 0.63) {
      kind = 'kaon_plus';
    } else if (roll < 0.75) {
      kind = 'kaon_zero';
    } else if (roll < 0.85) {
      kind = 'photon';
    } else if (roll < 0.92) {
      kind = 'positron';
    } else {
      kind = 'muon';
    }

    const spec = PARTICLE_SPECS[kind];
    const margin = 44;
    const x = margin + Math.random() * Math.max(40, viewportWidth - margin * 2);
    const y = 36 + Math.random() * 10;
    const drift =
      kind === 'muon'
        ? (Math.random() - 0.5) * 42
        : kind === 'photon'
          ? (Math.random() - 0.5) * 115
          : (Math.random() - 0.5) * 65;

    this.falling.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: drift,
      vy: spec.baseVy * (0.9 + Math.random() * 0.24),
      radius: spec.radius,
      age: 0,
      decayTime: kind === 'pion_zero' ? 1.45 + Math.random() * 1.1 : null,
      phase: Math.random() * Math.PI * 2,
      grazed: false,
      trail: [{ x, y }],
    });
  }

  private spawnOutgoingProducts(
    originX: number,
    originY: number,
    products: SplitOffProductSpec[],
    baseAngle: number,
  ) {
    const count = products.length;
    products.forEach((prod, idx) => {
      const spread = count === 1 ? 0 : (idx - (count - 1) / 2) * 0.85;
      const angle = baseAngle + spread + (Math.random() - 0.5) * 0.22;
      const speed =
        prod.style === 'neutrino'
          ? 365
          : prod.style === 'photon'
            ? 310
            : 215 + Math.random() * 55;

      this.outgoing.push({
        id: this.nextId++,
        symbol: prod.symbol,
        style: prod.style,
        charge: prod.charge,
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        maxAge: prod.style === 'neutrino' ? 1.2 : 1.45,
        trail: [{ x: originX, y: originY }],
      });
    });
  }

  private applyPlayerTransmutation(nextSpecies: PlayableParticleSpecies) {
    if (this.player.species === nextSpecies) return;
    const meta = PLAYABLE_SPECIES_META[nextSpecies];
    this.player.species = nextSpecies;
    this.player.radius = meta.radius;
    this.player.decayTimer = meta.lifetimeSec;
    this.player.decayMax = meta.lifetimeSec;
  }

  private triggerInteraction(
    particle: FallingParticle,
    viaPhotonPulse: boolean,
    isGraze = false,
  ) {
    const outcome = evaluateParticleInteraction(this.player.species, particle.kind, {
      viaPhotonPulse,
      playerAirborne: !this.player.grounded,
      kaonPhaseCos: Math.cos(particle.phase),
      combo: this.combo,
      altitudeMultiplier: this.altitudeMultiplier,
      isGraze,
    });

    this.score = Math.max(0, this.score + outcome.deltaPoints);
    this.combo = outcome.nextCombo;
    this.lastReaction = outcome.reaction;
    this.reactionCount++;

    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        window.localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // ignore
      }
    }

    const vertexX = (this.player.x + particle.x) * 0.5;
    const vertexY = (this.player.y + particle.y) * 0.5;
    const recoilAngle = Math.atan2(particle.y - this.player.y - 36, particle.x - this.player.x);

    this.applyPlayerTransmutation(outcome.nextPlayerSpecies);

    if (outcome.splitOffProducts.length > 0) {
      this.spawnOutgoingProducts(vertexX, vertexY, outcome.splitOffProducts, recoilAngle);
    }

    if (particle.kind === 'photon' && outcome.reaction.isPositive) {
      this.player.photonCooldown = 0;
    }

    if (!outcome.reaction.isPositive) {
      this.player.invulnTimer = 0.65;
      this.player.vy = Math.min(this.player.vy, -210);
      this.player.vx = this.player.x < particle.x ? -190 : 190;
      audioEngine.playCollisionThud('terracotta', 0.55);
    } else {
      if (outcome.deltaPoints >= 80) {
        this.player.vy = Math.min(this.player.vy, -260);
        audioEngine.playIncinerateChime();
      } else {
        audioEngine.playWeldSnap(particle.kind === 'kaon_plus' ? 'ceramic' : 'glass');
      }
    }

    this.flashes.push({
      x: vertexX,
      y: vertexY,
      age: 0,
      maxAge: 1.05,
      deltaPoints: outcome.deltaPoints,
      label: `${outcome.deltaPoints >= 0 ? '+' : ''}${outcome.deltaPoints} ${outcome.reaction.equation}`,
      isPositive: outcome.reaction.isPositive,
    });

    this.emitHud();
  }

  public step(deltaMs: number, world: KineticPhysicsWorld) {
    if (!this.active || this.paused) return;

    const dt = Math.min(0.033, Math.max(0.001, deltaMs / 1000));
    const p = this.player;
    const pMeta = PLAYABLE_SPECIES_META[p.species];
    const floorY = world.getFloorTopY();

    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.photonCooldown = Math.max(0, p.photonCooldown - dt);

    // Real weak decay for unstable charged particles (μ⁻, π⁻, π⁺, K⁻, K⁺) — neutrino splits off!
    if (p.decayTimer !== null) {
      p.decayTimer -= dt;
      if (p.decayTimer <= 0) {
        const decay = evaluateSpontaneousDecay(p.species);
        if (decay) {
          this.applyPlayerTransmutation(decay.nextSpecies);
          this.spawnOutgoingProducts(p.x, p.y, decay.splitOffProducts, -Math.PI / 2);
          const pts = Math.round(decay.basePoints * this.altitudeMultiplier);
          this.score += pts;
          this.lastReaction = { ...decay.reaction, deltaPoints: pts };
          this.reactionCount++;
          this.flashes.push({
            x: p.x,
            y: p.y - 12,
            age: 0,
            maxAge: 1.15,
            deltaPoints: pts,
            label: `+${pts} ${decay.reaction.equation}`,
            isPositive: true,
          });
          audioEngine.playWeldSnap('ceramic');
          this.emitHud();
        }
      }
    }

    if (this.input.jumpPressed) {
      p.jumpBufferTimer = 0.12;
      this.input.jumpPressed = false;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (this.input.emitPressed) {
      this.input.emitPressed = false;
      if (p.photonCooldown <= 0) {
        p.photonCooldown = 0.45;
        this.pulseWaves.push({
          x: p.x,
          y: p.y,
          radius: p.radius + 4,
          maxRadius: 108,
          alpha: 0.9,
        });
        audioEngine.playWeldSnap('glass');
      }
    }

    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const maxSpeed = 350 * pMeta.speedMult;
    const accel = (p.grounded ? 2600 : 1950) * pMeta.speedMult;
    const friction = p.grounded ? 2200 : 480;

    if (moveDir !== 0) {
      p.facing = moveDir > 0 ? 1 : -1;
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > maxSpeed) p.vx = Math.sign(p.vx) * maxSpeed;
    } else {
      const decel = friction * dt;
      if (Math.abs(p.vx) <= decel) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel;
    }

    if (p.grounded) p.coyoteTimer = 0.1;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = -615 * pMeta.jumpMult;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      audioEngine.playWeldSnap('ceramic');
    }

    if (!this.input.jumpHeld && p.vy < -210) {
      p.vy += 1500 * dt;
    }

    p.vy = Math.min(820, p.vy + 1480 * dt);

    const prevBottom = p.y + p.radius;
    const prevTop = p.y - p.radius;
    const prevVy = p.vy;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.x < p.radius + 6) {
      p.x = p.radius + 6;
      if (p.vx < 0) p.vx = 0;
    } else if (p.x > world.width - p.radius - 6) {
      p.x = world.width - p.radius - 6;
      if (p.vx > 0) p.vx = 0;
    }
    if (p.y < 54 + p.radius) {
      p.y = 54 + p.radius;
      if (p.vy < 0) p.vy = 0;
    }

    p.grounded = false;

    const solidBodies = world.getAllSolidPlatformBodies();
    for (const body of solidBodies) {
      const b = body.bounds;
      if (p.x + p.radius <= b.min.x + 2 || p.x - p.radius >= b.max.x - 2) continue;
      if (p.y + p.radius <= b.min.y || p.y - p.radius >= b.max.y) continue;

      const overlapLeft = p.x + p.radius - b.min.x;
      const overlapRight = b.max.x - (p.x - p.radius);
      const overlapTop = p.y + p.radius - b.min.y;
      const overlapBottom = b.max.y - (p.y - p.radius);

      if (
        p.vy >= 0 &&
        prevBottom <= b.min.y + 18 &&
        overlapTop <= Math.min(overlapLeft, overlapRight) + 12
      ) {
        p.y = b.min.y - p.radius;
        p.vy = 0;
        p.grounded = true;
        const stompThreshold = p.species === 'mu-' || p.species === 'K-' || p.species === 'K+' ? 140 : 220;
        if (prevVy > stompThreshold) {
          const meta = world.bodyMeta.get(body.id);
          if (meta?.kind === 'completed-shard') {
            world.queueShardSplit(body.id);
          }
        }
      } else if (
        p.vy < 0 &&
        prevTop >= b.max.y - 16 &&
        overlapBottom <= Math.min(overlapLeft, overlapRight) + 8
      ) {
        p.y = b.max.y + p.radius;
        p.vy = 20;
      } else if (overlapLeft < overlapRight && overlapLeft < overlapTop) {
        p.x = b.min.x - p.radius;
        if (p.vx > 0) p.vx = 0;
      } else if (overlapRight < overlapTop) {
        p.x = b.max.x + p.radius;
        if (p.vx < 0) p.vx = 0;
      }
    }

    if (p.y + p.radius >= floorY) {
      p.y = floorY - p.radius;
      p.vy = 0;
      p.grounded = true;
    }

    const lastPt = p.trail[p.trail.length - 1];
    if (!lastPt || Math.hypot(p.x - lastPt.x, p.y - lastPt.y) >= 5) {
      p.trail.push({ x: p.x, y: p.y, species: p.species });
      if (p.trail.length > 26) p.trail.shift();
    }

    const nextAlt = computeAltitudeMultiplier(p.y, floorY);
    const chargeBucket = Math.round(Math.max(0, Math.min(1, 1 - p.photonCooldown / 0.45)) * 10);
    const decayBucket =
      p.decayTimer !== null && p.decayMax ? Math.round((p.decayTimer / p.decayMax) * 20) : -1;
    if (
      nextAlt !== this.altitudeMultiplier ||
      chargeBucket !== this.lastHudChargeBucket ||
      decayBucket !== this.lastHudDecayBucket
    ) {
      this.altitudeMultiplier = nextAlt;
      this.lastHudChargeBucket = chargeBucket;
      this.lastHudDecayBucket = decayBucket;
      this.emitHud();
    }

    for (let i = this.pulseWaves.length - 1; i >= 0; i--) {
      const wave = this.pulseWaves[i];
      wave.radius += 390 * dt;
      wave.alpha = Math.max(0, 1 - wave.radius / wave.maxRadius);
      if (wave.radius >= wave.maxRadius) this.pulseWaves.splice(i, 1);
    }

    for (let i = this.outgoing.length - 1; i >= 0; i--) {
      const out = this.outgoing[i];
      out.age += dt;
      if (out.charge !== 0) {
        const omega = out.charge * (out.style === 'muon_pos' ? 0.55 : 0.72) * dt;
        const cos = Math.cos(omega);
        const sin = Math.sin(omega);
        const nvx = out.vx * cos - out.vy * sin;
        const nvy = out.vx * sin + out.vy * cos;
        out.vx = nvx;
        out.vy = nvy;
      }
      out.x += out.vx * dt;
      out.y += out.vy * dt;
      const lp = out.trail[out.trail.length - 1];
      if (!lp || Math.hypot(out.x - lp.x, out.y - lp.y) >= 4) {
        out.trail.push({ x: out.x, y: out.y });
        if (out.trail.length > 36) out.trail.shift();
      }
      if (out.age >= out.maxAge) {
        this.outgoing.splice(i, 1);
      }
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.falling.length < 12) {
      this.spawnSkyParticle(world.width);
      this.spawnTimer = Math.max(0.55, 1.0 - Math.min(0.4, this.score / 2600));
    }

    for (let i = this.falling.length - 1; i >= 0; i--) {
      const fp = this.falling[i];
      const spec = PARTICLE_SPECS[fp.kind];
      fp.age += dt;
      fp.phase += dt * 3.0;

      if (spec.curvature !== 0) {
        const theta = spec.curvature * dt;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const nvx = fp.vx * cos - fp.vy * sin;
        const nvy = fp.vx * sin + fp.vy * cos;
        fp.vx = nvx;
        fp.vy = Math.max(spec.baseVy * 0.45, nvy);
      }

      fp.x += fp.vx * dt;
      fp.y += fp.vy * dt;

      const lastTrail = fp.trail[fp.trail.length - 1];
      if (!lastTrail || Math.hypot(fp.x - lastTrail.x, fp.y - lastTrail.y) >= 4) {
        fp.trail.push({ x: fp.x, y: fp.y });
        if (fp.trail.length > 48) fp.trail.shift();
      }

      if (fp.kind === 'pion_zero' && fp.decayTime !== null && fp.age >= fp.decayTime) {
        this.falling.splice(i, 1);
        for (const dir of [-1, 1]) {
          this.falling.push({
            id: this.nextId++,
            kind: 'photon',
            x: fp.x + dir * 8,
            y: fp.y,
            vx: dir * (120 + Math.random() * 45),
            vy: 155,
            radius: PARTICLE_SPECS.photon.radius,
            age: 0,
            decayTime: null,
            phase: 0,
            grazed: false,
            trail: [{ x: fp.x, y: fp.y }],
          });
        }
        this.flashes.push({
          x: fp.x,
          y: fp.y,
          age: 0,
          maxAge: 0.75,
          deltaPoints: 0,
          label: 'π⁰ → γ + γ',
          isPositive: true,
        });
        continue;
      }

      let consumedByPulse = false;
      for (const wave of this.pulseWaves) {
        if (Math.hypot(fp.x - wave.x, fp.y - wave.y) <= wave.radius + fp.radius) {
          this.triggerInteraction(fp, true, false);
          this.falling.splice(i, 1);
          consumedByPulse = true;
          break;
        }
      }
      if (consumedByPulse) continue;

      const distToP = Math.hypot(p.x - fp.x, p.y - fp.y);
      const hitDist = p.radius + fp.radius;
      if (distToP <= hitDist) {
        const sameCharge = spec.charge !== 0 && spec.charge === pMeta.charge;
        const isHostile =
          sameCharge ||
          (p.species === 'e-' &&
            ((fp.kind === 'positron' && p.grounded) ||
              (fp.kind === 'kaon_zero' && Math.cos(fp.phase) < 0)));

        if (!isHostile || p.invulnTimer <= 0) {
          this.triggerInteraction(fp, false, false);
          this.falling.splice(i, 1);
          continue;
        }
      } else if (
        fp.kind === 'muon' &&
        !fp.grazed &&
        distToP <= hitDist + 28 &&
        fp.y > p.y - 6 &&
        pMeta.charge < 0
      ) {
        fp.grazed = true;
        this.triggerInteraction(fp, false, true);
      }

      if (fp.y > floorY + 24 || fp.x < -60 || fp.x > world.width + 60) {
        this.falling.splice(i, 1);
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      f.y -= 20 * dt;
      if (f.age >= f.maxAge) this.flashes.splice(i, 1);
    }
  }
}

function drawWavyTrail(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  amplitude: number,
  wavelength: number,
) {
  if (pts.length < 2) return;
  let dist = 0;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.5) continue;
    const nx = -dy / segLen;
    const ny = dx / segLen;
    const steps = Math.max(2, Math.ceil(segLen / 4));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const d = dist + segLen * t;
      const wave = Math.sin((d / wavelength) * Math.PI * 2) * amplitude;
      ctx.lineTo(a.x + dx * t + nx * wave, a.y + dy * t + ny * wave);
    }
    dist += segLen;
  }
  ctx.stroke();
}

function drawChamberTrack(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  color: string,
  style: 'straight' | 'curved_light' | 'curved_heavy' | 'neutral_dotted' | 'wavy' | 'neutrino',
  alphaScale = 1,
) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style === 'wavy') {
    ctx.globalAlpha = 0.85 * alphaScale;
    ctx.lineWidth = 1.5;
    drawWavyTrail(ctx, pts, 3.2, 14);
    ctx.restore();
    return;
  }

  if (style === 'neutrino') {
    ctx.globalAlpha = 0.58 * alphaScale;
    ctx.lineWidth = 1.15;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (style === 'neutral_dotted') {
    ctx.globalAlpha = 0.65 * alphaScale;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([2.5, 5]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.globalAlpha = (style === 'straight' ? 0.78 : 0.86) * alphaScale;
  ctx.lineWidth = style === 'curved_heavy' ? 2.1 : style === 'straight' ? 1.35 : 1.65;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();

  if (style === 'curved_heavy' || style === 'curved_light') {
    const step = style === 'curved_heavy' ? 2 : 4;
    const dotR = style === 'curved_heavy' ? 1.9 : 1.25;
    ctx.globalAlpha = 0.55 * alphaScale;
    for (let i = 1; i < pts.length - 1; i += step) {
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function renderParticleGame(
  ctx: CanvasRenderingContext2D,
  game: ParticleGameController,
  isDark: boolean,
) {
  if (!game.active) return;

  ctx.save();

  for (const wave of game.pulseWaves) {
    ctx.save();
    ctx.globalAlpha = wave.alpha * 0.78;
    ctx.strokeStyle = isDark ? '#FDE293' : '#C57B00';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const out of game.outgoing) {
    const fade = Math.max(0, 1 - out.age / out.maxAge);
    const color =
      out.style === 'neutrino'
        ? isDark
          ? '#5EEAD4'
          : '#0F766E'
        : out.style === 'photon'
          ? isDark
            ? '#FDE293'
            : '#C57B00'
          : out.style === 'muon_pos'
            ? isDark
              ? '#F472B6'
              : '#9D174D'
            : out.charge > 0
              ? isDark
                ? '#81C995'
                : '#137333'
              : out.charge < 0
                ? isDark
                  ? '#F28B82'
                  : '#B31412'
                : isDark
                  ? '#BDC1C6'
                  : '#5F6368';

    const trackStyle =
      out.style === 'neutrino'
        ? 'neutrino'
        : out.style === 'photon'
          ? 'wavy'
          : out.style === 'pion_neutral' || out.style === 'kaon_neutral'
            ? 'neutral_dotted'
            : 'curved_light';

    drawChamberTrack(ctx, out.trail, color, trackStyle, fade);

    ctx.save();
    ctx.globalAlpha = Math.min(1, fade * 1.2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(out.x, out.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(out.symbol, out.x + 6, out.y - 2);
    ctx.restore();
  }

  for (const fp of game.falling) {
    const spec = PARTICLE_SPECS[fp.kind];
    let color = isDark ? spec.colorDark : spec.colorLight;
    let displaySymbol = spec.symbol;

    if (fp.kind === 'kaon_zero') {
      const safe = Math.cos(fp.phase) >= 0;
      color = safe ? (isDark ? '#80CBC4' : '#00695C') : isDark ? '#F48FB1' : '#880E4F';
      displaySymbol = safe ? 'K_S' : 'K_L';
    }

    drawChamberTrack(ctx, fp.trail, color, spec.trackStyle, 1);

    const speed = Math.hypot(fp.vx, fp.vy) || 1;
    const ux = fp.vx / speed;
    const uy = fp.vy / speed;

    ctx.save();
    ctx.translate(fp.x, fp.y);

    ctx.fillStyle = spec.charge === 0 ? (isDark ? '#131416' : '#F8F9FA') : color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ux * 7, uy * 7);
    ctx.lineTo(ux * 2 - uy * 3.2, uy * 2 + ux * 3.2);
    ctx.lineTo(ux * 2 + uy * 3.2, uy * 2 - ux * 3.2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelX = 9;
    const labelY = -2;
    const tw = ctx.measureText(displaySymbol).width;
    ctx.fillStyle = isDark ? 'rgba(19, 20, 22, 0.82)' : 'rgba(248, 249, 250, 0.86)';
    ctx.fillRect(labelX - 2, labelY - 7, tw + 4, 14);
    ctx.fillStyle = color;
    ctx.fillText(displaySymbol, labelX, labelY);

    ctx.restore();
  }

  // Playable Particle Character (clean charged detector node — never neutrino, no eyes/orbits)
  const p = game.player;
  const pMeta = PLAYABLE_SPECIES_META[p.species];
  const pColor = isDark ? pMeta.colorDark : pMeta.colorLight;

  if (p.trail.length >= 2) {
    drawChamberTrack(
      ctx,
      p.trail,
      pColor,
      p.species === 'mu-' ? 'straight' : p.species === 'K-' || p.species === 'K+' ? 'curved_heavy' : 'curved_light',
      0.55,
    );
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // Subtle lifetime decay ring when playing as an unstable particle (μ⁻, π±, K±)
  if (p.decayTimer !== null && p.decayMax) {
    const frac = Math.max(0, Math.min(1, p.decayTimer / p.decayMax));
    ctx.strokeStyle = pColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = pColor;
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isDark ? '#131416' : '#FFFFFF';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pMeta.symbol, 0, 0.5);

  ctx.restore();

  for (const f of game.flashes) {
    const progress = f.age / f.maxAge;
    const alpha = Math.max(0, 1 - progress * progress);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(f.x, f.y);

    const accent = f.isPositive
      ? isDark
        ? '#81C995'
        : '#137333'
      : isDark
        ? '#F28B82'
        : '#B31412';

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const w = ctx.measureText(f.label).width + 10;
    ctx.fillStyle = isDark ? 'rgba(19, 20, 22, 0.88)' : 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(-w / 2, -21, w, 15);
    ctx.fillStyle = accent;
    ctx.fillText(f.label, 0, -9);

    ctx.restore();
  }

  ctx.restore();
}
