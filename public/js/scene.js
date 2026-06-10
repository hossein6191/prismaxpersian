// Hero scene — a wireframe teleoperated robot arm performing an endless
// pick-and-place loop with a "data cube". Cream lines on PrismaX black.
// This is the page's visual signature: the product's actual subject.

import * as THREE from 'three';

const canvas = document.getElementById('armCanvas');
if (canvas) init(canvas);

function init(canvas) {
  const CREAM = 0xdfd8d0;
  const FILL = 0x242424;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(4.6, 2.5, 5.6);
  const camTarget = new THREE.Vector3(1.0, 1.05, 0);

  // ── helpers ─────────────────────────────────────────────────────────
  const lineMat = new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: 0.9 });
  const fillMat = new THREE.MeshBasicMaterial({
    color: FILL, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });

  function part(geom) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geom, fillMat));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 12), lineMat));
    return g;
  }

  // ── calibration grid floor ──────────────────────────────────────────
  {
    const N = 26, GAP = 0.42;
    const pos = new Float32Array(N * N * 3);
    let i = 0;
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      pos[i++] = (x - N / 2) * GAP + 1.2;
      pos[i++] = 0;
      pos[i++] = (z - N / 2) * GAP;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
      color: CREAM, size: 0.022, transparent: true, opacity: 0.28,
    })));
  }

  // ── robot arm hierarchy ─────────────────────────────────────────────
  const root = new THREE.Group();
  root.position.set(1.5, 0, 0);
  scene.add(root);

  root.add(part(new THREE.CylinderGeometry(0.55, 0.62, 0.18, 24)).translateY(0.09));
  root.add(part(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 16)).translateY(0.55));

  const shoulder = new THREE.Group();
  shoulder.position.set(0, 1.0, 0);
  root.add(shoulder);
  shoulder.add(part(new THREE.SphereGeometry(0.17, 14, 10)));

  const upper = part(new THREE.BoxGeometry(0.16, 1.0, 0.16));
  upper.position.y = 0.5;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.set(0, 1.0, 0);
  shoulder.add(elbow);
  elbow.add(part(new THREE.SphereGeometry(0.13, 14, 10)));

  const fore = part(new THREE.BoxGeometry(0.12, 0.85, 0.12));
  fore.position.y = 0.425;
  elbow.add(fore);

  const wrist = new THREE.Group();
  wrist.position.set(0, 0.85, 0);
  elbow.add(wrist);
  wrist.add(part(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12)));

  const palm = part(new THREE.BoxGeometry(0.3, 0.08, 0.14));
  palm.position.y = 0.12;
  wrist.add(palm);

  const fingerGeo = new THREE.BoxGeometry(0.045, 0.22, 0.1);
  const fingerL = part(fingerGeo); const fingerR = part(fingerGeo);
  fingerL.position.set(-0.12, 0.26, 0); fingerR.position.set(0.12, 0.26, 0);
  wrist.add(fingerL, fingerR);

  const tip = new THREE.Object3D();
  tip.position.set(0, 0.3, 0);
  wrist.add(tip);

  // ── the data cube ───────────────────────────────────────────────────
  const cubeGeom = new THREE.BoxGeometry(0.19, 0.19, 0.19);
  const cubeLine = new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: 1 });
  const cube = new THREE.Group();
  cube.add(new THREE.Mesh(cubeGeom, fillMat.clone()));
  cube.add(new THREE.LineSegments(new THREE.EdgesGeometry(cubeGeom), cubeLine));
  scene.add(cube);

  // ── keyframed pick-and-place loop ───────────────────────────────────
  const YA = 0.5, YB = -0.85;          // yaw at point A / point B
  // [t, yaw, shoulder, elbow, wrist, grip(0 open → 1 closed)]
  const KEYS = [
    [0.00, YA, 0.90, 0.35, 0.30, 0],
    [0.14, YA, 1.45, 0.85, 0.60, 0],
    [0.20, YA, 1.45, 0.85, 0.60, 1],
    [0.32, YA, 0.85, 0.30, 0.25, 1],
    [0.52, YB, 0.85, 0.30, 0.25, 1],
    [0.64, YB, 1.45, 0.85, 0.60, 1],
    [0.70, YB, 1.45, 0.85, 0.60, 0],
    [0.82, YB, 0.90, 0.35, 0.30, 0],
    [1.00, YA, 0.90, 0.35, 0.30, 0],
  ];
  const GRAB = 0.20, RELEASE = 0.70, LOOP_S = 10;
  const smooth = (u) => u * u * (3 - 2 * u);

  function sample(t) {
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (t >= KEYS[i][0] && t <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    }
    const u = smooth((t - a[0]) / Math.max(b[0] - a[0], 1e-6));
    const mix = (i) => a[i] + (b[i] - a[i]) * u;
    return { yaw: mix(1), sh: mix(2), el: mix(3), wr: mix(4), grip: mix(5) };
  }

  function pose(t) {
    const p = sample(t);
    root.rotation.y = p.yaw;
    shoulder.rotation.z = -p.sh;   // lean toward +X
    elbow.rotation.z = -p.el;
    wrist.rotation.z = -p.wr;
    const gap = 0.16 - p.grip * 0.105;
    fingerL.position.x = -gap;
    fingerR.position.x = gap;
  }

  // Pre-compute cube rest points from the actual descend poses.
  const tmp = new THREE.Vector3();
  function tipAt(t) {
    pose(t); scene.updateMatrixWorld(true);
    return tip.getWorldPosition(tmp.clone());
  }
  const restA = tipAt(0.17); restA.y = 0.095;
  const restB = tipAt(0.67); restB.y = 0.095;
  cube.position.copy(restA);

  // ── render loop ─────────────────────────────────────────────────────
  const mouse = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth - 0.5) * 2;
    mouse.y = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();

  function frame(now) {
    resize();
    const t = ((now - t0) / 1000 / LOOP_S) % 1;
    pose(t);

    // cube state machine
    if (t >= GRAB && t < RELEASE) {
      scene.updateMatrixWorld(true);
      tip.getWorldPosition(tmp);
      tmp.y -= 0.13;
      const k = Math.min((t - GRAB) / 0.04, 1);     // quick snap into the grip
      cube.position.lerpVectors(cube.position, tmp, Math.max(k, 0.35));
      cube.children.forEach((c) => { if (c.material) c.material.opacity = c.isLineSegments ? 1 : 1; });
    } else if (t >= RELEASE && t < 0.9) {
      cube.position.copy(restB);
    } else if (t >= 0.9 && t < 0.97) {
      const f = 1 - (t - 0.9) / 0.07;               // fade out at B
      cube.children[1].material.opacity = f;
    } else {
      cube.position.copy(restA);                    // respawn at A
      const f = t >= 0.97 ? (t - 0.97) / 0.03 : 1;
      cube.children[1].material.opacity = Math.min(f, 1);
    }

    // gentle camera parallax
    camera.position.x = 4.6 + mouse.x * 0.25;
    camera.position.y = 2.5 - mouse.y * 0.18;
    camera.lookAt(camTarget);

    renderer.render(scene, camera);
  }

  if (reduced) {
    resize(); pose(0.45); cube.position.copy(restA);
    camera.lookAt(camTarget);
    renderer.render(scene, camera);
    window.addEventListener('resize', () => { resize(); renderer.render(scene, camera); });
    return;
  }

  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', () => {
    renderer.setAnimationLoop(document.hidden ? null : frame);
  });
}
