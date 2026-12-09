import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Camera, Maximize2, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface GameHudState {
  phase: 'start' | 'playing' | 'win' | 'lose';
  score: number;
  hp: number;
  timeLeft: number;
  hasBlueKodu: boolean;
  dialogueText: string | null;
  alertText: string | null;
  endReason: string;
  cameraView: 'chase' | 'overview';
}

interface RedHazardZone {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

interface AppleEntity {
  mesh: THREE.Group;
  x: number;
  z: number;
  baseY: number;
  kind: 'red' | 'gold';
  collected: boolean;
}

interface CannonEntity {
  group: THREE.Group;
  turret: THREE.Group;
  x: number;
  y: number;
  z: number;
  cooldown: number;
  fireInterval: number;
}

interface MissileEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

// Smooth height function: main plateau at y=0, ramp climbing into NE summit plateau at y=2.4
function getTerrainHeight(x: number, z: number): number {
  // Northeast summit plateau centered around (x >= 7, z <= -6)
  const rampX = THREE.MathUtils.smoothstep(x, 3.2, 8.2);
  const rampZ = THREE.MathUtils.smoothstep(-z, 2.2, 7.2);
  return rampX * rampZ * 2.4;
}

function playGameSfx(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  muted: boolean,
  kind: 'jump' | 'apple' | 'gold' | 'hit' | 'rescue' | 'explode' | 'win' | 'lose' | 'shoot' | 'warn'
) {
  if (muted) return;
  try {
    if (!ctxRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) ctxRef.current = new AC();
    }
    const ctx = ctxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    const tone = (
      freq1: number,
      freq2: number,
      dur: number,
      type: OscillatorType,
      vol: number,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq1, now + delay);
      if (freq2 !== freq1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), now + delay + dur);
      }
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (kind) {
      case 'jump':
        tone(250, 560, 0.16, 'sine', 0.14);
        break;
      case 'apple':
        tone(587, 880, 0.16, 'triangle', 0.16);
        break;
      case 'gold':
        tone(523, 523, 0.1, 'sine', 0.15, 0);
        tone(659, 659, 0.1, 'sine', 0.15, 0.07);
        tone(1046, 1046, 0.22, 'sine', 0.17, 0.14);
        break;
      case 'shoot':
        tone(160, 75, 0.11, 'sawtooth', 0.06);
        break;
      case 'hit':
        tone(190, 55, 0.22, 'sawtooth', 0.2);
        break;
      case 'rescue':
        tone(440, 440, 0.1, 'triangle', 0.16, 0);
        tone(554, 554, 0.1, 'triangle', 0.16, 0.08);
        tone(659, 880, 0.26, 'triangle', 0.18, 0.16);
        break;
      case 'warn':
        tone(330, 260, 0.14, 'square', 0.1, 0);
        tone(260, 220, 0.18, 'square', 0.1, 0.14);
        break;
      case 'explode':
        tone(140, 26, 0.55, 'sawtooth', 0.28);
        tone(95, 22, 0.48, 'square', 0.18, 0.04);
        break;
      case 'lose':
        tone(349, 293, 0.2, 'sawtooth', 0.14, 0);
        tone(261, 185, 0.35, 'sawtooth', 0.14, 0.2);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) =>
          tone(f, f, idx === 3 ? 0.45 : 0.14, 'triangle', 0.18, idx * 0.11)
        );
        break;
    }
  } catch {
    // ignore audio errors
  }
}

/**
 * Builds a cute authentic Kodu-style dome robot mesh (Red hero or Blue partner).
 */
function createKoduMesh(bodyHex: number, rimHex: number): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.32,
    metalness: 0.12,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimHex,
    roughness: 0.5,
  });

  // Main glossy Kodu dome + tapered lower body
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 14), bodyMat);
  dome.scale.set(1, 1.18, 0.95);
  dome.position.y = 0.88;
  dome.castShadow = true;

  // Hover base ring
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.44, 0.26, 14), rimMat);
  base.position.y = 0.3;
  base.castShadow = true;

  // Little antenna on top
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6), rimMat);
  stem.position.set(0, 1.78, -0.05);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bodyMat);
  tip.position.set(0, 1.96, -0.05);

  // Expressive white eyes facing +Z
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  for (const ex of [-0.24, 0.24]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), eyeWhiteMat);
    eye.position.set(ex, 1.02, 0.56);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), pupilMat);
    pupil.position.set(ex, 1.02, 0.72);
    g.add(eye, pupil);
  }

  g.add(dome, base, stem, tip);
  return g;
}

export const JennyWorld3DGame: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  const restartFnRef = useRef<(() => void) | null>(null);
  const jumpFnRef = useRef<(() => void) | null>(null);
  const dpadStateRef = useRef({ up: false, down: false, left: false, right: false });
  const cameraViewRef = useRef<'chase' | 'overview'>('chase');

  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<GameHudState>({
    phase: 'start',
    score: 0,
    hp: 100,
    timeLeft: 60,
    hasBlueKodu: false,
    dialogueText: null,
    alertText: null,
    endReason: '',
    cameraView: 'chase',
  });

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
  };

  const handleToggleCamera = () => {
    const next = cameraViewRef.current === 'chase' ? 'overview' : 'chase';
    cameraViewRef.current = next;
    setHud((prev) => ({ ...prev, cameraView: next }));
  };

  const handleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const startOrRestart = useCallback(() => {
    restartFnRef.current?.();
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x63d2ee);
    scene.fog = new THREE.FogExp2(0x7adcf2, 0.011);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.3, 180);
    camera.position.set(0, 14, 22);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xf0fbff, 0x4d7c3f, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff6dd, 1.35);
    sun.position.set(16, 28, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    scene.add(sun);

    // === 1. Floating 3D Voxel-Terraced Island ===
    const worldHalfX = 16;
    const worldHalfZ = 13.5;

    // Main grass plateau + blocky cliff underside
    const mainGrass = new THREE.Mesh(
      new THREE.BoxGeometry(worldHalfX * 2, 1.0, worldHalfZ * 2),
      new THREE.MeshStandardMaterial({ color: 0x5ca43a, roughness: 0.88 })
    );
    mainGrass.position.set(0, -0.5, 0);
    mainGrass.receiveShadow = true;
    scene.add(mainGrass);

    const mainCliff = new THREE.Mesh(
      new THREE.BoxGeometry(worldHalfX * 1.94, 4.2, worldHalfZ * 1.94),
      new THREE.MeshStandardMaterial({ color: 0x7c5335, roughness: 0.94, flatShading: true })
    );
    mainCliff.position.set(0, -3.1, 0);
    scene.add(mainCliff);

    // Stepped voxel hilltop in NE corner leading to Blue Castle
    const stepSpecs: [number, number, number, number, number, number][] = [
      [10.2, 0.4, -7.8, 10.6, 0.8, 10.6],
      [10.8, 1.2, -8.3, 9.2, 0.8, 9.2],
      [11.4, 2.0, -8.8, 7.6, 0.8, 7.6],
    ];
    stepSpecs.forEach(([sx, sy, sz, sw, sh, sd], idx) => {
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sw, sh, sd),
        new THREE.MeshStandardMaterial({
          color: idx === 2 ? 0x67b344 : 0x855a39,
          roughness: 0.9,
        })
      );
      stepMesh.position.set(sx, sy, sz);
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      scene.add(stepMesh);
    });

    // Winding Tan Sandy Trail slabs
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xd4a36a, roughness: 0.92 });
    const pathStrips: [number, number, number, number, number][] = [
      [0, 0.03, 9.5, 4.4, 5.2],
      [-2.2, 0.03, 4.2, 11.5, 3.4],
      [-9.2, 0.03, -0.8, 4.2, 10.5],
      [-1.5, 0.03, -2.5, 13.5, 3.2],
      [6.2, 0.65, -4.6, 4.4, 3.0],
      [8.2, 1.55, -6.4, 3.8, 2.8],
    ];
    pathStrips.forEach(([px, py, pz, pw, pd]) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.08, pd), pathMat);
      strip.position.set(px, py, pz);
      strip.receiveShadow = true;
      scene.add(strip);
    });

    // === 2. Red Explosion Ground Tiles (紅色地面 — Instant Boom!) ===
    const redHazards: RedHazardZone[] = [
      { x: -4.8, z: 8.6, halfW: 2.1, halfD: 1.5 },
      { x: 5.5, z: 7.4, halfW: 2.2, halfD: 1.6 },
      { x: -1.8, z: 0.8, halfW: 2.0, halfD: 1.5 },
      { x: 4.8, z: 1.8, halfW: 2.3, halfD: 1.6 },
      { x: -12.6, z: 3.6, halfW: 1.7, halfD: 2.0 },
      { x: -6.2, z: -7.5, halfW: 2.4, halfD: 1.6 },
      { x: 2.2, z: -8.6, halfW: 2.1, halfD: 1.7 },
    ];
    const redTileMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xbe123c,
      emissiveIntensity: 0.45,
      roughness: 0.55,
    });
    const redTileMeshes: THREE.Mesh[] = [];
    for (const hz of redHazards) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(hz.halfW * 2, 0.14, hz.halfD * 2),
        redTileMat
      );
      const ty = getTerrainHeight(hz.x, hz.z);
      tile.position.set(hz.x, ty + 0.07, hz.z);
      tile.receiveShadow = true;
      scene.add(tile);
      redTileMeshes.push(tile);
    }

    // === 3. Iconic Landmarks: Brown Lookout Tower, Blue Castle, Puffy Trees & Blimps ===
    // Tall Brown Tower near Blue Kodu (west side)
    const brownTower = new THREE.Group();
    const bBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 5.2, 10),
      new THREE.MeshStandardMaterial({ color: 0x6f2d21, roughness: 0.8 })
    );
    bBody.position.y = 2.6;
    bBody.castShadow = true;
    const bTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 0.98, 0.7, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c2218, roughness: 0.8 })
    );
    bTop.position.y = 5.4;
    brownTower.add(bBody, bTop);
    brownTower.position.set(-12.5, 0, -7.2);
    scene.add(brownTower);

    // Tall Iconic BLUE CASTLE (終點藍色城堡) at NE Summit
    const castlePos = { x: 12.2, z: -9.8 };
    const castleY = getTerrainHeight(castlePos.x, castlePos.z);
    const blueCastle = new THREE.Group();
    const castleMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.18 });
    const castleMain = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.65, 5.8, 12), castleMat);
    castleMain.position.y = 2.9;
    castleMain.castShadow = true;
    const castleCrown = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.35, 0.85, 12), castleMat);
    castleCrown.position.y = 6.1;
    blueCastle.add(castleMain, castleCrown);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.45), castleMat);
      merlon.position.set(Math.cos(a) * 1.22, 6.75, Math.sin(a) * 1.22);
      blueCastle.add(merlon);
    }
    const castleRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const castleRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.7, 28), castleRingMat);
    castleRing.rotation.x = -Math.PI / 2;
    castleRing.position.y = 0.12;
    blueCastle.add(castleRing);
    blueCastle.position.set(castlePos.x, castleY, castlePos.z);
    scene.add(blueCastle);

    // Lush puffy Kodu-style Trees
    const treeCoords: [number, number, number][] = [
      [-13.5, 9.5, 1.2],
      [-7.8, 11.2, 1.0],
      [11.5, 10.0, 1.3],
      [13.5, 3.2, 1.1],
      [-14.0, -1.8, 1.15],
      [0.8, 5.2, 0.95],
      [-4.2, -10.8, 1.25],
      [6.2, -11.6, 1.1],
      [14.2, -5.0, 1.0],
    ];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2a, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f8536, roughness: 0.65 });
    for (const [tx, tz, ts] of treeCoords) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.0, 8), trunkMat);
      trunk.position.y = 1.0;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(new THREE.SphereGeometry(1.45, 12, 10), leafMat);
      crown.scale.set(1, 1.25, 1);
      crown.position.y = 2.75;
      crown.castShadow = true;
      tree.add(trunk, crown);
      tree.position.set(tx, getTerrainHeight(tx, tz), tz);
      tree.scale.setScalar(ts);
      scene.add(tree);
    }

    // Fluffy floating clouds & cute sky blimp
    const clouds: THREE.Group[] = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    for (let c = 0; c < 6; c++) {
      const cg = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + b * 0.25, 10, 8), cloudMat);
        puff.position.set((b - 1) * 1.3, b === 1 ? 0.4 : 0, 0);
        cg.add(puff);
      }
      cg.position.set(-28 + c * 11, 10 + (c % 3) * 2.5, -18 - (c % 2) * 8);
      scene.add(cg);
      clouds.push(cg);
    }

    // === 4. Heroes & Collectibles & Cannons ===
    const redKodu = createKoduMesh(0xe11d48, 0x9f1239);
    scene.add(redKodu);

    const blueKodu = createKoduMesh(0x0284c7, 0x075985);
    const blueStartPos = { x: -10.4, z: -6.8 };
    scene.add(blueKodu);

    // Apples (6 Red +1 score, 3 Gold +20 HP)
    const appleSpecs: { x: number; z: number; kind: 'red' | 'gold' }[] = [
      { x: -1.5, z: 6.2, kind: 'red' },
      { x: 9.2, z: 5.5, kind: 'red' },
      { x: -8.6, z: 2.2, kind: 'red' },
      { x: 2.2, z: -2.4, kind: 'red' },
      { x: -7.5, z: -3.2, kind: 'red' },
      { x: 7.4, z: -5.4, kind: 'red' },
      { x: -11.5, z: 7.5, kind: 'gold' },
      { x: 10.6, z: -0.6, kind: 'gold' },
      { x: -2.5, z: -9.8, kind: 'gold' },
    ];
    const apples: AppleEntity[] = [];
    for (const sp of appleSpecs) {
      const ag = new THREE.Group();
      const mat =
        sp.kind === 'gold'
          ? new THREE.MeshStandardMaterial({
              color: 0xfacc15,
              emissive: 0xd97706,
              emissiveIntensity: 0.45,
              roughness: 0.25,
              metalness: 0.4,
            })
          : new THREE.MeshStandardMaterial({
              color: 0xf43f5e,
              emissive: 0x9f1239,
              emissiveIntensity: 0.2,
              roughness: 0.3,
            });
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), mat);
      fruit.castShadow = true;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6),
        trunkMat
      );
      stem.position.y = 0.46;
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.06, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x4ade80 })
      );
      leaf.position.set(0.14, 0.5, 0);
      leaf.rotation.z = 0.4;
      ag.add(fruit, stem, leaf);

      const baseY = getTerrainHeight(sp.x, sp.z) + 0.58;
      ag.position.set(sp.x, baseY, sp.z);
      scene.add(ag);
      apples.push({ mesh: ag, x: sp.x, z: sp.z, baseY, kind: sp.kind, collected: false });
    }

    // 4 Rotating Kodu-Style Cannons (加農砲)
    const cannonSpecs = [
      { x: 8.4, z: 9.2, interval: 2.3 },
      { x: -6.5, z: 5.2, interval: 2.5 },
      { x: 1.5, z: 2.4, interval: 2.2 },
      { x: -2.2, z: -5.4, interval: 2.4 },
    ];
    const cannons: CannonEntity[] = [];
    const cannonMetal = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.45,
    });
    const cannonDark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
    for (const cs of cannonSpecs) {
      const cg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.5, 10), cannonDark);
      base.position.y = 0.25;
      base.castShadow = true;
      const turret = new THREE.Group();
      turret.position.y = 0.8;
      const hull = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), cannonMetal);
      hull.castShadow = true;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.3, 10), cannonDark);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.1, 0.72);
      barrel.castShadow = true;
      turret.add(hull, barrel);
      cg.add(base, turret);
      const cy = getTerrainHeight(cs.x, cs.z);
      cg.position.set(cs.x, cy, cs.z);
      scene.add(cg);
      cannons.push({
        group: cg,
        turret,
        x: cs.x,
        y: cy + 0.9,
        z: cs.z,
        cooldown: 0.8 + Math.random() * 1.2,
        fireInterval: cs.interval,
      });
    }

    // Dynamic pools
    const missiles: MissileEntity[] = [];
    const particles: ParticleEntity[] = [];
    const missileGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const missileMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xef4444,
      emissiveIntensity: 1.2,
    });
    const particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);

    const spawnBurst = (x: number, y: number, z: number, colorHex: number, count: number, speed = 5) => {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(particleGeo, mat);
        m.position.set(x, y, z);
        scene.add(m);
        const a = Math.random() * Math.PI * 2;
        const sp = (0.4 + Math.random() * 0.8) * speed;
        particles.push({
          mesh: m,
          vx: Math.cos(a) * sp,
          vy: (0.4 + Math.random() * 0.9) * speed,
          vz: Math.sin(a) * sp,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
        });
      }
    };

    // === 5. Runtime Game State ===
    const state = {
      phase: 'start' as GameHudState['phase'],
      x: 0,
      z: 10.5,
      jumpY: 0,
      jumpVy: 0,
      yaw: Math.PI,
      hp: 100,
      score: 0,
      timeLeft: 60,
      hasBlueKodu: false,
      invulnTimer: 0,
      shakeTimer: 0,
      alertTimer: 0,
      alertText: null as string | null,
      dialogueTimer: 0,
      smokeTimer: 0,
      hudSyncAcc: 0,
    };

    const syncHud = (overrides?: Partial<GameHudState>) => {
      setHud((prev) => ({
        ...prev,
        phase: state.phase,
        score: state.score,
        hp: state.hp,
        timeLeft: Math.max(0, Math.ceil(state.timeLeft)),
        hasBlueKodu: state.hasBlueKodu,
        dialogueText: state.dialogueTimer > 0 ? '藍色 Kodu：「謝謝你，帶我回城堡吧！」' : null,
        alertText: state.alertTimer > 0 ? state.alertText : null,
        cameraView: cameraViewRef.current,
        ...overrides,
      }));
    };

    const resetGame = () => {
      state.phase = 'playing';
      state.x = 0;
      state.z = 10.5;
      state.jumpY = 0;
      state.jumpVy = 0;
      state.yaw = Math.PI;
      state.hp = 100;
      state.score = 0;
      state.timeLeft = 60;
      state.hasBlueKodu = false;
      state.invulnTimer = 0;
      state.shakeTimer = 0;
      state.alertTimer = 0;
      state.alertText = null;
      state.dialogueTimer = 0;

      // Restore apples
      for (const a of apples) {
        a.collected = false;
        a.mesh.visible = true;
      }

      // Clear active missiles
      while (missiles.length) {
        const m = missiles.pop()!;
        scene.remove(m.mesh);
      }

      // Restore Blue Kodu
      blueKodu.position.set(
        blueStartPos.x,
        getTerrainHeight(blueStartPos.x, blueStartPos.z),
        blueStartPos.z
      );

      redKodu.visible = true;
      playGameSfx(audioCtxRef, mutedRef.current, 'jump');
      syncHud({ endReason: '' });
    };

    restartFnRef.current = resetGame;

    const triggerJump = () => {
      if (state.phase !== 'playing') return;
      if (state.jumpY <= 0.05) {
        state.jumpVy = 9.2;
        playGameSfx(audioCtxRef, mutedRef.current, 'jump');
      }
    };
    jumpFnRef.current = triggerJump;

    // Keyboard Controls (Arrow Keys + Space ONLY, matching original Kodu settings)
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (state.phase === 'playing') {
          e.preventDefault();
          e.stopPropagation();
        }
        keys.add(k);
        if (k === ' ') triggerJump();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);

    const onResize = () => {
      const w = host.clientWidth || 720;
      const h = host.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    // Position initial characters cleanly for start screen preview
    redKodu.position.set(0, 0, 10.5);
    redKodu.rotation.y = Math.PI;
    blueKodu.position.set(blueStartPos.x, 0, blueStartPos.z);

    // === 6. Main 60fps Game Loop ===
    const clock = new THREE.Clock();
    let rafId = 0;

    const endGame = (won: boolean, reason: string) => {
      state.phase = won ? 'win' : 'lose';
      playGameSfx(audioCtxRef, mutedRef.current, won ? 'win' : 'lose');
      syncHud({ endReason: reason });
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Animate clouds, pulsing red tiles, castle ring, and floating apples
      clouds.forEach((c, i) => {
        c.position.x += dt * (0.45 + (i % 2) * 0.25);
        if (c.position.x > 34) c.position.x = -34;
      });
      redTileMat.emissiveIntensity = 0.35 + Math.sin(elapsed * 5.0) * 0.22;
      castleRing.rotation.z = elapsed * 1.1;
      castleRingMat.opacity = state.hasBlueKodu ? 0.72 + Math.sin(elapsed * 5) * 0.22 : 0.25;

      for (const a of apples) {
        if (!a.collected) {
          a.mesh.position.y = a.baseY + Math.sin(elapsed * 3.0 + a.x) * 0.14;
          a.mesh.rotation.y = elapsed * 1.6;
        }
      }

      if (state.phase === 'playing') {
        // Countdown Timer
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          endGame(false, '超過 1 分鐘限時仍未抵達藍色城堡！');
        }

        if (state.invulnTimer > 0) state.invulnTimer -= dt;
        if (state.shakeTimer > 0) state.shakeTimer -= dt;
        if (state.alertTimer > 0) state.alertTimer -= dt;
        if (state.dialogueTimer > 0) state.dialogueTimer -= dt;

        // Player Movement (Arrow Keys ONLY, matching original Kodu configuration)
        const dp = dpadStateRef.current;
        const moveZ =
          (keys.has('arrowdown') || dp.down ? 1 : 0) -
          (keys.has('arrowup') || dp.up ? 1 : 0);
        const moveX =
          (keys.has('arrowright') || dp.right ? 1 : 0) -
          (keys.has('arrowleft') || dp.left ? 1 : 0);

        const moveSpeed = 9.2;
        if (moveX !== 0 || moveZ !== 0) {
          const len = Math.hypot(moveX, moveZ);
          const nx = moveX / len;
          const nz = moveZ / len;
          state.x = THREE.MathUtils.clamp(state.x + nx * moveSpeed * dt, -worldHalfX + 0.9, worldHalfX - 0.9);
          state.z = THREE.MathUtils.clamp(state.z + nz * moveSpeed * dt, -worldHalfZ + 0.9, worldHalfZ - 0.9);

          const targetYaw = Math.atan2(nx, nz);
          let diff = targetYaw - state.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          state.yaw += diff * Math.min(1, dt * 14);

          // Cute white hover smoke trail (just like Kodu!)
          state.smokeTimer -= dt;
          if (state.smokeTimer <= 0 && state.jumpY < 0.3) {
            state.smokeTimer = 0.06;
            const gy = getTerrainHeight(state.x, state.z);
            spawnBurst(state.x - nx * 0.5, gy + 0.2, state.z - nz * 0.5, 0xf8fafc, 1, 1.3);
          }
        }

        // Jump Physics
        if (state.jumpY > 0 || state.jumpVy > 0) {
          state.jumpY += state.jumpVy * dt;
          state.jumpVy -= 24.5 * dt;
          if (state.jumpY <= 0) {
            state.jumpY = 0;
            state.jumpVy = 0;
          }
        }

        const groundY = getTerrainHeight(state.x, state.z);
        redKodu.position.set(state.x, groundY + state.jumpY, state.z);
        redKodu.rotation.y = state.yaw;
        redKodu.visible = state.invulnTimer <= 0 || Math.floor(elapsed * 20) % 2 === 0;

        // Check Red Explosion Ground Tiles (only lethal when grounded!)
        if (state.jumpY < 0.36) {
          for (const hz of redHazards) {
            if (Math.abs(state.x - hz.x) < hz.halfW && Math.abs(state.z - hz.z) < hz.halfD) {
              spawnBurst(state.x, groundY + 0.8, state.z, 0xf97316, 28, 9);
              spawnBurst(state.x, groundY + 0.8, state.z, 0xfef08a, 18, 7);
              redKodu.visible = false;
              state.shakeTimer = 0.45;
              playGameSfx(audioCtxRef, mutedRef.current, 'explode');
              endGame(false, '誤踩【紅色爆炸地面】直接引爆！下次按空白鍵跳過去！');
              break;
            }
          }
        }

        // Check Apples
        for (const a of apples) {
          if (a.collected) continue;
          if (Math.hypot(state.x - a.x, state.z - a.z) < 1.35) {
            a.collected = true;
            a.mesh.visible = false;
            if (a.kind === 'red') {
              state.score += 1;
              spawnBurst(a.x, a.baseY, a.z, 0xf43f5e, 10, 4);
              playGameSfx(audioCtxRef, mutedRef.current, 'apple');
            } else {
              state.hp = Math.min(100, state.hp + 20);
              spawnBurst(a.x, a.baseY, a.z, 0xfacc15, 14, 5);
              playGameSfx(audioCtxRef, mutedRef.current, 'gold');
            }
            syncHud();
          }
        }

        // Check Blue Kodu Rescue & Dialogue
        if (!state.hasBlueKodu) {
          const distBlue = Math.hypot(state.x - blueStartPos.x, state.z - blueStartPos.z);
          if (distBlue < 4.8 && state.dialogueTimer <= 0) {
            state.dialogueTimer = 3.2;
            syncHud();
          }
          if (distBlue < 1.75) {
            state.hasBlueKodu = true;
            state.dialogueTimer = 4.0;
            spawnBurst(blueStartPos.x, 1.2, blueStartPos.z, 0x38bdf8, 18, 5.5);
            playGameSfx(audioCtxRef, mutedRef.current, 'rescue');
            syncHud();
          }
        } else {
          // Blue Kodu smoothly rides right behind/above Red Kodu's shoulder!
          const followX = state.x - Math.sin(state.yaw) * 1.15;
          const followZ = state.z - Math.cos(state.yaw) * 1.15;
          blueKodu.position.lerp(
            new THREE.Vector3(followX, groundY + state.jumpY + 0.85 + Math.sin(elapsed * 5) * 0.12, followZ),
            Math.min(1, dt * 10)
          );
          blueKodu.rotation.y = state.yaw;
        }

        // Check Blue Castle Goal Condition (including authentic < 3 points warning!)
        const distCastle = Math.hypot(state.x - castlePos.x, state.z - castlePos.z);
        if (distCastle < 2.65) {
          if (state.hasBlueKodu && state.score >= 3 && state.hp > 0) {
            spawnBurst(castlePos.x, castleY + 2.5, castlePos.z, 0xfde047, 32, 9);
            spawnBurst(castlePos.x, castleY + 2.5, castlePos.z, 0x38bdf8, 24, 8);
            endGame(true, '太強了！成功蒐集足夠積分並平安護送藍色 Kodu 回到藍色城堡！');
          } else if (state.alertTimer <= 0) {
            if (!state.hasBlueKodu) {
              state.alertText = '⚠️ 還沒救出西側高塔旁的【藍色 Kodu】喔！';
            } else {
              state.alertText = `⚠️ 已帶回藍色 Kodu，但積分還不夠 3 分（目前 ${state.score}/3），快去吃紅蘋果！`;
            }
            state.alertTimer = 2.6;
            playGameSfx(audioCtxRef, mutedRef.current, 'warn');
            syncHud();
          }
        }

        // Cannons Tracking & Firing
        for (const c of cannons) {
          const dx = state.x - c.x;
          const dz = state.z - c.z;
          const dist = Math.hypot(dx, dz);
          const aimYaw = Math.atan2(dx, dz);
          c.turret.rotation.y = aimYaw;

          c.cooldown -= dt;
          if (c.cooldown <= 0 && dist < 17) {
            c.cooldown = c.fireInterval;
            const speed = 10.5;
            const targetY = groundY + 0.7;
            const dy = targetY - c.y;
            const d3 = Math.hypot(dx, dy, dz) || 1;

            const m = new THREE.Mesh(missileGeo, missileMat);
            m.position.set(c.x + (dx / d3) * 1.1, c.y, c.z + (dz / d3) * 1.1);
            scene.add(m);
            missiles.push({
              mesh: m,
              x: m.position.x,
              y: m.position.y,
              z: m.position.z,
              vx: (dx / d3) * speed,
              vy: (dy / d3) * speed,
              vz: (dz / d3) * speed,
              life: 3.0,
            });
            playGameSfx(audioCtxRef, mutedRef.current, 'shoot');
          }
        }

        // Update Missiles
        for (let i = missiles.length - 1; i >= 0; i--) {
          const m = missiles[i];
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.z += m.vz * dt;
          m.life -= dt;
          m.mesh.position.set(m.x, m.y, m.z);

          const hitDist = Math.hypot(m.x - state.x, m.y - (groundY + state.jumpY + 0.8), m.z - state.z);
          if (hitDist < 1.05 && state.invulnTimer <= 0) {
            state.hp = Math.max(0, state.hp - 5);
            state.invulnTimer = 0.42;
            state.shakeTimer = 0.16;
            spawnBurst(m.x, m.y, m.z, 0xfb923c, 12, 5);
            playGameSfx(audioCtxRef, mutedRef.current, 'hit');
            scene.remove(m.mesh);
            missiles.splice(i, 1);
            syncHud();
            if (state.hp <= 0) {
              spawnBurst(state.x, groundY + 0.8, state.z, 0xef4444, 24, 7.5);
              endGame(false, '遭到加農砲飛彈連環擊中，生命值歸零 (0 HP)！');
            }
            continue;
          }

          if (m.life <= 0 || Math.abs(m.x) > worldHalfX + 4 || Math.abs(m.z) > worldHalfZ + 4) {
            scene.remove(m.mesh);
            missiles.splice(i, 1);
          }
        }

        // Throttled HUD timer sync (~4x/sec)
        state.hudSyncAcc += dt;
        if (state.hudSyncAcc >= 0.25) {
          state.hudSyncAcc = 0;
          syncHud();
        }
      } else {
        // Gentle idle bob on start screen
        blueKodu.position.y = getTerrainHeight(blueStartPos.x, blueStartPos.z) + Math.sin(elapsed * 3) * 0.15;
      }

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        p.vy -= 12 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const sc = Math.max(0.01, p.life / p.maxLife);
        p.mesh.scale.setScalar(sc);
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
        }
      }

      // Smooth Camera Tracking (Chase vs Tactical Overview)
      const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * 0.65 : 0;
      const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * 0.65 : 0;
      const gy = getTerrainHeight(state.x, state.z);

      if (cameraViewRef.current === 'chase' && state.phase !== 'start') {
        const desiredCam = new THREE.Vector3(
          state.x + shakeX,
          gy + 8.6 + shakeY,
          state.z + 11.2
        );
        camera.position.lerp(desiredCam, Math.min(1, dt * 6));
        camera.lookAt(state.x, gy + 1.1, state.z - 2.2);
      } else {
        const overviewCam = new THREE.Vector3(shakeX, 24.5 + shakeY, 26.5);
        camera.position.lerp(overviewCam, Math.min(1, dt * 4.5));
        camera.lookAt(0, 0.8, 0);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, []);

  const bindDpad = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      dpadStateRef.current[dir] = true;
    },
    onPointerUp: () => {
      dpadStateRef.current[dir] = false;
    },
    onPointerLeave: () => {
      dpadStateRef.current[dir] = false;
    },
  });

  return (
    <div className="jw3d-root" ref={containerRef}>
      {/* Top 3D Game HUD Bar */}
      <div className="jw3d-hud">
        <div className="jw3d-stats">
          <span className="jw3d-pill score">🍎 {hud.score} / 3 分</span>
          <span className={`jw3d-pill hp ${hud.hp <= 30 ? 'low' : ''}`}>❤️ {hud.hp} HP</span>
          <span className={`jw3d-pill rescue ${hud.hasBlueKodu ? 'done' : ''}`}>
            {hud.hasBlueKodu ? '💙 已背起藍色 Kodu' : '🔍 尋找藍色 Kodu'}
          </span>
          <span className={`jw3d-pill timer ${hud.timeLeft <= 15 ? 'low' : ''}`}>
            ⏱️ {hud.timeLeft}s
          </span>
        </div>

        <div className="jw3d-tools">
          <button onClick={handleToggleCamera} title="切換視角">
            <Camera size={13} /> {hud.cameraView === 'chase' ? '追尾視角' : '全景俯瞰'}
          </button>
          <button onClick={handleToggleMute} title="切換音效">
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <button onClick={startOrRestart} title="重新開始">
            <RotateCcw size={13} />
          </button>
          <button onClick={handleFullscreen} title="全螢幕">
            <Maximize2 size={13} /> 全螢幕
          </button>
        </div>
      </div>

      {/* Live Dialogue / Rule Alert Banners */}
      {hud.dialogueText && hud.phase === 'playing' && (
        <div className="jw3d-dialogue-bubble">💬 {hud.dialogueText}</div>
      )}
      {hud.alertText && hud.phase === 'playing' && (
        <div className="jw3d-alert-banner">{hud.alertText}</div>
      )}

      {/* Three.js Canvas Mount */}
      <div className="jw3d-canvas-host" ref={canvasHostRef} />

      {/* Compact On-Screen Touch/Mouse Controls */}
      {hud.phase === 'playing' && (
        <div className="jw3d-touch-controls">
          <div className="jw3d-dpad">
            <div />
            <button {...bindDpad('up')}>▲</button>
            <div />
            <button {...bindDpad('left')}>◀</button>
            <button {...bindDpad('down')}>▼</button>
            <button {...bindDpad('right')}>▶</button>
          </div>
          <div className="jw3d-key-tip">上下左右方向鍵（↑↓←→）移動 · Space 跳過紅色爆炸格</div>
          <button className="jw3d-jump-btn" onPointerDown={() => jumpFnRef.current?.()}>
            跳躍
            <small>SPACE</small>
          </button>
        </div>
      )}

      {/* Start Overlay */}
      {hud.phase === 'start' && (
        <div className="jw3d-overlay">
          <div className="jw3d-card">
            <span className="jw3d-tag">🧊 Kodu Game Lab 3D 網頁試玩版</span>
            <h3>Jenny world 救援大作戰</h3>
            <p>
              在 <strong>60 秒</strong>內控制【紅色 Kodu】吃紅蘋果（+1 分）、金蘋果（+20 HP），閃避加農砲（-5 HP）與紅色爆炸地面，到西側高塔救出【藍色 Kodu】帶上東北山頂【藍色城堡】！
            </p>
            <div className="jw3d-mini-legend">
              <span>↑↓←→ 上下左右鍵移動</span>
              <span>Space 跳躍躲炸格</span>
              <span>🎯 ≥3 分 ＋ 藍色 Kodu ＝ WINNER</span>
            </div>
            <button className="jw3d-start-btn" onClick={startOrRestart}>
              🚀 進入 3D 浮島開始救援
            </button>
          </div>
        </div>
      )}

      {/* Win / Lose Overlay */}
      {(hud.phase === 'win' || hud.phase === 'lose') && (
        <div className="jw3d-overlay">
          <div className={`jw3d-card ${hud.phase}`}>
            <span className="jw3d-tag">
              {hud.phase === 'win' ? '🏆 MISSION COMPLETE' : '💥 GAME OVER'}
            </span>
            <h3>{hud.phase === 'win' ? 'WINNER 完美通關！' : '挑戰失敗 GAME OVER'}</h3>
            <p>{hud.endReason}</p>
            <div className="jw3d-result-row">
              <div>
                <small>最終積分</small>
                <strong>{hud.score} 分</strong>
              </div>
              <div>
                <small>剩餘血量</small>
                <strong>{hud.hp} HP</strong>
              </div>
              <div>
                <small>剩餘時間</small>
                <strong>{hud.timeLeft}s</strong>
              </div>
            </div>
            <button className="jw3d-start-btn" onClick={startOrRestart}>
              🔄 再挑戰一次
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
