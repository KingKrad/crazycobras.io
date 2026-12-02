// TACH DIVE's timing: every beat of the answer reveal, worked out here so it can be tested.
// The dial: a STALLED stub, then five bands (TRAFFIC, CRUISING, FAST LANE, TURBO, VROOMILLION), each
// BAND_W wide from BAND_LO; VROOMILLION ends at the redline (1.0). The needle climbs to your band and
// clicks into each one on the way; TURBO and VROOMILLION fake you out at the top of FAST LANE first.
// fx is the effect tier (1..5): the rarity, or the payout in CRAZY MODE. No DOM here (tests load it).

export const BAND_LO = 0.08;
export const BAND_W = 0.184;

// PACE stretches every beat of the dial by the same amount (1 = the original, too-quick timing), so the rhythm
// stays and the whole thing just breathes: the dive in, each click up the bands, the fake-out and the stamp's hold.
const PACE = 1.6;
const DIVE = 0.25 * PACE;
const CLIMB = [0, 0.3, 0.5, 0.7, 0.7, 0.7].map((x) => x * PACE);
const HOLD = [0, 0.45, 0.45, 0.5, 0.55, 0.6].map((x) => x * PACE);
const FAKE_S = 0.5 * PACE;
const SURGE = [0, 0, 0, 0, 0.25, 0.35].map((x) => x * PACE);
const FAKE_V = BAND_LO + 3 * BAND_W - 0.016; // just under the top of FAST LANE (the wobble stays in it)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const easeIn = (t) => clamp(t, 0, 1) ** 3;
// the time fraction at which an eased move reaches fraction f of the way
const easeOutInv = (f) => 1 - Math.cbrt(1 - clamp(f, 0, 1));
const easeInInv = (f) => Math.cbrt(clamp(f, 0, 1));

export function bandLabels(crazy = false) {
  return ["STALLED", "TRAFFIC", "CRUISING", "FAST LANE", "TURBO", crazy ? "JACKPOT" : "VROOMILLION"];
}

export function needleTarget(fx) {
  return fx >= 5 ? 1.03 : BAND_LO + (clamp(fx, 1, 4) - 0.5) * BAND_W;
}

export function bandOf(v) {
  if (v < BAND_LO) return 0;
  return Math.min(5, Math.floor((v - BAND_LO) / BAND_W) + 1);
}

const fxOf = (fx) => clamp(Math.round(fx) || 1, 1, 5);

export function diveTimeline(fxIn, { calm = false } = {}) {
  const fx = fxOf(fxIn);
  const dive = calm ? 0 : DIVE;
  const climbEnd = dive + CLIMB[fx];
  const faking = fx >= 4;
  const fake = faking ? { at: climbEnd, dur: FAKE_S } : null;
  const surge = faking ? { at: climbEnd + FAKE_S, dur: SURGE[fx] } : null;
  const stampAt = surge ? surge.at + surge.dur : climbEnd;
  const end = stampAt + HOLD[fx];
  // when the needle enters each band on the way up
  const climbTo = faking ? FAKE_V : needleTarget(fx);
  const clicks = [];
  for (let b = 1; b <= fx; b++) {
    const th = BAND_LO + (b - 1) * BAND_W;
    if (th <= climbTo) clicks.push({ band: b, at: dive + CLIMB[fx] * easeOutInv(th / climbTo) });
    else {
      const f = (th - FAKE_V) / (needleTarget(fx) - FAKE_V);
      clicks.push({ band: b, at: surge.at + surge.dur * (fx >= 5 ? easeInInv(f) : easeOutInv(f)) });
    }
  }
  return { dive, climbEnd, fake, surge, stampAt, end, clicks };
}

export function needleAt(tl, fxIn, t, { calm = false } = {}) {
  const fx = fxOf(fxIn);
  const faking = fx >= 4;
  const climbTo = faking ? FAKE_V : needleTarget(fx);
  let v;
  if (t <= tl.dive) v = 0;
  else if (t < tl.climbEnd) v = climbTo * easeOut((t - tl.dive) / (tl.climbEnd - tl.dive));
  else if (!faking) v = climbTo;
  else if (t < tl.surge.at) {
    const k = (t - tl.fake.at) / tl.fake.dur;
    v = FAKE_V + (calm ? 0 : 0.012 * Math.sin(k * Math.PI * 7) * (1 - k * 0.5));
  } else {
    const k = (t - tl.surge.at) / tl.surge.dur;
    v = FAKE_V + (needleTarget(fx) - FAKE_V) * (fx >= 5 ? easeIn(k) : easeOut(k));
  }
  return clamp(v, 0, 1.05);
}

// first person during the boost: all the way in, then back out over the last 0.6 s
export function povAt(elapsedMs, durMs) {
  const back = 600;
  if (elapsedMs >= durMs) return 0;
  if (elapsedMs <= durMs - back) return 1;
  return Math.max(0, 1 - smooth((elapsedMs - (durMs - back)) / back));
}

// the in-car camera: low, forward at the car, across to its lane
export function povCamera(pov, { camH, playerZ, laneX }) {
  const s = smooth(pov);
  return { camH: camH + (camH * 0.32 - camH) * s, dz: playerZ * s, x: laneX * s };
}

// The view eases IN over the white-out (0 → 1 in IN_MS) as well as out, so it never pops in on one frame.
const POV_IN_MS = 260;
export function povView(elapsedMs, durMs) {
  return Math.min(povAt(elapsedMs, durMs), smooth(elapsedMs / POV_IN_MS));
}

// Mild cabin motion for the driver's seat, all of it smooth (no per-frame random jitter) and hard-capped so
// the view stays comfortable: sway (leaning into a bend) at most 1.2% of the width, bob and squat at most
// 1% of the height, shake at most 1.2 art pixels and only while the camera is kicked.
// curve: the road's bend here (about -4.2..4.2), kick: 0..1+ launch punch, speed: 0..1. Returns art pixels.
export const CABIN_CAP = { sway: 0.012, lift: 0.01, shake: 1.2 };
export function cabinMotion({ t = 0, curve = 0, kick = 0, speed = 0, W = 640, H = 480, u = 2 } = {}) {
  const k = clamp(kick, 0, 1), s = clamp(speed, 0, 1);
  const sway = clamp(-curve / 4.2, -1, 1) * CABIN_CAP.sway * W;
  const bob = Math.sin(t * 8.5) * 0.0025 * H * s;
  const squat = smooth(k) * 0.007 * H;
  const shake = (Math.sin(t * 61) + Math.sin(t * 97 + 1.3)) * 0.5 * CABIN_CAP.shake * u * k;
  return { x: sway + shake, y: clamp(bob + squat, -CABIN_CAP.lift * H, CABIN_CAP.lift * H) + shake * 0.6 };
}
