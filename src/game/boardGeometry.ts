import type { PlayerColor, TileKind } from './types';
import { PROPERTIES, STATIONS } from './data';

/**
 * Standard 15x15 Ludo Board Track (52 outer tiles clockwise, indices 0..51)
 * Quadrant 0 (Red, top-left base): starts at 0 (row 6, col 1)
 * Quadrant 1 (Green, top-right base): starts at 13 (row 1, col 8)
 * Quadrant 2 (Yellow, bottom-right base): starts at 26 (row 8, col 13)
 * Quadrant 3 (Blue, bottom-left base): starts at 39 (row 13, col 6)
 */
export const TRACK_COORDS: Array<{ row: number; col: number }> = [
  // 0..4: Red horizontal arm rightwards (row 6, col 1..5)
  { row: 6, col: 1 }, // 0 - Red Start (Star)
  { row: 6, col: 2 }, // 1 - টিনশেড রিডিং রুম
  { row: 6, col: 3 }, // 2 - Path
  { row: 6, col: 4 }, // 3 - PowerUp Slot 1
  { row: 6, col: 5 }, // 4 - হাসনাহেনা গার্ডেন
  // 5..10: Top vertical arm upwards (col 6, row 5..0)
  { row: 5, col: 6 }, // 5 - Path
  { row: 4, col: 6 }, // 6 - Path
  { row: 3, col: 6 }, // 7 - প্রেমচাঁদ দাস সাইকিয়াট্রি ভবন
  { row: 2, col: 6 }, // 8 - Star Safe Zone
  { row: 1, col: 6 }, // 9 - Path
  { row: 0, col: 6 }, // 10 - PowerUp Slot 2
  // 11..12: Top tip (row 0, col 7..8)
  { row: 0, col: 7 }, // 11 - পুলিশ স্টেশন (Green Home Column Entrance)
  { row: 0, col: 8 }, // 12 - Path
  // 13..17: Top vertical arm downwards (col 8, row 1..5)
  { row: 1, col: 8 }, // 13 - Green Start (Star)
  { row: 2, col: 8 }, // 14 - নিউম্যান ভবন
  { row: 3, col: 8 }, // 15 - Path
  { row: 4, col: 8 }, // 16 - PowerUp Slot 3
  { row: 5, col: 8 }, // 17 - আলাউদ্দিন হোস্টেল
  // 18..23: Right horizontal arm rightwards (row 6, col 9..14)
  { row: 6, col: 9 }, // 18 - Path
  { row: 6, col: 10 }, // 19 - Path
  { row: 6, col: 11 }, // 20 - লেডিস হোস্টেল
  { row: 6, col: 12 }, // 21 - Star Safe Zone
  { row: 6, col: 13 }, // 22 - Path
  { row: 6, col: 14 }, // 23 - PowerUp Slot 4
  // 24..25: Right tip (col 14, row 7..8)
  { row: 7, col: 14 }, // 24 - ফায়ার স্টেশন (Yellow Home Column Entrance)
  { row: 8, col: 14 }, // 25 - Path
  // 26..30: Right horizontal arm leftwards (row 8, col 13..9)
  { row: 8, col: 13 }, // 26 - Yellow Start (Star)
  { row: 8, col: 12 }, // 27 - মেইন হোস্টেল
  { row: 8, col: 11 }, // 28 - Path
  { row: 8, col: 10 }, // 29 - PowerUp Slot 5
  { row: 8, col: 9 }, // 30 - ইন্টার্ন হোস্টেল
  // 31..36: Bottom vertical arm downwards (col 8, row 9..14)
  { row: 9, col: 8 }, // 31 - Path
  { row: 10, col: 8 }, // 32 - Path
  { row: 11, col: 8 }, // 33 - এডওয়ার্ড ভবন
  { row: 12, col: 8 }, // 34 - Star Safe Zone
  { row: 13, col: 8 }, // 35 - Path
  { row: 14, col: 8 }, // 36 - PowerUp Slot 6
  // 37..38: Bottom tip (row 14, col 7..6)
  { row: 14, col: 7 }, // 37 - ওয়াসা (Blue Home Column Entrance)
  { row: 14, col: 6 }, // 38 - Path
  // 39..43: Bottom vertical arm upwards (col 6, row 13..9)
  { row: 13, col: 6 }, // 39 - Blue Start (Star)
  { row: 12, col: 6 }, // 40 - কলেজ ভবন
  { row: 11, col: 6 }, // 41 - Path
  { row: 10, col: 6 }, // 42 - PowerUp Slot 7
  { row: 9, col: 6 }, // 43 - বহির্বিভাগ (OPD)
  // 44..49: Left horizontal arm leftwards (row 8, col 5..0)
  { row: 8, col: 5 }, // 44 - Path
  { row: 8, col: 4 }, // 45 - Path
  { row: 8, col: 3 }, // 46 - ইমার্জেন্সি ভবন
  { row: 8, col: 2 }, // 47 - Star Safe Zone
  { row: 8, col: 1 }, // 48 - Path
  { row: 8, col: 0 }, // 49 - PowerUp Slot 8
  // 50..51: Left tip (col 0, row 7..6)
  { row: 7, col: 0 }, // 50 - বিদ্যুৎ কেন্দ্র (Red Home Column Entrance)
  { row: 6, col: 0 }, // 51 - Path
];

export const HOME_COLUMN_COORDS: Record<PlayerColor, Array<{ row: number; col: number }>> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

export const START_TRACK_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const STAR_SAFE_INDICES: number[] = [0, 8, 13, 21, 26, 34, 39, 47];

export const POWERUP_SLOT_INDICES: number[] = [3, 10, 16, 23, 29, 36, 42, 49];

export const PROPERTY_BY_TRACK = new Map(PROPERTIES.map((p) => [p.trackIndex, p]));
export const STATION_BY_TRACK = new Map(STATIONS.map((s) => [s.trackIndex, s]));

export function getTileKind(trackIndex: number): TileKind {
  if (
    trackIndex === 0 ||
    trackIndex === 13 ||
    trackIndex === 26 ||
    trackIndex === 39
  ) {
    return 'START_STAR';
  }
  if (STAR_SAFE_INDICES.includes(trackIndex)) return 'STAR';
  if (POWERUP_SLOT_INDICES.includes(trackIndex)) return 'POWERUP_SLOT';
  if (PROPERTY_BY_TRACK.has(trackIndex)) return 'PROPERTY';
  if (STATION_BY_TRACK.has(trackIndex)) return 'STATION';
  return 'PATH';
}

export function isSafeTrackTile(trackIndex: number): boolean {
  return STAR_SAFE_INDICES.includes(trackIndex);
}

/**
 * Total steps from spawn to Home Column entry:
 * Track has 52 tiles; after moving 50 steps from startIndex (0->50 for Red),
 * next step enters Home Column (stepsMoved 51..55 -> homeStep 0..4),
 * and step 56 reaches Center Home (FINISHED)!
 */
export const MAX_TRACK_STEPS = 50;
export const FINISHED_STEPS = 56;

export function getTrackIndexAfterSteps(color: PlayerColor, stepsMoved: number): number {
  return (START_TRACK_INDEX[color] + stepsMoved) % 52;
}

export function getPlayerColorsForCount(count: 2 | 3 | 4): PlayerColor[] {
  if (count === 2) return ['red', 'yellow']; // Opposite corners for fair 2P play!
  if (count === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}
