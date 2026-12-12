import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYABLE_SPECIES_META,
  computeAltitudeMultiplier,
  evaluateParticleInteraction,
  evaluateSpontaneousDecay,
  type FallingParticleKind,
  type PlayableParticleSpecies,
} from './particleGame.ts';

test('altitude multiplier rewards climbing stacked task platforms', () => {
  const floor = 800;
  const onFloor = computeAltitudeMultiplier(floor - 14, floor);
  const midAir = computeAltitudeMultiplier(floor - 280, floor);
  const highTower = computeAltitudeMultiplier(140, floor);

  assert.equal(onFloor, 1);
  assert.ok(midAir > onFloor);
  assert.ok(highTower <= 2.5 && highTower >= 2.2);
});

test('main playable particle never becomes a neutrino across any reaction or decay', () => {
  const speciesList = Object.keys(PLAYABLE_SPECIES_META) as PlayableParticleSpecies[];
  const incomingList: FallingParticleKind[] = [
    'pion_plus',
    'pion_minus',
    'pion_zero',
    'kaon_plus',
    'kaon_zero',
    'photon',
    'positron',
    'electron',
    'muon',
  ];

  for (const sp of speciesList) {
    assert.equal(Math.abs(PLAYABLE_SPECIES_META[sp].charge), 1, `${sp} must be a charged particle`);
    assert.ok(!PLAYABLE_SPECIES_META[sp].symbol.includes('ν'), `${sp} must not be a neutrino`);
    for (const inc of incomingList) {
      const outcome = evaluateParticleInteraction(sp, inc, {
        viaPhotonPulse: false,
        playerAirborne: true,
        kaonPhaseCos: 1,
        combo: 1,
        altitudeMultiplier: 1.4,
      });
      assert.equal(
        Math.abs(PLAYABLE_SPECIES_META[outcome.nextPlayerSpecies].charge),
        1,
        `next species from ${sp}+${inc} must stay charged`,
      );
      assert.ok(!PLAYABLE_SPECIES_META[outcome.nextPlayerSpecies].symbol.includes('ν'));
    }
    const decay = evaluateSpontaneousDecay(sp);
    if (decay) {
      assert.equal(Math.abs(PLAYABLE_SPECIES_META[decay.nextSpecies].charge), 1);
      assert.ok(!PLAYABLE_SPECIES_META[decay.nextSpecies].symbol.includes('ν'));
    }
  }
});

test('e- + pi+ transmutes player to pi- while splitting off neutrino nu_e and pi+', () => {
  const outcome = evaluateParticleInteraction('e-', 'pion_plus', {
    viaPhotonPulse: false,
    playerAirborne: false,
    kaonPhaseCos: 1,
    combo: 0,
    altitudeMultiplier: 1.5,
  });
  assert.equal(outcome.nextPlayerSpecies, 'pi-');
  assert.ok(outcome.splitOffProducts.some((p) => p.symbol === 'νₑ' && p.style === 'neutrino'));
  assert.ok(outcome.deltaPoints > 0);
});

test('unstable charged main particles decay into lighter charged particles while emitting neutrinos', () => {
  const piDecay = evaluateSpontaneousDecay('pi-');
  assert.ok(piDecay);
  assert.equal(piDecay.nextSpecies, 'mu-');
  assert.equal(piDecay.splitOffProducts[0].symbol, 'ν̄_μ');

  const muDecay = evaluateSpontaneousDecay('mu-');
  assert.ok(muDecay);
  assert.equal(muDecay.nextSpecies, 'e-');
  assert.equal(muDecay.splitOffProducts.length, 2);
});

test('airborne e- + e+ produces muon pair and grounded positron backfires', () => {
  const jackpot = evaluateParticleInteraction('e-', 'positron', {
    viaPhotonPulse: false,
    playerAirborne: true,
    kaonPhaseCos: 1,
    combo: 1,
    altitudeMultiplier: 1.5,
  });
  assert.equal(jackpot.nextPlayerSpecies, 'mu-');
  assert.equal(jackpot.splitOffProducts[0].symbol, 'μ⁺');
  assert.ok(jackpot.deltaPoints >= 150);

  const backfire = evaluateParticleInteraction('e-', 'positron', {
    viaPhotonPulse: false,
    playerAirborne: false,
    kaonPhaseCos: 1,
    combo: 3,
    altitudeMultiplier: 1.0,
  });
  assert.equal(backfire.nextPlayerSpecies, 'e-');
  assert.ok(backfire.deltaPoints < 0);
  assert.equal(backfire.nextCombo, 0);
});
