// A placed stick drops in from about a stick's length above and bounces twice.
export const DROP = { fall: 0.26, height: 46, wobble: [3, 1], settle: 0.06 }
// A wall drops onto its hubs and catches between them, `catch` of its height still standing
// proud, knocks back up by `knock`, then grinds down into its slot in `steps` judders, each a
// quick slide (`slide` of the step) and a stop, shaking along its length by up to `shake` as it
// slides, `rate` times a second. Grit spreads `ring` of the board's spacing out round its foot
// over `grit` seconds as it seats, half as far as it catches, and dust billows up over `dust`
// seconds at `dustStrength` of its full thickness. Lengths in seconds, sizes in board
// units.
export const GRIND = {
    catch: 0.55,
    knock: 1.2,
    knockTime: 0.05,
    pause: 0.06,
    seconds: 0.36,
    steps: 4,
    slide: 0.4,
    shake: 0.6,
    rate: 32,
    grit: 0.5,
    ring: 0.16,
    dust: 0.7,
    dustStrength: 0.7
}
// Undo and history steps without an action take no longer than this.
export const QUICK = 0.18
// A sealed region's water, as fractions of the flood's length: jets shoot in over the notches,
// the water spreads from where they land until it covers the region, then rises to its level.
export const FLOOD = {
    seconds: 1.6,
    jet: { from: 0, to: 0.16, fadeFrom: 0.66 },
    spread: { from: 0.1, to: 0.72 },
    rise: { from: 0.7, to: 1 }
}
// While a jet runs, surges swell it by up to `pulse` of its width, `waves` along it at a time,
// `pulses` a second; streaks of light run down it at `streakSpeed` a second.
export const JET_FLOW = { pulse: 0.16, waves: 2.5, pulses: 7, streakSpeed: 90 }
// Rings splash out where a jet lands, `period` seconds each, as wide as `size` of the board's
// spacing; each ring starts its share of a period after the first.
export const SPLASH = { rings: [0, 0.5], period: 0.42, size: 0.2 }
