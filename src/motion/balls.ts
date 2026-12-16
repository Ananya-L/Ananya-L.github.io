import { skillGroups } from '../data/index.ts';

interface Ball {
  label: string;
  group: number;
  r: number;
  x: number;
  y: number;
  px: number; // previous position: velocity is x - px (Verlet)
  py: number;
}

const DT = 1 / 60;
const GRAVITY = 1800 * DT * DT;
const BOUNCE = 0.35;
// same three colours as --cat-1..3 in tokens.css: Languages, Systems & DB, AI & Infra
const STYLES = [
  { fill: '#f2b544', text: '#07080c' },
  { fill: '#2f66b8', text: '#ffffff' },
  { fill: '#e8735a', text: '#07080c' },
];

/** Skill balls that drop, collide and can be thrown. Simulates only while on screen. */
export function initBalls(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#skill-balls');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sans = getComputedStyle(document.documentElement).getPropertyValue('--sans') || 'sans-serif';

  let balls: Ball[] = [];
  let width = 0;
  let height = 0;
  let fontSize = 14;
  let held: Ball | null = null;
  let pointer: { x: number; y: number } | null = null;

  function layout(): void {
    const w = canvas!.clientWidth;
    const h = canvas!.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas!.width = w * dpr;
    canvas!.height = h * dpr;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (w === width && h === height) return draw();
    width = w;
    height = h;
    held = null;

    ctx!.font = `500 14px ${sans}`;
    const items = skillGroups.flatMap((g, group) =>
      g.skills.map((label) => ({ label, group, base: 16 + ctx!.measureText(label).width / 2 })),
    );
    const area = items.reduce((sum, i) => sum + Math.PI * i.base * i.base, 0);
    const scale = Math.min(1.5, Math.max(0.65, Math.sqrt((w * h * 0.5) / area)));
    fontSize = 14 * scale;
    balls = items.map((item, i) => {
      const r = Math.min(item.base * scale, w / 2);
      const x = r + ((i * 0.618034) % 1) * (w - 2 * r);
      const y = -r - i * r * 0.9;
      return { label: item.label, group: item.group, r, x, y, px: x, py: y };
    });
    if (still) {
      for (let i = 0; i < 900; i++) step();
      if (import.meta.env.DEV) {
        console.assert(balls.every((b) => b.x >= 0 && b.x <= width && b.y <= height), 'ball left the canvas');
      }
    }
    draw();
  }

  function walls(b: Ball): void {
    const vx = b.x - b.px;
    const vy = b.y - b.py;
    if (b.x < b.r) {
      b.x = b.r;
      b.px = b.x + vx * BOUNCE;
    } else if (b.x > width - b.r) {
      b.x = width - b.r;
      b.px = b.x + vx * BOUNCE;
    }
    if (b.y > height - b.r) {
      b.y = height - b.r;
      b.py = b.y + vy * BOUNCE;
      b.px = b.x - (b.x - b.px) * 0.96; // floor friction
    }
  }

  function step(): void {
    for (const b of balls) {
      if (b === held && pointer) {
        b.px = b.x;
        b.py = b.y;
        b.x = pointer.x;
        b.y = pointer.y;
        continue;
      }
      const vx = Math.max(-30, Math.min(30, (b.x - b.px) * 0.995));
      const vy = Math.max(-30, Math.min(30, (b.y - b.py) * 0.995));
      b.px = b.x;
      b.py = b.y;
      b.x += vx;
      b.y += vy + GRAVITY;
    }
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < balls.length; i++) {
        const a = balls[i]!;
        if (pointer && !held) push(a, pointer.x, pointer.y, 24);
        for (let j = i + 1; j < balls.length; j++) {
          const b = balls[j]!;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2) || 0.01;
          const overlap = (min - d) / d / 2;
          if (a !== held) {
            a.x -= dx * overlap;
            a.y -= dy * overlap;
          }
          if (b !== held) {
            b.x += dx * overlap;
            b.y += dy * overlap;
          }
        }
        walls(a);
      }
    }
  }

  function push(b: Ball, x: number, y: number, radius: number): void {
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy) || 0.01;
    const overlap = b.r + radius - d;
    if (overlap > 0) {
      b.x += (dx / d) * overlap * 0.2;
      b.y += (dy / d) * overlap * 0.2;
    }
  }

  function draw(): void {
    ctx!.clearRect(0, 0, width, height);
    ctx!.textAlign = 'center';
    ctx!.textBaseline = 'middle';
    ctx!.font = `500 ${fontSize}px ${sans}`;
    for (const b of balls) {
      const style = STYLES[b.group % STYLES.length]!;
      ctx!.beginPath();
      ctx!.arc(b.x, b.y, b.r - 0.5, 0, Math.PI * 2);
      ctx!.fillStyle = style.fill;
      ctx!.fill();
      ctx!.fillStyle = style.text;
      ctx!.fillText(b.label, b.x, b.y, b.r * 1.85);
    }
  }

  void document.fonts.ready.then(() => {
    new ResizeObserver(layout).observe(canvas);
    if (still) return;

    canvas.style.touchAction = 'pan-y'; // vertical swipes still scroll the page
    const at = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const release = () => {
      held = null;
      pointer = null;
    };
    canvas.addEventListener('pointerdown', (e) => {
      pointer = at(e);
      const p = pointer;
      held = [...balls].reverse().find((b) =>Math.hypot(b.x - p.x, b.y - p.y) <= b.r) ?? null;
      if (held) canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      pointer = at(e);
    });
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => {
      if (!held) pointer = null;
    });

    let visible = false;
    let frame = 0;
    let last = 0;
    let pending = 0;
    const tick = (now: number) => {
      pending = Math.min(pending + (now - last) / 1000, DT * 5);
      last = now;
      for (; pending >= DT; pending -= DT) step();
      draw();
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      const run = visible && !document.hidden;
      if (run && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!run && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
        sync();
      },
      { threshold: 0.2 },
    ).observe(canvas);
    document.addEventListener('visibilitychange', sync);
  });
}
