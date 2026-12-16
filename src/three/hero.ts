import {
  AdditiveBlending, BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D,
  PerspectiveCamera, Quaternion, Scene, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';

const TAU = Math.PI * 2;
const R = 4;
const GATE = Math.PI * 0.62; // angle on the ring, front side of the camera
const FADE_ARC = 0.9; // radians a caught duplicate survives past the gate

/** Request packets circling through a gate ring; every 9th is a duplicate that the gate stops. */
export function initHero(canvas: HTMLCanvasElement): void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    canvas.hidden = true; // no WebGL: the hero text stands on the plain background
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 3.2, 11);
  camera.lookAt(0, 0, 0);

  const rig = new Group();
  rig.rotation.z = -0.12;
  scene.add(rig);

  const track = new Mesh(
    new TorusGeometry(R, 0.008, 6, 160),
    new MeshBasicMaterial({ color: 0x2f66b8, transparent: true, opacity: 0.45 }),
  );
  track.rotation.x = Math.PI / 2;
  rig.add(track);

  const gateMaterial = new MeshBasicMaterial({ color: 0x84afe5, transparent: true, opacity: 0.6 });
  const gate = new Mesh(new TorusGeometry(0.75, 0.03, 8, 64), gateMaterial);
  gate.position.set(R * Math.cos(GATE), 0, R * Math.sin(GATE));
  gate.rotation.y = -GATE; // face along the direction of travel
  rig.add(gate);
  const haloMaterial = new MeshBasicMaterial({ color: 0x4f88d8, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
  gate.add(new Mesh(new TorusGeometry(0.75, 0.16, 8, 64), haloMaterial));

  const count = innerWidth < 768 ? 90 : 160;
  const packets = new InstancedMesh(new BoxGeometry(0.07, 0.07, 0.24), new MeshBasicMaterial(), count);
  packets.frustumCulled = false;
  rig.add(packets);
  const specs = Array.from({ length: count }, (_, i) => ({
    angle: (i / count) * TAU,
    radius: R + Math.sin(i * 12.9898) * 0.35,
    lift: Math.sin(i * 78.233) * 0.3,
    dup: i % 9 === 4,
    push: new Vector3(), // damped repulsion offset, world space
    glow: 0,
  }));

  const dummy = new Object3D();
  const color = new Color();
  const blue = new Color(0x84afe5);
  const deep = new Color(0x2f66b8);
  const white = new Color(0xffffff);
  const background = new Color(0x07080c);

  let travelled = 0;
  let near = 0; // 0..1, how close the pointer is to the gate

  // pointer in -1..1 canvas coordinates, smoothed so the wave glides instead of snapping
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false };
  const world = new Vector3();
  const target = new Vector3();
  const right = new Vector3();
  const up = new Vector3();
  const inverse = new Quaternion();

  /** Pushes a packet away from the pointer on screen; state lives on the spec. */
  function repel(p: (typeof specs)[number], dt: number, time: number): void {
    target.set(0, 0, 0);
    let glow = 0;
    if (pointer.inside) {
      world.copy(dummy.position).applyMatrix4(rig.matrixWorld).project(camera);
      const dx = (world.x - pointer.sx) * camera.aspect;
      const dy = world.y - pointer.sy;
      const d = Math.hypot(dx, dy) || 1e-3;
      const f = Math.max(0, 1 - d / 0.4) ** 2;
      if (f > 0) {
        target.addScaledVector(right, (dx / d) * f * 0.7).addScaledVector(up, (dy / d) * f * 0.7);
        glow = f * (1 + 0.45 * Math.sin(d * 26 - time * 7)); // ripple outwards from the cursor
      }
    }
    const ease = 1 - Math.exp(-dt * 9);
    p.push.lerp(target, ease);
    p.glow += (glow - p.glow) * ease;
    // world offset back into the rig's local space
    dummy.position.add(world.copy(p.push).applyQuaternion(inverse).divideScalar(rig.scale.x));
  }
  function draw(dt = 0, time = 0): void {
    let flash = 0;
    rig.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    inverse.copy(rig.quaternion).invert();
    specs.forEach((p, i) => {
      const angle = (p.angle + travelled) % TAU;
      const past = (angle - GATE + TAU) % TAU;
      const caught = p.dup && past < Math.PI;
      const life = caught ? Math.max(0, 1 - past / FADE_ARC) : 1;
      if (caught && past < 0.25) flash = Math.max(flash, 1 - past / 0.25);
      dummy.position.set(p.radius * Math.cos(angle), p.lift - (1 - life) * 0.6, p.radius * Math.sin(angle));
      dummy.rotation.y = -angle;
      if (dt) repel(p, dt, time);
      dummy.scale.setScalar(life * (p.dup ? 1.5 : 1) * (1 + p.glow * 0.9));
      dummy.updateMatrix();
      packets.setMatrixAt(i, dummy.matrix);
      if (caught) color.copy(background).lerp(white, life * 0.6);
      else color.copy(p.dup ? white : i % 3 ? blue : deep);
      if (!caught) color.lerp(white, Math.min(1, p.glow * 1.2));
      packets.setColorAt(i, color);
    });
    packets.instanceMatrix.needsUpdate = true;
    if (packets.instanceColor) packets.instanceColor.needsUpdate = true;
    gateMaterial.opacity = Math.min(1, 0.55 + flash * 0.45 + near * 0.45);
    haloMaterial.opacity = near * 0.3 + flash * near * 0.3;
    gate.scale.setScalar(1 + flash * 0.08 + near * 0.12);
    renderer.render(scene, camera);
  }

  let baseY = 0; // resting height, before pointer parallax
  const header = document.querySelector<HTMLElement>('.top');
  const copy = canvas.parentElement?.querySelector<HTMLElement>('.hero-copy');
  /** The world point under a screen position (-1..1), on the plane the ring is centred in. */
  function onRingPlane(x: number, y: number): Vector3 {
    const ray = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position);
    return ray.multiplyScalar(-camera.position.z / ray.z).add(camera.position);
  }
  function resize(): void {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // the ring stays above the copy so no packet crosses the headline
    const wide = w / h > 1.1;
    baseY = wide ? 2.1 : 2.4; // ring sits above the headline
    let scale = 0.72;
    if (!wide && header && copy) {
      // narrow screens: measure the gap between the top bar and the name, and fit the ring inside it
      camera.updateMatrixWorld();
      const gap = copy.offsetTop - header.offsetHeight;
      const middle = header.offsetHeight + gap / 2;
      baseY = onRingPlane(0, 1 - (2 * middle) / h).y;
      const halfWidth = onRingPlane(1, 1 - (2 * middle) / h).x;
      const halfGap = (onRingPlane(0, 1 - (2 * header.offsetHeight) / h).y - baseY);
      scale = Math.min((0.86 * halfWidth) / (R + 0.35), halfGap / 1.3);
    }
    rig.position.set(wide ? 2.6 : 0, baseY, 0);
    rig.scale.setScalar(scale);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  if (copy) observer.observe(copy); // web fonts move the name after first layout

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    travelled = 1.2; // a frame with a duplicate mid-fade
    resize();
    return;
  }

  // mouse and pen only: touch drags must keep scrolling the page
  const hero = canvas.parentElement ?? canvas;
  const orbit = { yaw: 0, pitch: 0 }; // where the drag asks the ring to be
  const tilt = { x: 0, y: 0, yaw: 0, pitch: 0 }; // where it is now
  let drag: { x: number; y: number } | null = null;
  const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
  const release = () => {
    drag = null;
    hero.classList.remove('dragging');
  };
  hero.classList.add('orbitable');
  hero.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || (e.target as Element).closest('a, button')) return;
    e.preventDefault(); // no text selection while dragging
    drag = { x: e.clientX, y: e.clientY };
    hero.classList.add('dragging');
  });
  // window, not the section: the fixed header covers the top of the hero and must not end tracking
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const box = canvas.getBoundingClientRect();
    if (e.clientY < box.top || e.clientY > box.bottom) {
      pointer.inside = false;
      return;
    }
    pointer.x = ((e.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = 1 - ((e.clientY - box.top) / box.height) * 2;
    if (!pointer.inside) {
      pointer.sx = pointer.x;
      pointer.sy = pointer.y;
      pointer.inside = true;
    }
    if (drag) {
      orbit.yaw = clamp(orbit.yaw + ((e.clientX - drag.x) / box.width) * 4, 1.4);
      orbit.pitch = clamp(orbit.pitch + ((e.clientY - drag.y) / box.height) * 1.6, 0.06);
      drag = { x: e.clientX, y: e.clientY };
    }
  });
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  const gateOnScreen = new Vector3();

  let visible = false;
  let frame = 0;
  let last = 0;
  function tick(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const damp = (k: number) => 1 - Math.exp(-dt * k); // same feel at any frame rate
    const follow = damp(8);
    pointer.sx += (pointer.x - pointer.sx) * damp(16);
    pointer.sy += (pointer.y - pointer.sy) * damp(16);
    tilt.x += ((pointer.inside ? pointer.x : 0) - tilt.x) * follow;
    tilt.y += ((pointer.inside ? pointer.y : 0) - tilt.y) * follow;
    if (!drag) {
      // a released ring drifts home
      orbit.yaw *= 1 - damp(0.8);
      orbit.pitch *= 1 - damp(0.8);
    }
    tilt.yaw += (orbit.yaw - tilt.yaw) * damp(12);
    tilt.pitch += (orbit.pitch - tilt.pitch) * damp(12);
    // small equal tilt both ways: a larger one turns this flat ring edge-on going up, which reads as stuck
    rig.rotation.x = -tilt.y * 0.04 + tilt.pitch;
    rig.rotation.y = tilt.x * 0.22 + tilt.yaw;
    rig.position.y = baseY + tilt.y * 0.14;
    gate.getWorldPosition(gateOnScreen).project(camera);
    const distance = Math.hypot((pointer.sx - gateOnScreen.x) * camera.aspect, pointer.sy - gateOnScreen.y);
    near += ((pointer.inside ? Math.max(0, 1 - distance / 0.7) : 0) - near) * damp(5);
    travelled += dt * 0.28 * (1 + near * 1.6);
    draw(dt, now / 1000);
    frame = requestAnimationFrame(tick);
  }
  function sync(): void {
    const run = visible && !document.hidden;
    if (run && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
}
