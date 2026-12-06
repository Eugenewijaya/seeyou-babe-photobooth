export type LyricMotionStyle =
  | "starry-shimmer"
  | "letterpress-wave"
  | "polaroid-float"
  | "kinetic-pop";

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
  vibeTag: string;
  motionStyle: LyricMotionStyle;
  motionLabel: string;
  accentHex: string;
  bpm: number;
  barDurationMs: number;
  silent?: boolean;
  /** Optional local licensed audio drop-in path (e.g. "/audio/my-track.mp3") */
  customAudioUrl?: string;
  /** 4 poetic motion-graph lyric moments synced to the 10s animated IG Story / 4:3 video */
  storyMotionLines: readonly [string, string, string, string];
  cues: readonly [TrackCue, TrackCue, TrackCue, TrackCue];
}

export const TRACKS: readonly TrackManifest[] = [
  {
    id: "prettiest-glow",
    title: "Starry Glow",
    subtitle: "Dreamy synth-pop mood · 100 BPM",
    vibeTag: "Dreamy Synth-Pop",
    motionStyle: "starry-shimmer",
    motionLabel: "Starry Shimmer Motion",
    accentHex: "#C86D73",
    bpm: 100,
    barDurationMs: 3500,
    storyMotionLines: [
      "THE PRETTIEST VIEW ON MY SCREEN",
      "EVEN MILES CAN'T DIM YOUR GLOW",
      "EVERY FRAME FEELS LIKE HOME",
      "SEE YOU SOON, MY FAVORITE PERSON ★",
    ],
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["PRETTIEST SMILE", "ACROSS THE MILES"],
        poseHint: "Reach to the center seam for a half-heart",
        chordHz: [261.63, 329.63, 392.0, 493.88], // Cmaj7
        melodyHz: [523.25, 659.25, 783.99, 659.25],
      },
      {
        frameIndex: 1,
        lyricLines: ["STARRY EYES EVEN", "THROUGH ONE SCREEN"],
        poseHint: "Look softly across the center line",
        chordHz: [220.0, 261.63, 329.63, 392.0], // Am7
        melodyHz: [659.25, 587.33, 523.25, 659.25],
      },
      {
        frameIndex: 2,
        lyricLines: ["SAVING THIS GLOW", "UNTIL WE MEET"],
        poseHint: "Rest your chin gently on your hands",
        chordHz: [174.61, 220.0, 261.63, 329.63], // Fmaj7
        melodyHz: [523.25, 587.33, 659.25, 523.25],
      },
      {
        frameIndex: 3,
        lyricLines: ["TWO CITIES TONIGHT", "ONE PRETTY FRAME"],
        poseHint: "Point & smile toward your partner",
        chordHz: [196.0, 246.94, 293.66, 392.0], // G6
        melodyHz: [587.33, 659.25, 783.99, 880.0],
      },
    ],
  },
  {
    id: "across-the-miles",
    title: "Thousand Miles Serenade",
    subtitle: "Warm acoustic guitar mood · 104 BPM",
    vibeTag: "Acoustic LDR Ballad",
    motionStyle: "letterpress-wave",
    motionLabel: "Letterpress + Audio Wave",
    accentHex: "#B5655D",
    bpm: 104,
    barDurationMs: 3450,
    storyMotionLines: [
      "HEY THERE FROM ANOTHER CITY",
      "COUNTING EVERY KILOMETER BACK TO YOU",
      "DIFFERENT SKIES, SAME LATE NIGHT CALL",
      "A THOUSAND MILES STILL FEELS CLOSE ♥",
    ],
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["HEY THERE FROM", "ANOTHER CITY"],
        poseHint: "Form half a heart at the center seam",
        chordHz: [293.66, 369.99, 440.0, 554.37], // Dmaj7
        melodyHz: [587.33, 659.25, 739.99, 587.33],
      },
      {
        frameIndex: 1,
        lyricLines: ["THOUSAND MILES APART", "STILL RIGHT HERE"],
        poseHint: "Turn slightly toward their side",
        chordHz: [246.94, 293.66, 369.99, 440.0], // Bm7
        melodyHz: [554.37, 587.33, 659.25, 587.33],
      },
      {
        frameIndex: 2,
        lyricLines: ["LATE NIGHT SMILES", "ON THE SAME BEAT"],
        poseHint: "Playful cheek-rest or cozy pose",
        chordHz: [196.0, 246.94, 293.66, 369.99], // Gmaj7
        melodyHz: [493.88, 587.33, 659.25, 587.33],
      },
      {
        frameIndex: 3,
        lyricLines: ["DISTANCE MEANS NOTHING", "WHEN IT'S YOU"],
        poseHint: "Big smile pointing across the seam",
        chordHz: [220.0, 277.18, 329.63, 440.0], // A
        melodyHz: [554.37, 659.25, 739.99, 880.0],
      },
    ],
  },
  {
    id: "just-for-you",
    title: "Just A Little Melody",
    subtitle: "Tender indie piano mood · 86 BPM",
    vibeTag: "Soft Indie Ballad",
    motionStyle: "polaroid-float",
    motionLabel: "Floating Polaroid Whisper",
    accentHex: "#9E6B74",
    bpm: 86,
    barDurationMs: 3850,
    storyMotionLines: [
      "JUST A QUIET SONG FOR TWO",
      "LITTLE MOMENTS KEPT IN BLACK & WHITE",
      "NO MATTER HOW LONG THE ROAD TAKES",
      "MY FAVORITE PLACE IS NEXT TO YOU ♥",
    ],
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["JUST A LITTLE SONG", "WRITTEN FOR TWO"],
        poseHint: "Gentle hand-heart touching the seam",
        chordHz: [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        melodyHz: [466.16, 523.25, 587.33, 523.25],
      },
      {
        frameIndex: 1,
        lyricLines: ["SOFT MELODIES", "BETWEEN TWO ROOMS"],
        poseHint: "Soft warm gaze toward their half",
        chordHz: [196.0, 233.08, 293.66, 349.23], // Gm7
        melodyHz: [440.0, 466.16, 587.33, 523.25],
      },
      {
        frameIndex: 2,
        lyricLines: ["HOLD THIS SECOND", "CLOSE TO HEART"],
        poseHint: "Hands on cheeks or chin",
        chordHz: [261.63, 311.13, 392.0, 466.16], // Cm7
        melodyHz: [523.25, 587.33, 622.25, 587.33],
      },
      {
        frameIndex: 3,
        lyricLines: ["YOUR HALF + MY HALF", "ALWAYS WHOLE"],
        poseHint: "Sweet smile & point across the seam",
        chordHz: [174.61, 220.0, 261.63, 349.23], // Fmaj
        melodyHz: [523.25, 587.33, 698.46, 587.33],
      },
    ],
  },
  {
    id: "like-you-much",
    title: "Like You So Much",
    subtitle: "Lovestruck upbeat pop mood · 112 BPM",
    vibeTag: "Lovestruck Pop",
    motionStyle: "kinetic-pop",
    motionLabel: "Bouncy Kinetic Pop",
    accentHex: "#D1636D",
    bpm: 112,
    barDurationMs: 3350,
    storyMotionLines: [
      "I LIKE YOU LOTS & LOTS & LOTS ♥",
      "OTW CROSSING THE MAP JUST FOR U",
      "TOO CUTE TO KEEP ONLY IN MY GALLERY",
      "ALWAYS ON MY MIND · SEEYOU BABE ★",
    ],
    cues: [
      {
        frameIndex: 0,
        lyricLines: ["I LIKE YOU LOTS", "AND LOTS AND LOTS"],
        poseHint: "Cute energetic hand-heart at the seam",
        chordHz: [277.18, 349.23, 415.3, 523.25], // Db maj7
        melodyHz: [554.37, 622.25, 698.46, 830.61],
      },
      {
        frameIndex: 1,
        lyricLines: ["CAN'T STOP SMILING", "AT YOUR SIDE"],
        poseHint: "Cheeky glance across to their side",
        chordHz: [233.08, 277.18, 349.23, 415.3], // Bbm7
        melodyHz: [622.25, 698.46, 622.25, 554.37],
      },
      {
        frameIndex: 2,
        lyricLines: ["STUCK IN MY HEAD", "EVERY SINGLE DAY"],
        poseHint: "Cute cheek-rest / peace sign",
        chordHz: [185.0, 233.08, 277.18, 349.23], // Gb maj7
        melodyHz: [554.37, 622.25, 698.46, 622.25],
      },
      {
        frameIndex: 3,
        lyricLines: ["SEE YOU SOON BABE", "SAVE MY SPOT ♥"],
        poseHint: "Playful point & big laugh",
        chordHz: [207.65, 261.63, 311.13, 415.3], // Ab
        melodyHz: [622.25, 698.46, 830.61, 932.33],
      },
    ],
  },
  {
    id: "silent-editorial",
    title: "Quiet Booth",
    subtitle: "Shutter clicks only · No music",
    vibeTag: "Minimalist Silent",
    motionStyle: "letterpress-wave",
    motionLabel: "Minimal Editorial Type",
    accentHex: "#171616",
    bpm: 92,
    barDurationMs: 3400,
    silent: true,
    storyMotionLines: [
      "TWO CITIES · ONE PHOTOSTRIP",
      "EVERY KILOMETER BETWEEN US",
      "CAPTURED IN FOUR SECONDS",
      "SEEYOU BABE PHOTOBOOTH ★",
    ],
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
