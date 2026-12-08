import {
  DEFAULT_AVATAR_CONFIG,
  type AvatarConfigInput,
  type Direction,
} from "@virtual-office/shared";

type Waypoint = readonly [x: number, y: number, pause?: number];
type Route = {
  stops: readonly Waypoint[];
  phase: number;
  speed: number;
};

export const officePreviewRoutes: readonly Route[] = [
  { phase: 1.9, speed: 3.9, stops: [[3, 9], [40, 9], [40, 20], [3, 20]] },
  { phase: 6.6, speed: 3.6, stops: [[8, 21], [29, 21], [29, 19], [22, 19], [22, 21]] },
  { phase: 2.4, speed: 3.2, stops: [[10, 5, 2.1], [10, 9], [20, 9], [20, 12, 2.5], [20, 9], [10, 9]] },
  { phase: 5.5, speed: 3.4, stops: [[23, 15], [28, 15], [28, 16], [34, 16], [34, 15, 3.1], [34, 16], [28, 16], [28, 15]] },
  { phase: 4.2, speed: 3.5, stops: [[22, 12], [22, 19], [14, 19], [14, 16], [8, 16], [8, 19], [22, 19]] },
  { phase: 4.9, speed: 3.3, stops: [[16, 25, 2.8], [15, 25], [15, 23], [16, 23], [16, 20], [22, 20], [22, 17, 1.8], [22, 20], [16, 20], [16, 23], [15, 23], [15, 25]] },
  { phase: 0.8, speed: 4.1, stops: [[40, 10], [40, 20], [37, 20], [37, 21], [42, 21], [42, 10]] },
  { phase: 3.1, speed: 3.2, stops: [[18, 10], [18, 12], [19, 12, 3], [19, 11], [18, 11]] },
];

const seatedAvatars = [[4, 5], [28, 5], [34, 25], [32, 15]] as const;
const shirts = ["top-2", "top-4", "top-6", "top-3", "top-1", "top-5"] as const;
const bodies = ["body-1", "body-3", "body-2", "body-4"] as const;
const hair = ["hair-1", "hair-4", "hair-2", "hair-3"] as const;

type Pose = {
  avatar: AvatarConfigInput;
  x: number;
  y: number;
  direction: Direction;
  frame: number;
  seated?: boolean;
};

function avatarFor(index: number): AvatarConfigInput {
  return {
    ...DEFAULT_AVATAR_CONFIG,
    top: shirts[index % shirts.length]!,
    body: bodies[index % bodies.length]!,
    hair: hair[index % hair.length]!,
  };
}

const walkers = officePreviewRoutes.map(({ stops, phase, speed }, index) => {
  const legs = stops.map(([x, y, pause = 0], i) => {
    const [nextX, nextY] = stops[(i + 1) % stops.length]!;
    const dx = nextX - x;
    const dy = nextY - y;
    const direction: Direction = dx ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
    return { x, y, pause, dx, dy, direction, travel: (Math.abs(dx) + Math.abs(dy)) / speed };
  });
  const duration = legs.reduce((total, leg) => total + leg.pause + leg.travel, 0);
  return { avatar: avatarFor(index), duration, legs, phase };
});

const seated: Pose[] = seatedAvatars.map(([x, y], index) => ({
  avatar: avatarFor(index + walkers.length),
  x,
  y,
  direction: "up",
  frame: 0,
  seated: true,
}));

export function officePreviewPoses(seconds: number): Pose[] {
  const poses = [...seated];
  for (const walker of walkers) {
    let time = (seconds + walker.phase) % walker.duration;
    for (const leg of walker.legs) {
      const duration = leg.pause + leg.travel;
      if (time < duration) {
        const walking = time >= leg.pause;
        const progress = walking ? (time - leg.pause) / leg.travel : 0;
        poses.push({
          avatar: walker.avatar,
          x: leg.x + leg.dx * progress,
          y: leg.y + leg.dy * progress,
          direction: leg.direction,
          frame: walking ? Math.floor((seconds + walker.phase) * 9) % 3 : 0,
        });
        break;
      }
      time -= duration;
    }
  }
  return poses.sort((a, b) => a.y - b.y);
}

const cameraStops = [
  { seconds: 0, x: 0.50, y: 0.50, zoom: 1 },
  { seconds: 2, x: 0.49, y: 0.50, zoom: 1.06 },
  { seconds: 6, x: 0.30, y: 0.52, zoom: 1.68 },
  { seconds: 10, x: 0.41, y: 0.30, zoom: 1.48 },
  { seconds: 15, x: 0.72, y: 0.53, zoom: 1.66 },
  { seconds: 20, x: 0.50, y: 0.50, zoom: 1 },
] as const;

export const OFFICE_PREVIEW_DURATION = cameraStops[cameraStops.length - 1]!.seconds;
const captions = [
  { start: 0, end: 3.6, text: "Yuk, keliling kantor bareng tim." },
  { start: 4.1, end: 8.12, text: "Mampir ke teras kopi, atau santai di taman koi." },
  { start: 8.3, end: 11.8, text: "Butuh fokus? Ada bilik kerja." },
  { start: 12.4, end: 17.5, text: "Kalau mau diskusi, ada ruang rapat kaca." },
] as const;

export function officePreviewSubtitle(seconds: number): string | undefined {
  const time = seconds % OFFICE_PREVIEW_DURATION;
  return captions.find(({ start, end }) => time >= start && time < end)?.text;
}

export function officePreviewCamera(seconds: number) {
  const time = seconds % OFFICE_PREVIEW_DURATION;
  const endIndex = cameraStops.findIndex((stop) => stop.seconds > time);
  const from = cameraStops[endIndex - 1]!;
  const to = cameraStops[endIndex]!;
  const fraction = (time - from.seconds) / (to.seconds - from.seconds);
  const eased = fraction * fraction * (3 - 2 * fraction);
  const zoom = from.zoom + (to.zoom - from.zoom) * eased;
  const x = from.x + (to.x - from.x) * eased;
  const y = from.y + (to.y - from.y) * eased;
  const offset = (center: number) => Math.max(1 - zoom, Math.min(0, 0.5 - center * zoom));

  return { zoom, x: offset(x), y: offset(y) };
}
