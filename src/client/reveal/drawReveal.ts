import { getScenes } from "@/client/reveal/timeline";

export const WIDTH = 1280;
export const HEIGHT = 720;
/** How long one scene takes to fade into the next */
const FADE = 450;
const LEAGUE_COLOR = "#0d4d96";
/** When the intro's lines appear */
const INTRO_TITLES = [500, 1500, 3000] as const;
/** When a player's number appears */
const NUMBER_DELAY = 80;
/** When the player takes the place of the number, after a pause in the voice */
const getPlayerDelay = (index: number) => (index === 0 ? 1900 : 1550);
/** When a row of the board appears */
const getRowDelay = (index: number) => 250 + index * 110;

export type RevealPlayer = {
  name: string;
  detail: string;
  color: string;
  salary: string;
  rights: string;
  pickedBy: string;
  photo: HTMLImageElement | null;
  logo: HTMLImageElement | null;
};

export type RevealData = { year: number; players: RevealPlayer[] };

type Context = CanvasRenderingContext2D;
/** Fades what is drawn so far into the background, from 0 to 1 */
type Cover = (alpha: number) => void;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
/** How far along a step is, from 0 to 1 */
const progress = (time: number, start: number, length: number) =>
  clamp((time - start) / length);
const easeOut = (value: number) => 1 - (1 - value) ** 4;

/** A number that looks random but is the same on every frame. */
const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1) * 43758.5453;

  return value - Math.floor(value);
};

function setFont(context: Context, size: number, family = "Oswald") {
  context.font = `700 ${size}px ${family}, sans-serif`;
}

/** Draw text no wider than `maxWidth`, by making it smaller. */
function drawText(
  context: Context,
  text: string,
  x: number,
  y: number,
  size: number,
  maxWidth = WIDTH,
) {
  setFont(context, size);
  const { width } = context.measureText(text);
  if (width > maxWidth) setFont(context, (size * maxWidth) / width);
  context.fillText(text, x, y);
}

function drawBackground(context: Context, time: number, color: string) {
  context.fillStyle = "#060c14";
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = context.createRadialGradient(
    WIDTH * 0.7,
    HEIGHT * 0.55,
    40,
    WIDTH * 0.7,
    HEIGHT * 0.55,
    WIDTH * 0.75,
  );
  glow.addColorStop(0, `${color}cc`);
  glow.addColorStop(0.5, `${color}44`);
  glow.addColorStop(1, `${color}00`);
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // Stadium lights sweeping across
  context.save();
  context.globalCompositeOperation = "lighter";
  for (let index = 0; index < 7; index += 1) {
    const x =
      ((noise(index) * WIDTH * 1.6 + time * (0.06 + noise(index + 9) * 0.12)) %
        (WIDTH * 1.6)) -
      WIDTH * 0.3;
    const width = 30 + noise(index + 20) * 110;
    context.fillStyle = `rgba(255,255,255,${0.02 + noise(index + 3) * 0.035})`;
    context.beginPath();
    context.moveTo(x + 260, 0);
    context.lineTo(x + 260 + width, 0);
    context.lineTo(x + width, HEIGHT);
    context.lineTo(x, HEIGHT);
    context.fill();
  }
  context.restore();

  // Embers rising
  for (let index = 0; index < 46; index += 1) {
    const speed = 0.03 + noise(index + 50) * 0.09;
    const y = HEIGHT - ((noise(index + 70) * HEIGHT + time * speed) % HEIGHT);
    const x = noise(index + 90) * WIDTH + Math.sin(time / 900 + index) * 18;
    context.fillStyle = `rgba(255,${150 + noise(index) * 90},80,${0.15 + noise(index + 5) * 0.45})`;
    context.beginPath();
    context.arc(x, y, 1 + noise(index + 7) * 2.4, 0, Math.PI * 2);
    context.fill();
  }
}

/** Text that eases onto the screen, then holds still */
function drawTitle(
  context: Context,
  text: string,
  time: number,
  {
    at,
    y,
    size,
    color = "#ffffff",
  }: {
    at: number;
    y: number;
    size: number;
    color?: string;
  },
) {
  const step = easeOut(progress(time, at, 600));
  if (step <= 0) return;
  const scale = 1.35 - 0.35 * step;
  context.save();
  context.globalAlpha = step;
  context.translate(WIDTH / 2, y);
  context.scale(scale, scale);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = color;
  drawText(context, text, 0, 0, size, WIDTH * 0.9);
  context.restore();
}

function drawIntro(context: Context, time: number, data: RevealData) {
  const [league, year, order] = INTRO_TITLES;
  drawTitle(context, "MIDWEST FANTASY LEAGUE", time, {
    at: league,
    y: 190,
    size: 54,
    color: "#a8c7fa",
  });
  drawTitle(context, `${data.year} FREE AGENCY`, time, {
    at: year,
    y: 330,
    size: 150,
  });
  drawTitle(context, "THE ORDER", time, {
    at: order,
    y: 510,
    size: 120,
    color: "#ff9933",
  });
}

function drawPlayer(
  context: Context,
  time: number,
  player: RevealPlayer,
  index: number,
  cover: Cover,
) {
  const isFirst = index === 0;
  // The number alone, then the player
  const reveal = getPlayerDelay(index);

  if (time < reveal) {
    drawTitle(context, isFirst ? "FIRST UP" : `#${index + 1}`, time, {
      at: NUMBER_DELAY,
      y: HEIGHT / 2,
      size: isFirst ? 230 : 340,
      color: isFirst ? "#ff9933" : "#ffffff",
    });
    cover(progress(time, reveal - 250, 250));

    return;
  }

  const since = time - reveal;
  const enter = easeOut(progress(since, 0, 520));

  if (player.logo) {
    context.save();
    context.globalAlpha = 0.22 * enter;
    const size = 640 + since * 0.012;
    context.drawImage(
      player.logo,
      900 - size / 2,
      HEIGHT / 2 - size / 2,
      size,
      size,
    );
    context.restore();
  }

  if (player.photo) {
    const step = easeOut(progress(since, 40, 700));
    const height = 560 + since * 0.008;
    const width =
      (height * player.photo.naturalWidth) / player.photo.naturalHeight;
    context.save();
    context.globalAlpha = step;
    context.shadowColor = player.color;
    context.shadowBlur = 60;
    context.drawImage(
      player.photo,
      900 - width / 2 + (1 - step) * 180,
      HEIGHT - height,
      width,
      height,
    );
    context.restore();
  }

  // Darken the left side, so the text reads over any color
  const shade = context.createLinearGradient(0, 0, WIDTH * 0.62, 0);
  shade.addColorStop(0, "rgba(6,12,20,0.94)");
  shade.addColorStop(1, "rgba(6,12,20,0)");
  context.save();
  context.globalAlpha = enter;
  context.fillStyle = shade;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  /** Fade a line in, and get where it is on its way there */
  const slide = (delay: number) => {
    const step = easeOut(progress(since, delay, 600));
    context.globalAlpha = step;

    return 70 - (1 - step) * 120;
  };

  context.fillStyle = "#ff9933";
  drawText(context, isFirst ? "FIRST UP" : `#${index + 1}`, slide(60), 170, 96);
  const [first = "", ...rest] = player.name.toUpperCase().split(" ");
  context.fillStyle = "#ffffff";
  drawText(context, first, slide(130), 270, 72, 560);
  drawText(context, rest.join(" "), slide(190), 385, 120, 620);
  context.fillStyle = "#d6e1ec";
  drawText(context, player.detail, slide(260), 446, 36, 600);

  context.globalAlpha = progress(since, 700, 350);
  (
    [
      ["OPENS AT", player.salary],
      ["RIGHTS", player.rights],
      ["PICKED BY", player.pickedBy],
    ] as const
  ).forEach(([label, value], row) => {
    const y = 524 + row * 50;
    context.fillStyle = "#8fa8be";
    drawText(context, label, 70, y, 24);
    context.fillStyle = "#ffffff";
    drawText(context, value, 200, y, 32, 430);
  });
  context.restore();
}

function drawBoard(context: Context, time: number, data: RevealData) {
  context.save();
  context.globalAlpha = progress(time, 0, FADE);
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#ffffff";
  drawText(context, `${data.year} FREE AGENCY ORDER`, 60, 92, 60);
  context.restore();

  const rows = Math.max(Math.ceil(data.players.length / 2), 5);
  const height = Math.min(570 / rows, 78);
  data.players.forEach((player, index) => {
    const step = easeOut(progress(time, getRowDelay(index), 420));
    if (step <= 0) return;
    const x = (index < rows ? 60 : 660) - (1 - step) * 90;
    const y = 124 + (index % rows) * height;
    context.save();
    context.textBaseline = "alphabetic";
    context.globalAlpha = step;
    context.fillStyle = "rgba(17,26,38,0.88)";
    context.fillRect(x, y, 560, height - 8);
    context.fillStyle = player.color;
    context.fillRect(x, y, 7, height - 8);
    const baseline = y + height * 0.62;
    const size = Math.min(height * 0.5, 34);
    context.fillStyle = "#ff9933";
    drawText(context, String(index + 1), x + 24, baseline, size);
    context.fillStyle = "#ffffff";
    drawText(context, player.name, x + 74, baseline, size, 330);
    context.textAlign = "right";
    context.fillStyle = "#afc2d4";
    drawText(context, player.salary, x + 542, baseline, size * 0.8, 110);
    context.restore();
  });
}

/**
 * Draw one frame of the reveal. The same time always gives the same picture, so
 * everyone sees the same thing, and it can be recorded.
 *
 * @param context - A canvas of `WIDTH` by `HEIGHT`.
 * @param time - Milliseconds since the start.
 * @param data - The players, in order.
 */
export function drawReveal(context: Context, time: number, data: RevealData) {
  const scenes = getScenes(data.players.length);
  const found = scenes.findIndex(({ start, length }) => time < start + length);
  const position = found < 0 ? scenes.length - 1 : found;
  const scene = scenes[position]!;
  const since = Math.max(time - scene.start, 0);

  const getColor = (item = scene) =>
    item.type === "player" ? data.players[item.index]!.color : LEAGUE_COLOR;
  // One background that never cuts: only its color changes between scenes
  const cover: Cover = (alpha) => {
    if (alpha <= 0) return;
    context.save();
    context.globalAlpha = alpha;
    drawBackground(context, time, getColor(scenes[position - 1]));
    context.globalAlpha = alpha * progress(since, 0, FADE * 2);
    if (context.globalAlpha > 0) drawBackground(context, time, getColor());
    context.restore();
  };

  context.globalAlpha = 1;
  cover(1);
  if (scene.type === "intro") drawIntro(context, since, data);
  else if (scene.type === "board") drawBoard(context, since, data);
  else {
    const player = data.players[scene.index]!;
    drawPlayer(context, since, player, scene.index, cover);
  }
  if (scene.type !== "board") {
    cover(progress(since, scene.length - FADE, FADE));
  }
}

type CueScene =
  { scene: "intro" | "board" } | { scene: "player"; index: number };

/** Something on the screen that has a sound, and when it happens */
export type RevealCue = CueScene & { at: number } & (
    | { type: "scene"; length: number }
    | { type: "number" | "player" }
    | { type: "title" | "row"; step: number }
  );

/** What the sound follows. */
export function getCues(playerCount: number): RevealCue[] {
  const scenes = getScenes(playerCount);

  return scenes.flatMap((item, position): RevealCue[] => {
    const { start } = item;
    const scene: CueScene =
      item.type === "player"
        ? { scene: "player", index: item.index }
        : { scene: item.type };
    const isLast = position === scenes.length - 1;
    const whole: RevealCue = {
      ...scene,
      type: "scene",
      at: start,
      length: item.length + (isLast ? 0 : FADE),
    };
    if (item.type === "intro") {
      return [
        whole,
        ...INTRO_TITLES.map((at, step): RevealCue => ({
          ...scene,
          type: "title",
          at,
          step,
        })),
      ];
    }
    if (item.type === "board") {
      return [
        whole,
        ...Array.from({ length: playerCount }, (_, step): RevealCue => ({
          ...scene,
          type: "row",
          at: start + getRowDelay(step),
          step,
        })),
      ];
    }

    return [
      whole,
      { ...scene, type: "number", at: start + NUMBER_DELAY },
      { ...scene, type: "player", at: start + getPlayerDelay(item.index) },
    ];
  });
}
