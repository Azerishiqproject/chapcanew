export const PUZZLE = { width: 360, height: 180, size: 44, startX: 8, travel: 300, tolerance: 5, handleSize: 46 } as const;
export const PUZZLE_IMAGES = [
  'landscape', 'forest-stream', 'desert-oasis', 'night-city', 'coastal-lighthouse',
  'autumn-path', 'balloon-valley', 'snow-village', 'bamboo-garden', 'lavender-farm',
  'windmill-fields', 'harbor-boats', 'tropical-waterfall', 'cherry-bridge', 'rice-terraces',
  'space-station', 'canyon-river', 'garden-pond', 'old-town', 'rolling-farmland',
].map(name => `/captcha/${name}.svg`);
export interface PuzzleChallenge { x: number; y: number; image: string }
export function createPuzzleChallenge(random = Math.random, previousImage?: string): PuzzleChallenge {
  const x = 110 + Math.floor(random() * 177), y = 48 + Math.floor(random() * 70);
  const available = PUZZLE_IMAGES.filter(image => image !== previousImage);
  return { x, y, image: available[Math.min(available.length - 1, Math.max(0, Math.floor(random() * available.length)))] };
}
export function puzzlePosition(start: number, deltaCss: number, travelCss: number) {
  if (!Number.isFinite(travelCss) || travelCss <= 0) return Math.max(0, Math.min(PUZZLE.travel, start));
  return Math.max(0, Math.min(PUZZLE.travel, start + deltaCss / travelCss * PUZZLE.travel));
}
export function puzzleMatches(challenge: Pick<PuzzleChallenge, 'x' | 'y'>, position: number) { return Number.isFinite(position) && Math.abs(PUZZLE.startX + position - challenge.x) <= PUZZLE.tolerance; }
