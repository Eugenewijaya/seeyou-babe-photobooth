export interface TrackCue {
  frameIndex: 0 | 1 | 2 | 3;
  lyricLines: readonly string[];
  poseHint: string;
  /** Frequency chord in Hz played warmly during this 4-beat bar */
  chordHz: readonly number[];
  /** Gentle melody notes in Hz across the bar */
  melodyHz: readonly number[];
}

export interface TrackManifest {
  id: string;
  title: string;
  subtitle: string;
  bpm: number;
  /** Total duration of one pose cycle in milliseconds (countdown 3-2-1 + shutter hold) */
  barDurationMs: number;
  silent?: boolean;
  cues: readonly [TrackCue, TrackCue, TrackCue, TrackCue];
}

export const TRACKS: readonly TrackManifest[] = [
  {
    id: "winter-chime",
    title: "Winter Chime",
    subtitle: "Warm bell keys · 96 BPM",
    bpm: 96,
    barDurationMs: 3600,
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["MILES APART YET", "I GAVE U MY HEART"],
        poseHint: "Reach to the center seam for a half-heart",
        chordHz: [261.63, 329.63, 392.0, 493.88], // Cmaj7
        melodyHz: [523.25, 659.25, 587.33, 523.25],
      },
      {
        frameIndex: 1,
        lyricLines: ["DIFFERENT TIME ZONES", "SAME EXACT BEAT"],
        poseHint: "Look softly across the center line",
        chordHz: [220.0, 261.63, 329.63, 392.0], // Am7
        melodyHz: [493.88, 523.25, 659.25, 587.33],
      },
      {
        frameIndex: 2,
        lyricLines: ["SAVE THIS SMILE", "UNTIL WE MEET AGAIN"],
        poseHint: "Rest your chin gently on your hands",
        chordHz: [174.61, 220.0, 261.63, 329.63], // Fmaj7
        melodyHz: [440.0, 523.25, 587.33, 523.25],
      },
      {
        frameIndex: 3,
        lyricLines: ["TWO CITIES TONIGHT", "ONE SPECIAL FRAME"],
        poseHint: "Point & smile toward your partner",
        chordHz: [196.0, 246.94, 293.66, 392.0], // G6
        melodyHz: [587.33, 659.25, 783.99, 659.25],
      },
    ],
  },
  {
    id: "midnight-vinyl",
    title: "Midnight Vinyl",
    subtitle: "Soft Rhodes lo-fi · 84 BPM",
    bpm: 84,
    barDurationMs: 3900,
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["YOUR MORNING SUN", "MY MIDNIGHT ROOM"],
        poseHint: "Form half a heart at the seam",
        chordHz: [293.66, 349.23, 440.0, 523.25], // Dm7
        melodyHz: [587.33, 523.25, 440.0, 523.25],
      },
      {
        frameIndex: 1,
        lyricLines: ["HALF A WORLD AWAY", "STILL RIGHT NEXT TO ME"],
        poseHint: "Turn slightly toward their side",
        chordHz: [196.0, 246.94, 329.63, 392.0], // G13
        melodyHz: [493.88, 587.33, 523.25, 493.88],
      },
      {
        frameIndex: 2,
        lyricLines: ["COUNTING THE DAYS", "DOWN TO ZERO MILES"],
        poseHint: "Playful cheek-rest or peace sign",
        chordHz: [261.63, 329.63, 392.0, 493.88], // Cmaj7
        melodyHz: [523.25, 493.88, 392.0, 440.0],
      },
      {
        frameIndex: 3,
        lyricLines: ["KEEP MY HALF SAFE", "UNTIL MY NEXT FLIGHT"],
        poseHint: "Big smile pointing across the frame",
        chordHz: [220.0, 261.63, 329.63, 440.0], // Am
        melodyHz: [523.25, 659.25, 587.33, 523.25],
      },
    ],
  },
  {
    id: "sunday-piano",
    title: "Sunday Piano",
    subtitle: "Intimate acoustic keys · 90 BPM",
    bpm: 90,
    barDurationMs: 3700,
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["FOUR SECONDS TO", "MEET IN THE MIDDLE"],
        poseHint: "Hand-heart meeting the seam",
        chordHz: [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        melodyHz: [466.16, 523.25, 587.33, 523.25],
      },
      {
        frameIndex: 1,
        lyricLines: ["EVEN OVER SCREENS", "U FEEL LIKE HOME"],
        poseHint: "Soft gaze toward each other",
        chordHz: [196.0, 233.08, 293.66, 349.23], // Gm7
        melodyHz: [440.0, 466.16, 587.33, 523.25],
      },
      {
        frameIndex: 2,
        lyricLines: ["HOLD THIS MOMENT", "IN BLACK AND WHITE"],
        poseHint: "Hands on cheeks or chin",
        chordHz: [261.63, 311.13, 392.0, 466.16], // Cm7
        melodyHz: [523.25, 587.33, 622.25, 587.33],
      },
      {
        frameIndex: 3,
        lyricLines: ["YOUR HALF + MY HALF", "ALWAYS WHOLE"],
        poseHint: "Celebrate & point across the seam",
        chordHz: [174.61, 220.0, 261.63, 349.23], // Fmaj
        melodyHz: [523.25, 587.33, 698.46, 587.33],
      },
    ],
  },
  {
    id: "silent-editorial",
    title: "Quiet Booth",
    subtitle: "Shutter clicks only · No music",
    bpm: 92,
    barDurationMs: 3400,
    silent: true,
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["POSE ONE", "MEET AT THE SEAM"],
        poseHint: "Half-heart touching center edge",
        chordHz: [],
        melodyHz: [],
      },
      {
        frameIndex: 1,
        lyricLines: ["POSE TWO", "LOOK THEIR WAY"],
        poseHint: "Look gently across to their side",
        chordHz: [],
        melodyHz: [],
      },
      {
        frameIndex: 2,
        lyricLines: ["POSE THREE", "GET CLOSE"],
        poseHint: "Chin on hands or cozy pose",
        chordHz: [],
        melodyHz: [],
      },
      {
        frameIndex: 3,
        lyricLines: ["POSE FOUR", "ONE LAST SMILE"],
        poseHint: "Point or laugh toward each other",
        chordHz: [],
        melodyHz: [],
      },
    ],
  },
] as const;

export const DEFAULT_TRACK_ID = TRACKS[0].id;

export function getTrackById(id: string): TrackManifest {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
