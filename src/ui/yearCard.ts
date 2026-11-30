// Draws the "Year in the kitchen" recap as a 1080×1350 picture to share or save.
// Always the light stationery look, so it reads the same wherever it's posted.
import type { YearStats } from '../game/year';

const C = {
  bg: '#F6EADF', surface: '#FBF4EC', latte: '#F1E0D2', line: '#E3CCBB', dash: '#C79A7C', rule: '#EFDCCF', margin: '#E7A9B8',
  ink: '#4A2C22', ink2: '#6E4A3D', accent: '#B24C66', caramel: '#A86A43', kraft: '#E2C4A6', kraftLine: '#C49B76',
};
const DISPLAY = '"Fraunces", Georgia, serif';
const HAND = '"Caveat", "Segoe Print", cursive';
const BODY = '"Nunito", system-ui, sans-serif';
const MONTHS = 'JFMAMJJASOND';

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function paw(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  g.fillStyle = color;
  const dot = (x: number, y: number, rx: number, ry = rx) => {
    g.beginPath();
    g.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    g.fill();
  };
  dot(0, 7, 7, 6);
  dot(-9, -4, 3.5);
  dot(-2, -9, 3.5);
  dot(6, -8, 3.5);
  dot(11, 0, 3);
}

/** Fits text on one line by shrinking it, down to `min` px. */
function fit(g: CanvasRenderingContext2D, text: string, weight: string, size: number, family: string, maxW: number, min = 24): number {
  let px = size;
  g.font = `${weight} ${px}px ${family}`;
  while (px > min && g.measureText(text).width > maxW) {
    px -= 2;
    g.font = `${weight} ${px}px ${family}`;
  }
  return px;
}

/** Wraps words into lines no wider than maxW. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    } else cur = next;
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) lines[maxLines - 1] = `${lines[maxLines - 1]!.replace(/\s*\S*$/, '')}…`;
  return lines;
}

export async function drawYearCard(s: YearStats, names: { a: string; b: string }): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load(`700 80px ${DISPLAY}`),
      document.fonts.load(`600 40px ${HAND}`),
      document.fonts.load(`800 30px ${BODY}`),
    ]);
  } catch {
    /* fall back to system fonts */
  }
  const W = 1080;
  const H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) throw new Error("This phone can't draw the picture.");

  // Kraft board with a sheet of ruled writing paper on it.
  g.fillStyle = C.kraft;
  g.fillRect(0, 0, W, H);
  const px = 56;
  const py = 56;
  const pw = W - px * 2;
  const ph = H - py * 2;
  g.fillStyle = C.surface;
  roundRect(g, px, py, pw, ph, 18);
  g.fill();
  g.strokeStyle = C.kraftLine;
  g.lineWidth = 3;
  g.stroke();
  g.save();
  roundRect(g, px, py, pw, ph, 18);
  g.clip();
  g.strokeStyle = C.rule;
  g.lineWidth = 2;
  for (let y = py + 70; y < py + ph; y += 52) {
    g.beginPath();
    g.moveTo(px, y);
    g.lineTo(px + pw, y);
    g.stroke();
  }
  g.strokeStyle = C.margin;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(px + 70, py);
  g.lineTo(px + 70, py + ph);
  g.stroke();
  g.restore();

  const L = px + 104;
  const R = px + pw - 48;
  const innerW = R - L;
  g.textBaseline = 'alphabetic';

  // Heading
  g.fillStyle = C.accent;
  g.font = `800 26px ${BODY}`;
  g.letterSpacing = '6px';
  g.fillText('YEAR IN THE KITCHEN', L, py + 100);
  g.letterSpacing = '0px';
  g.fillStyle = C.ink;
  const title = `${names.a} & ${names.b}'s ${s.year}`;
  const tp = fit(g, title, '700', 84, DISPLAY, innerW - 150, 44); // room for the wax seal
  g.fillText(title, L, py + 100 + tp + 14);
  const titleBottom = py + 100 + tp + 14;
  g.fillStyle = C.ink2;
  fit(g, `${s.dinners} weekend ${s.dinners === 1 ? 'dinner' : 'dinners'}, cooked for each other`, '600', 46, HAND, innerW, 30);
  g.fillText(`${s.dinners} weekend ${s.dinners === 1 ? 'dinner' : 'dinners'}, cooked for each other`, L, titleBottom + 62);

  // Four big numbers
  const tiles: Array<[string, string]> = [
    [String(s.dinners), s.dinners === 1 ? 'dinner' : 'dinners'],
    [String(s.cuisines), s.cuisines === 1 ? 'cuisine' : 'cuisines'],
    [String(s.streak), s.streak === 1 ? 'weekend in a row' : 'weekends in a row'],
    [s.avgRating != null ? String(s.avgRating) : '-', s.avgRating != null ? 'paws on average' : 'no reviews yet'],
  ];
  const gap = 22;
  const tw = (innerW - gap) / 2;
  const th = 150;
  let ty = titleBottom + 104;
  tiles.forEach(([big, small], i) => {
    const x = L + (i % 2) * (tw + gap);
    const y = ty + Math.floor(i / 2) * (th + gap);
    g.fillStyle = C.latte;
    roundRect(g, x, y, tw, th, 16);
    g.fill();
    g.setLineDash([10, 8]);
    g.strokeStyle = C.dash;
    g.lineWidth = 2.5;
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = i === 0 ? C.accent : C.ink;
    g.font = `700 82px ${DISPLAY}`;
    g.fillText(big, x + 26, y + 88);
    g.fillStyle = C.ink2;
    fit(g, small, '800', 28, BODY, tw - 52, 18);
    g.fillText(small, x + 26, y + 128);
  });
  ty += th * 2 + gap + 48;

  // Notes in the margin, as many as fit above the month bars.
  const barTop = py + ph - 160;
  const lines: Array<[string, string]> = [];
  if (s.best) lines.push(['Best dinner', `${s.best.recipe} by ${names[s.best.chef]}, ${s.best.rating} paws`]);
  if (s.favourite) lines.push(['Favourite', `${s.favourite.cuisine}, ${s.favourite.times} times`]);
  if (s.firsts.length) lines.push(['First tries', s.firsts.join(', ')]);
  lines.push(['Who cooked', `${names.a} ${s.byChef.a} · ${names.b} ${s.byChef.b}`]);
  if (s.lifelines) lines.push(['Lifelines', `${s.lifelines} called${s.topTask ? `, mostly ${s.topTask.toLowerCase()}` : ''}`]);
  if (s.wild) lines.push(['Wild cards', `${s.wild} rolled by the dice`]);
  for (const [k, v] of lines) {
    g.font = `600 34px ${DISPLAY}`;
    const ws = wrap(g, v, innerW, 2);
    if (ty + 40 + (ws.length - 1) * 40 > barTop - 24) break;
    g.fillStyle = C.accent;
    g.font = `800 24px ${BODY}`;
    g.letterSpacing = '3px';
    g.fillText(k.toUpperCase(), L, ty);
    g.letterSpacing = '0px';
    g.fillStyle = C.ink;
    g.font = `600 34px ${DISPLAY}`;
    ws.forEach((w, i) => g.fillText(w, L, ty + 40 + i * 40));
    ty += 40 + ws.length * 40 + 16;
  }

  // Dinners by month
  const barH = 90;
  const max = Math.max(1, ...s.months);
  const bw = innerW / 12;
  s.months.forEach((m, i) => {
    const h = Math.max(6, (m / max) * barH);
    const x = L + i * bw + bw * 0.18;
    g.fillStyle = m ? C.accent : C.line;
    roundRect(g, x, barTop + barH - h, bw * 0.64, h, 6);
    g.fill();
    g.fillStyle = C.ink2;
    g.font = `800 22px ${BODY}`;
    g.textAlign = 'center';
    g.fillText(MONTHS[i]!, x + bw * 0.32, barTop + barH + 34);
    g.textAlign = 'left';
  });

  // Wax seal in the corner
  const sx = R - 66;
  const sy = py + 104;
  g.fillStyle = C.accent;
  g.globalAlpha = 0.22;
  g.beginPath();
  g.arc(sx, sy, 70, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.beginPath();
  g.arc(sx, sy, 58, 0, Math.PI * 2);
  g.fill();
  paw(g, sx, sy + 2, 2.3, '#F7D9E0');

  return new Promise((resolve, reject) => cv.toBlob((b) => (b ? resolve(b) : reject(new Error("The picture didn't save. Try again."))), 'image/png'));
}
