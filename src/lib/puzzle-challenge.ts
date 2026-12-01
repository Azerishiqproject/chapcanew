export const PUZZLE = { width: 360, height: 180, size: 44, startX: 8, travel: 300, tolerance: 5, handleSize: 46 } as const;
export const PUZZLE_IMAGES = [
  'landscape', 'forest-stream', 'desert-oasis', 'night-city', 'coastal-lighthouse',
  'autumn-path', 'balloon-valley', 'snow-village', 'bamboo-garden', 'lavender-farm',
  'windmill-fields', 'harbor-boats', 'tropical-waterfall', 'cherry-bridge', 'rice-terraces',
  'space-station', 'canyon-river', 'garden-pond', 'old-town', 'rolling-farmland',
].map(name => `/captcha/${name}.svg`);
export const PUZZLE_MOTIONS = ['arc-up', 'arc-down', 'wave-up', 'wave-down'] as const;
export type PuzzleMotion = typeof PUZZLE_MOTIONS[number];
export interface PuzzleChallenge { x: number; y: number; image: string; motion: PuzzleMotion }
export function createPuzzleChallenge(random = Math.random, previousImage?: string, previousMotion?: PuzzleMotion): PuzzleChallenge {
  const x = 110 + Math.floor(random() * 177), y = 48 + Math.floor(random() * 70);
  const available = PUZZLE_IMAGES.filter(image => image !== previousImage);
  const motions = PUZZLE_MOTIONS.filter(motion => motion !== previousMotion);
  return { x, y, image: available[Math.min(available.length - 1, Math.max(0, Math.floor(random() * available.length)))], motion: motions[Math.min(motions.length - 1, Math.max(0, Math.floor(random() * motions.length)))] };
}
export function puzzlePosition(start: number, deltaCss: number, travelCss: number) {
  if (!Number.isFinite(travelCss) || travelCss <= 0) return Math.max(0, Math.min(PUZZLE.travel, start));
  return Math.max(0, Math.min(PUZZLE.travel, start + deltaCss / travelCss * PUZZLE.travel));
}
type PuzzlePath = Pick<PuzzleChallenge, 'x' | 'y'> & Partial<Pick<PuzzleChallenge, 'motion'>>;
/** One stable path per attempt. Every path passes exactly through the gap. */
export function puzzlePoint(challenge: PuzzlePath, position: number) {
  const distance = Math.max(0, Math.min(PUZZLE.travel, position));
  const motion = challenge.motion ?? 'arc-up', wave = motion.startsWith('wave');
  const direction = motion.endsWith('up') ? -1 : 1;
  const phase = distance / (challenge.x - PUZZLE.startX);
  const offset = direction * (wave ? 14 : 24) * Math.sin((wave ? 2 : 1) * Math.PI * phase);
  return { x: PUZZLE.startX + distance, y: Math.max(8, Math.min(PUZZLE.height - PUZZLE.size - 8, challenge.y + offset)) };
}
export function puzzleMatches(challenge: PuzzlePath, position: number) {
  if (!Number.isFinite(position) || position < 0 || position > PUZZLE.travel) return false;
  const point = puzzlePoint(challenge, position);
  return Math.abs(point.x - challenge.x) <= PUZZLE.tolerance && Math.abs(point.y - challenge.y) <= PUZZLE.tolerance;
}
