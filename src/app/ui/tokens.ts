// The look (design package of 27 Dec 2026, file 01): dark all day, charcoal and gray. Bright colors only on something small.
export const C = {
  page: '#101113', card: '#1A1B1E', card2: '#222327', raised: '#25262A',
  ink: '#E4E5E8', ink2: '#AEB1B8', mute: '#8B8E95',
  gain: '#8CB29B', loss: '#D0868A',
  green: '#00ECA0', red: '#FF3D52', yellow: '#FFF000',
  hair: 'rgba(255,255,255,.08)', ring: 'inset 0 0 0 1px rgba(255,255,255,.07)',
} as const;
export const FONT = "'Inter',system-ui,-apple-system,sans-serif";
/** The soft color of a gain or a loss, in words and numbers. */
export const tone = (v: number | null | undefined) => (v == null || Math.abs(v) < 1e-9 ? C.ink : v > 0 ? C.gain : C.loss);
