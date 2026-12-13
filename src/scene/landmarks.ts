import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { LandmarkStyle } from '../types/island';
import { BridgeLink, getBridgeY, ISLAND_TOP_Y, IslandNode } from './layout';

export interface AnimatedItem {
  update: (elapsed: number, dt: number) => void;
}

export interface NightLightRef {
  bulbMaterial: THREE.MeshStandardMaterial;
  haloMaterial?: THREE.MeshBasicMaterial;
  pointLight?: THREE.PointLight;
  baseEmissiveIntensity: number;
  nightEmissiveIntensity: number;
  nightLightIntensity: number;
}

export interface PoseSubRig {
  container: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  tail: THREE.Group;
  loaded: boolean;
}

export interface ChibiRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bodyGroup: THREE.Group;
  leftEar?: THREE.Group;
  rightEar?: THREE.Group;
  tail?: THREE.Group;
  earBaseZ?: number;
  isCustomGlb?: boolean;
  standPose?: PoseSubRig;
  sitPose?: PoseSubRig;
}

// Deterministic pseudo-random helper so every island looks handcrafted and consistent
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function flatMat(color: THREE.ColorRepresentation, roughness = 0.85, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

/**
 * Builds a cute stylized tree (pine, round, or sakura cherry blossom).
 */
export function createTree(
  style: 'pine' | 'round' | 'sakura',
  scale = 1,
  rand = Math.random
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = flatMat(0x8c5a3c, 0.92);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.75, 6), trunkMat);
  trunk.position.y = 0.375;
  g.add(trunk);

  if (style === 'pine') {
    const greenPalette = [0x6e9c68, 0x5c8c5c, 0x7ba872];
    const col = greenPalette[Math.floor(rand() * greenPalette.length)];
    const foliageMat = flatMat(col, 0.88);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.15, 6), foliageMat);
    c1.position.y = 1.05;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.95, 6), foliageMat);
    c2.position.y = 1.62;
    const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 6), foliageMat);
    c3.position.y = 2.08;
    g.add(c1, c2, c3);
  } else if (style === 'sakura') {
    const pinkPalette = [0xf6b8cb, 0xf2a5bc, 0xf9cbd9];
    const mainMat = flatMat(pinkPalette[Math.floor(rand() * pinkPalette.length)], 0.82);
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), mainMat);
    b1.position.set(0, 1.18, 0);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), flatMat(0xfad5e0, 0.82));
    b2.position.set(0.32, 0.98, 0.18);
    const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), mainMat);
    b3.position.set(-0.28, 1.04, -0.15);
    g.add(b1, b2, b3);
  } else {
    const leafPalette = [0x82b074, 0x91ba7c, 0x73a169];
    const mainMat = flatMat(leafPalette[Math.floor(rand() * leafPalette.length)], 0.85);
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), mainMat);
    b1.position.set(0, 1.16, 0);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), mainMat);
    b2.position.set(0.26, 0.96, 0.2);
    g.add(b1, b2);
  }

  g.scale.setScalar(scale);
  enableShadows(g, true, true);
  return g;
}

/**
 * Builds a charming vintage island streetlamp that turns on in Night Mode.
 */
export function createStreetLamp(
  nightLights: NightLightRef[],
  withPointLight = true
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = flatMat(0x2f3640, 0.5, 0.35);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.22, 6), poleMat);
  base.position.y = 0.11;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 1.85, 6), poleMat);
  pole.position.y = 1.05;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 6), poleMat);
  cap.position.y = 2.16;

  const bulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffc766,
    emissiveIntensity: 0.18,
    roughness: 0.3,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), bulbMaterial);
  bulb.position.y = 1.98;

  // Soft warm glow pool on the ground at night
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), haloMaterial);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.025;

  let pointLight: THREE.PointLight | undefined;
  if (withPointLight) {
    pointLight = new THREE.PointLight(0xffcb74, 0, 9.5, 1.7);
    pointLight.position.set(0, 1.95, 0);
    g.add(pointLight);
  }

  nightLights.push({
    bulbMaterial,
    haloMaterial,
    pointLight,
    baseEmissiveIntensity: 0.18,
    nightEmissiveIntensity: 2.3,
    nightLightIntensity: withPointLight ? 3.2 : 0,
  });

  g.add(base, pole, bulb, cap, halo);
  enableShadows(g, true, true);
  bulb.castShadow = false;
  halo.castShadow = false;
  return g;
}

/**
 * Builds an adorable low-poly chibi explorer or NPC character.
 */
export function createChibiCharacter(options: {
  shirtColor: number;
  pantsColor: number;
  hatColor?: number;
  hairColor: number;
  skinColor?: number;
  hasBackpack?: boolean;
}): ChibiRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const skinMat = flatMat(options.skinColor ?? 0xf9d8b8, 0.8);
  const shirtMat = flatMat(options.shirtColor, 0.78);
  const pantsMat = flatMat(options.pantsColor, 0.85);
  const hairMat = flatMat(options.hairColor, 0.85);
  const shoeMat = flatMat(0x2d3436, 0.85);

  // Legs
  const makeLeg = (offsetX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(offsetX, 0.46, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.2), pantsMat);
    leg.position.y = -0.18;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.28), shoeMat);
    shoe.position.set(0, -0.39, 0.04);
    pivot.add(leg, shoe);
    return pivot;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.34), shirtMat);
  torso.position.y = 0.74;
  bodyGroup.add(torso);

  // Optional traveler backpack
  if (options.hasBackpack) {
    const packMat = flatMat(0xe08b3e, 0.8);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.22), packMat);
    pack.position.set(0, 0.76, -0.24);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.24), flatMat(0xf4b961, 0.8));
    flap.position.set(0, 0.94, -0.24);
    bodyGroup.add(pack, flap);
  }

  // Arms
  const makeArm = (offsetX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(offsetX, 0.95, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.18), shirtMat);
    sleeve.position.y = -0.16;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), skinMat);
    hand.position.y = -0.36;
    pivot.add(sleeve, hand);
    return pivot;
  };
  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  bodyGroup.add(leftArm, rightArm);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.54, 0.52), skinMat);
  head.position.y = 1.3;
  bodyGroup.add(head);

  // Hair cap (front face sits cleanly at +0.29 > head's +0.26 so bangs NEVER Z-fight with forehead!)
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.59), hairMat);
  hairTop.position.set(0, 1.52, -0.005);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.16), hairMat);
  hairBack.position.set(0, 1.32, -0.23);
  bodyGroup.add(hairTop, hairBack);

  // Cute Eyes + Cheeks (facing +Z)
  const eyeMat = flatMat(0x1f2428, 0.4);
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.04), eyeMat);
  leftEye.position.set(-0.12, 1.3, 0.26);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.04), eyeMat);
  rightEye.position.set(0.12, 1.3, 0.26);
  const cheekMat = flatMat(0xf4979c, 0.9);
  const leftCheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.03), cheekMat);
  leftCheek.position.set(-0.2, 1.21, 0.26);
  const rightCheek = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.03), cheekMat);
  rightCheek.position.set(0.2, 1.21, 0.26);
  bodyGroup.add(leftEye, rightEye, leftCheek, rightCheek);

  // Cute Cap (like the iconic character on the bridge in the reference screenshot!)
  if (options.hatColor !== undefined) {
    const hatMat = flatMat(options.hatColor, 0.72);
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 8), hatMat);
    hatCrown.position.set(0, 1.66, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.28), hatMat);
    visor.position.set(0, 1.57, 0.26);
    bodyGroup.add(hatCrown, visor);
  }

  enableShadows(group, true, false);
  return { group, leftLeg, rightLeg, leftArm, rightArm, bodyGroup };
}

/**
 * Builds an adorable 3D low-poly Pochacco-style white puppy explorer
 * with iconic floppy black ears, top hair tufts, bright red sporty tee,
 * rosy cheeks, and a cute wagging white tail!
 */
export function createPochaccoCharacter(): ChibiRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const whiteFurMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.55,
  });
  const redShirtMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.68,
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfef2f2,
    roughness: 0.7,
  });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xff9eb5,
    roughness: 0.85,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.65,
  });

  // Chubby white puppy legs + cute yellow sporty sneakers
  const makeLeg = (offsetX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(offsetX, 0.42, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.28, 10), whiteFurMat);
    leg.position.y = -0.14;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), shoeMat);
    paw.scale.set(0.95, 0.72, 1.25);
    paw.position.set(0, -0.32, 0.04);
    pivot.add(leg, paw);
    return pivot;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyGroup.add(leftLeg, rightLeg);

  // Iconic bright red sporty shirt torso + crisp white collar ring
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.52, 14), redShirtMat);
  torso.position.y = 0.68;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), trimWhiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.93;
  // Cute yellow stripe emblem on the red tee
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.04), shoeMat);
  stripe.position.set(0, 0.7, 0.3);
  bodyGroup.add(torso, collar, stripe);

  // Cute wagging white puppy tail at the back (-Z)
  const tail = new THREE.Group();
  tail.position.set(0, 0.48, -0.28);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), whiteFurMat);
  tailTip.scale.set(0.85, 0.85, 1.35);
  tailTip.position.set(0, 0.04, -0.1);
  tail.add(tailTip);
  bodyGroup.add(tail);

  // Cute red short-sleeve arms + round white paws
  const makeArm = (offsetX: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(offsetX, 0.86, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.18, 10), redShirtMat);
    sleeve.position.y = -0.09;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.16, 10), whiteFurMat);
    arm.position.y = -0.24;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), whiteFurMat);
    paw.position.y = -0.34;
    pivot.add(sleeve, arm, paw);
    return pivot;
  };
  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  bodyGroup.add(leftArm, rightArm);

  // Iconic plump snow-white Pochacco head (slightly wider, super huggable silhouette!)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), whiteFurMat);
  head.scale.set(1.06, 0.95, 0.98);
  head.position.set(0, 1.34, 0);
  bodyGroup.add(head);

  // Soft protruding white puppy snout / cheeks
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), whiteFurMat);
  snout.scale.set(1.25, 0.78, 0.85);
  snout.position.set(0, 1.24, 0.34);
  bodyGroup.add(snout);

  // Iconic glossy black oval eyes + tiny round black nose + rosy pink cheeks
  for (const ex of [-0.17, 0.17]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), blackMat);
    eye.scale.set(0.9, 1.25, 0.7);
    eye.position.set(ex, 1.36, 0.41);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), cheekMat);
    cheek.scale.set(1.25, 0.72, 0.45);
    cheek.position.set(ex * 1.48, 1.24, 0.37);
    bodyGroup.add(eye, cheek);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), blackMat);
  nose.scale.set(1.18, 0.82, 0.85);
  nose.position.set(0, 1.29, 0.49);
  bodyGroup.add(nose);

  // Three iconic little black hair tufts on top of head!
  const tuftSpecs: [number, number, number][] = [
    [-0.08, 0.25, 0.18],
    [0, 0, 0.22],
    [0.08, -0.25, 0.18],
  ];
  for (const [tx, rz, len] of tuftSpecs) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.042, len, 6), blackMat);
    tuft.position.set(tx, 1.79, 0.02);
    tuft.rotation.z = rz;
    bodyGroup.add(tuft);
  }

  // Two iconic LONG FLOPPY BLACK EARS hanging symmetrically on left & right!
  const makeFloppyEar = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 1.5, -0.02);
    pivot.rotation.z = side * 0.34;
    pivot.rotation.x = 0.08;

    const upperEar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.145, 0.46, 10), blackMat);
    upperEar.position.y = -0.23;
    const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), blackMat);
    earTip.scale.set(0.92, 1.15, 0.78);
    earTip.position.y = -0.47;

    pivot.add(upperEar, earTip);
    return pivot;
  };
  const leftEar = makeFloppyEar(-1);
  const rightEar = makeFloppyEar(1);
  bodyGroup.add(leftEar, rightEar);

  // Scale slightly so Pochacco reads super clearly & cutely on both overview and close-up!
  group.scale.setScalar(1.06);
  enableShadows(group, true, true);
  return { group, leftLeg, rightLeg, leftArm, rightArm, bodyGroup, leftEar, rightEar, tail, earBaseZ: 0.34 };
}

/**
 * Loads BOTH of the user's custom Blender-modeled 3D Pochacco (.glb) files:
 *  - Standing pose (`pochacco-stand.glb`) for lively walking/trotting across islands
 *  - Sitting pose (`pochacco-sit.glb`) for adorable animated idle resting
 * Both share the exact same Blender unit scale so head & body proportions match seamlessly!
 */
export function createCustomPochaccoRig(
  standModelUrl = './models/pochacco-stand.glb',
  sitModelUrl = './models/pochacco-sit.glb'
): ChibiRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const makeEmptyPose = (): PoseSubRig => {
    const container = new THREE.Group();
    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const leftArm = new THREE.Group();
    const rightArm = new THREE.Group();
    const leftEar = new THREE.Group();
    const rightEar = new THREE.Group();
    const tail = new THREE.Group();
    container.add(leftLeg, rightLeg, leftArm, rightArm, leftEar, rightEar, tail);
    bodyGroup.add(container);
    return {
      container,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      leftEar,
      rightEar,
      tail,
      loaded: false,
    };
  };

  const standPose = makeEmptyPose();
  const sitPose = makeEmptyPose();
  // Start in cute sitting idle pose until the visitor walks!
  standPose.container.visible = false;
  sitPose.container.visible = true;

  const rig: ChibiRig = {
    group,
    bodyGroup,
    leftLeg: standPose.leftLeg,
    rightLeg: standPose.rightLeg,
    leftArm: standPose.leftArm,
    rightArm: standPose.rightArm,
    leftEar: standPose.leftEar,
    rightEar: standPose.rightEar,
    tail: standPose.tail,
    earBaseZ: 0,
    isCustomGlb: true,
    standPose,
    sitPose,
  };

  // Both Blender files use the exact same head/body scale (~1.76m tall), so a shared
  // uniform scale keeps head & shirt size 100% consistent when sitting down or standing up!
  const BLENDER_UNIT_SCALE = 1.08;
  const loader = new GLTFLoader();
  let failedCount = 0;

  const loadPoseGlb = (url: string, pose: PoseSubRig, isSitPose: boolean) => {
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        // Cast crisp shadows onto islands & bridges while keeping Pochacco's snow-white curved fur
        // 100% silky smooth with zero self-shadow acne banding!
        enableShadows(root, true, false);

        // Compute LOCAL-space bounding box BEFORE attaching to positioned scene hierarchy
        // so feet (standing) and bottom/paws (sitting) rest flush on y = 0!
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        root.scale.setScalar(BLENDER_UNIT_SCALE);
        root.position.y = -box.min.y * BLENDER_UNIT_SCALE;

        pose.container.add(root);
        pose.container.updateMatrixWorld(true);

        const byName = (name: string) => root.getObjectByName(name);

        const reparentParts = (pivot: THREE.Group, pivotWorldPos: THREE.Vector3, names: string[]) => {
          const localPos = pose.container.worldToLocal(pivotWorldPos.clone());
          pivot.position.copy(localPos);
          pose.container.updateMatrixWorld(true);
          for (const n of names) {
            const obj = byName(n);
            if (obj) {
              pivot.attach(obj);
            }
          }
        };

        const worldPosOf = (name: string, fallback: THREE.Vector3) => {
          const obj = byName(name);
          if (!obj) return fallback;
          const v = new THREE.Vector3();
          obj.getWorldPosition(v);
          return v;
        };

        // Rig Ears (pivots right at ear roots!)
        reparentParts(pose.leftEar, worldPosOf('Pochacco_Ear_L', new THREE.Vector3(0.4, 1.5, 0)), [
          'Pochacco_Ear_L',
        ]);
        reparentParts(pose.rightEar, worldPosOf('Pochacco_Ear_R', new THREE.Vector3(-0.4, 1.5, 0)), [
          'Pochacco_Ear_R',
        ]);

        // Rig Arms + Shirt Sleeves
        reparentParts(
          pose.leftArm,
          worldPosOf('Pochacco_Shirt_Sleeve_L', new THREE.Vector3(0.25, 0.65, 0)),
          ['Pochacco_Shirt_Sleeve_L', 'Pochacco_Arm_L']
        );
        reparentParts(
          pose.rightArm,
          worldPosOf('Pochacco_Shirt_Sleeve_R', new THREE.Vector3(-0.25, 0.65, 0)),
          ['Pochacco_Shirt_Sleeve_R', 'Pochacco_Arm_R']
        );

        // Rig Legs (+ Paw Pads on sitting model!)
        const legLPos = worldPosOf('Pochacco_Leg_L', new THREE.Vector3(0.18, 0.2, 0));
        const legRPos = worldPosOf('Pochacco_Leg_R', new THREE.Vector3(-0.18, 0.2, 0));
        if (isSitPose) {
          legLPos.y += 0.14;
          legLPos.z -= 0.1;
          legRPos.y += 0.14;
          legRPos.z -= 0.1;
          reparentParts(pose.leftLeg, legLPos, [
            'Pochacco_Leg_L',
            'Pochacco_PawPad_Main_L',
            'Pochacco_PawPad_Toe1_L',
            'Pochacco_PawPad_Toe2_L',
            'Pochacco_PawPad_Toe3_L',
          ]);
          reparentParts(pose.rightLeg, legRPos, [
            'Pochacco_Leg_R',
            'Pochacco_PawPad_Main_R',
            'Pochacco_PawPad_Toe1_R',
            'Pochacco_PawPad_Toe2_R',
            'Pochacco_PawPad_Toe3_R',
          ]);
        } else {
          // Standing hip pivot sits near top of leg cylinder for natural stride swing
          legLPos.y += 0.12 * BLENDER_UNIT_SCALE;
          legRPos.y += 0.12 * BLENDER_UNIT_SCALE;
          reparentParts(pose.leftLeg, legLPos, ['Pochacco_Leg_L']);
          reparentParts(pose.rightLeg, legRPos, ['Pochacco_Leg_R']);
        }

        // Rig cute wagging Tail
        const tailPos = worldPosOf('Pochacco_Tail', new THREE.Vector3(0, 0.25, -0.3));
        tailPos.z += 0.08;
        reparentParts(pose.tail, tailPos, ['Pochacco_Tail']);

        pose.loaded = true;
      },
      undefined,
      (err) => {
        console.error(`Failed to load Pochacco GLB (${url}):`, err);
        failedCount++;
        if (failedCount >= 2) {
          const fallback = createPochaccoCharacter();
          bodyGroup.add(fallback.bodyGroup);
        }
      }
    );
  };

  loadPoseGlb(standModelUrl, standPose, false);
  loadPoseGlb(sitModelUrl, sitPose, true);

  return rig;
}

/**
 * Builds each island's unique centerpiece 3D landmark sculpture!
 */
export function createLandmark(
  style: LandmarkStyle,
  accentHex: string,
  nightLights: NightLightRef[],
  animatedItems: AnimatedItem[]
): THREE.Group {
  const g = new THREE.Group();
  const accentColor = new THREE.Color(accentHex);
  const woodMat = flatMat(0xb57c4b, 0.88);
  const creamMat = flatMat(0xf7f1e3, 0.82);
  const darkMat = flatMat(0x2d3542, 0.55, 0.25);

  if (style === 'hub') {
    // Two cozy market/expo pavilions framing a wide central boulevard straight to the North bridge!
    const makePavilion = (colorHex: number, posX: number, posZ: number, rotY: number) => {
      const p = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.82, 1.18), creamMat);
      base.position.y = 0.41;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.26), woodMat);
      counter.position.y = 0.85;
      p.add(base, counter);

      // 4 corner posts
      for (const sx of [-0.64, 0.64]) {
        for (const sz of [-0.47, 0.47]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), woodMat);
          post.position.set(sx, 1.35, sz);
          p.add(post);
        }
      }

      // Striped pyramid/gable roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.26, 0.76, 4), flatMat(colorHex, 0.78));
      roof.position.y = 2.16;
      roof.rotation.y = Math.PI / 4;
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 1.42), creamMat);
      roofTrim.position.y = 1.82;
      p.add(roof, roofTrim);

      // Warm lantern hanging inside pavilion
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xffbe55,
        emissiveIntensity: 0.25,
      });
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lanternMat);
      lantern.position.set(0, 1.55, 0.48);
      p.add(lantern);
      nightLights.push({
        bulbMaterial: lanternMat,
        baseEmissiveIntensity: 0.25,
        nightEmissiveIntensity: 2.2,
        nightLightIntensity: 0,
      });

      p.position.set(posX, 0, posZ);
      p.rotation.y = rotY;
      return p;
    };

    g.add(makePavilion(0xe36255, -2.15, -0.85, 0.28));
    g.add(makePavilion(0x3b9b90, 2.15, -0.85, -0.28));

    // Central compass stone plaza medallion (flat & walkable!)
    const medallion = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.32, 0.08, 6),
      flatMat(0xefe5d0, 0.9)
    );
    medallion.position.set(0, 0.04, 1.05);
    const innerStar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.52, 0.11, 6),
      flatMat(accentColor, 0.75)
    );
    innerStar.position.set(0, 0.055, 1.05);
    g.add(medallion, innerStar);

    // Floating golden crown crystal pillar placed neatly on the SW plaza flank so the North boulevard stays wide open!
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffb703,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.3,
      flatShading: true,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), gemMat);
    gem.position.set(-2.35, 2.55, 1.65);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.7, 6), creamMat);
    pillar.position.set(-2.35, 0.85, 1.65);
    g.add(pillar, gem);

    animatedItems.push({
      update: (t) => {
        gem.position.y = 2.55 + Math.sin(t * 2.2) * 0.16;
        gem.rotation.y = t * 1.1;
      },
    });
  } else if (style === 'arcade') {
    // Retro Arcade Machine + Floating Pixel Star + Gaming Stool
    const cabinet = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.3, 1.25), flatMat(0x3a2d6b, 0.55));
    body.position.y = 1.15;
    const marquee = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.42, 1.38), flatMat(accentColor, 0.45));
    marquee.position.set(0, 2.36, 0.05);

    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x38f2ff,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.92, 0.12), screenMat);
    screen.position.set(0, 1.52, 0.62);
    screen.rotation.x = -0.14;

    nightLights.push({
      bulbMaterial: screenMat,
      baseEmissiveIntensity: 0.65,
      nightEmissiveIntensity: 2.0,
      nightLightIntensity: 0,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 0.62), flatMat(0x251c48, 0.5));
    deck.position.set(0, 0.96, 0.78);

    // Joystick + colored buttons
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6), darkMat);
    stick.position.set(-0.36, 1.18, 0.84);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), flatMat(0xff4d6d, 0.35));
    knob.position.set(-0.36, 1.33, 0.84);
    const btn1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 8), flatMat(0x4cc9f0, 0.3));
    btn1.position.set(0.22, 1.1, 0.84);
    const btn2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 8), flatMat(0xf72585, 0.3));
    btn2.position.set(0.44, 1.1, 0.84);

    cabinet.add(body, marquee, screen, deck, stick, knob, btn1, btn2);
    cabinet.position.set(0, 0, -0.95);
    g.add(cabinet);

    // Floating spinning golden star above arcade
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffaa00,
      emissiveIntensity: 0.4,
      flatShading: true,
    });
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
    star.position.set(0, 3.25, -0.95);
    g.add(star);

    animatedItems.push({
      update: (t) => {
        star.position.y = 3.25 + Math.sin(t * 2.5) * 0.18;
        star.rotation.y = t * 1.4;
        star.rotation.x = Math.sin(t) * 0.25;
      },
    });
  } else if (style === 'christmas') {
    // Festive 3D Christmas Tree with glowing ornaments, spinning gold star, and gift boxes!
    const treeGroup = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.36, 0.7, 8),
      flatMat(0x7c4a2a, 0.9)
    );
    trunk.position.y = 0.35;
    const pineMat = flatMat(0x1f6f43, 0.85);
    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.35, 8), pineMat);
    tier1.position.y = 1.25;
    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.2, 8), flatMat(0x278550, 0.85));
    tier2.position.y = 2.05;
    const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.05, 8), flatMat(0x2e9a5d, 0.85));
    tier3.position.y = 2.82;
    treeGroup.add(trunk, tier1, tier2, tier3);

    // Twinkling colorful Christmas ornaments that glow warmly at night
    const ornamentCols = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xfb923c, 0xf43f5e, 0xfacc15];
    ornamentCols.forEach((col, i) => {
      const a = (i / ornamentCols.length) * Math.PI * 2;
      const ringR = i % 2 === 0 ? 0.96 : 0.68;
      const oy = i % 2 === 0 ? 1.18 : 1.98;
      const ornMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), ornMat);
      orb.position.set(Math.cos(a) * ringR, oy, Math.sin(a) * ringR);
      treeGroup.add(orb);
      nightLights.push({
        bulbMaterial: ornMat,
        baseEmissiveIntensity: 0.35,
        nightEmissiveIntensity: 2.0,
        nightLightIntensity: 0,
      });
    });

    // Spinning glowing gold star on top
    const topStarMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      flatShading: true,
    });
    const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), topStarMat);
    topStar.position.y = 3.55;
    treeGroup.add(topStar);
    nightLights.push({
      bulbMaterial: topStarMat,
      baseEmissiveIntensity: 0.55,
      nightEmissiveIntensity: 2.4,
      nightLightIntensity: 0,
    });

    treeGroup.position.set(0, 0, -1.0);
    g.add(treeGroup);

    // 3 cute wrapped Christmas gift boxes tucked neatly around the tree base
    const giftSpecs: [number, number, number, number, number][] = [
      [-0.95, 0.26, -0.25, 0xe11d48, 0xfde047],
      [0.92, 0.24, -0.2, 0x2563eb, 0xffffff],
      [0.14, 0.22, -0.02, 0x10b981, 0xf43f5e],
    ];
    for (const [gx, gy, gz, boxCol, ribCol] of giftSpecs) {
      const gift = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(gy * 2, gy * 2, gy * 2), flatMat(boxCol, 0.7));
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(gy * 2.08, gy * 2.06, 0.1), flatMat(ribCol, 0.5));
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, gy * 2.06, gy * 2.08), flatMat(ribCol, 0.5));
      gift.add(box, rib1, rib2);
      gift.position.set(gx, gy, gz);
      gift.rotation.y = gx * 0.4;
      g.add(gift);
    }

    animatedItems.push({
      update: (t) => {
        topStar.rotation.y = t * 1.6;
        topStar.position.y = 3.55 + Math.sin(t * 2.4) * 0.1;
      },
    });
  } else if (style === 'recycle') {
    // Rotating 3D Eco-Earth Globe + 3 Colorful Recycling Bins + Glowing Green Orbit Ring!
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.05, 0.55, 8),
      creamMat
    );
    plinth.position.set(0, 0.275, -1.05);
    g.add(plinth);

    const earthGroup = new THREE.Group();
    const ocean = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.92, 1),
      flatMat(0x0ea5e9, 0.48)
    );
    earthGroup.add(ocean);

    // Cute green continents around the Earth globe
    const landMat = flatMat(0x22c55e, 0.72);
    const landCoords: [number, number, number, number][] = [
      [0.62, 0.38, 0.46, 0.36],
      [-0.58, 0.25, 0.55, 0.4],
      [0.12, -0.52, 0.65, 0.32],
      [-0.35, -0.35, -0.68, 0.38],
      [0.52, 0.2, -0.62, 0.34],
    ];
    for (const [lx, ly, lz, lr] of landCoords) {
      const land = new THREE.Mesh(new THREE.DodecahedronGeometry(lr, 0), landMat);
      land.position.set(lx, ly, lz);
      earthGroup.add(land);
    }
    earthGroup.position.set(0, 1.88, -1.05);
    g.add(earthGroup);

    const ecoRingMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.5,
    });
    const ecoRing = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.06, 6, 20), ecoRingMat);
    ecoRing.position.set(0, 1.88, -1.05);
    ecoRing.rotation.x = 1.25;
    g.add(ecoRing);
    nightLights.push({
      bulbMaterial: ecoRingMat,
      baseEmissiveIntensity: 0.5,
      nightEmissiveIntensity: 2.1,
      nightLightIntensity: 0,
    });

    // 3 Recycling Bins tucked neatly around the Earth plinth
    const bins: [number, number, number][] = [
      [-0.98, -0.24, 0x2563eb],
      [0.98, -0.24, 0x16a34a],
      [0.0, 0.02, 0x64748b],
    ];
    for (const [bx, bz, col] of bins) {
      const bin = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.44), flatMat(col, 0.65));
      body.position.y = 0.36;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.5), flatMat(0xf8fafc, 0.6));
      lid.position.y = 0.76;
      bin.add(body, lid);
      bin.position.set(bx, 0, bz);
      g.add(bin);
    }

    animatedItems.push({
      update: (t) => {
        earthGroup.rotation.y = t * 0.65;
        earthGroup.position.y = 1.88 + Math.sin(t * 2.0) * 0.14;
        ecoRing.rotation.z = -t * 0.85;
      },
    });
  } else if (style === 'english') {
    // Stacked colorful ABC Learning Blocks + Open Storybook + Floating Gold Trophy Star!
    const blockSpecs: [number, number, number, number, number][] = [
      [-0.75, 0.45, -1.05, 0x3b82f6, 0.18],
      [0.45, 0.45, -1.15, 0xf59e0b, -0.22],
      [-0.18, 1.32, -1.1, 0x10b981, 0.08],
    ];
    for (const [bx, by, bz, col, rot] of blockSpecs) {
      const blk = new THREE.Group();
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.92), flatMat(col, 0.65));
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.96), creamMat);
      trim.position.y = 0.36;
      blk.add(cube, trim);
      blk.position.set(bx, by, bz);
      blk.rotation.y = rot;
      g.add(blk);
    }

    // Open Storybook desk neatly in front of blocks
    const bookBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.95), flatMat(0x2563eb, 0.7));
    bookBase.position.set(0.05, 0.12, -0.18);
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.86), creamMat);
    leftPage.position.set(-0.33, 0.22, -0.18);
    leftPage.rotation.z = 0.14;
    const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.86), creamMat);
    rightPage.position.set(0.43, 0.22, -0.18);
    rightPage.rotation.z = -0.14;
    g.add(bookBase, leftPage, rightPage);

    // Floating sparkling trophy gem above the blocks
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      flatShading: true,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), gemMat);
    gem.position.set(-0.18, 2.55, -1.1);
    g.add(gem);
    nightLights.push({
      bulbMaterial: gemMat,
      baseEmissiveIntensity: 0.45,
      nightEmissiveIntensity: 2.1,
      nightLightIntensity: 0,
    });

    animatedItems.push({
      update: (t) => {
        gem.position.y = 2.55 + Math.sin(t * 2.4) * 0.16;
        gem.rotation.y = t * 1.35;
      },
    });
  } else if (style === 'music') {
    // Suno AI Music Studio: Spinning Vinyl Turntable + Animated Glowing Equalizer Bars + Floating Note!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.42, 1.9), flatMat(0x1e293b, 0.55));
    deck.position.set(0, 0.21, -0.95);
    g.add(deck);

    // Spinning glossy vinyl record
    const vinylGroup = new THREE.Group();
    const record = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 0.08, 20),
      flatMat(0x0f172a, 0.3, 0.4)
    );
    const labelMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 0.5,
    });
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14), labelMat);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), flatMat(0x38bdf8, 0.4));
    marker.position.x = 0.46;
    vinylGroup.add(record, label, marker);
    vinylGroup.position.set(-0.35, 0.47, -0.95);
    g.add(vinylGroup);
    nightLights.push({
      bulbMaterial: labelMat,
      baseEmissiveIntensity: 0.5,
      nightEmissiveIntensity: 2.1,
      nightLightIntensity: 0,
    });

    // Tonearm
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6), flatMat(0xe2e8f0, 0.3, 0.6));
    arm.rotation.x = Math.PI / 2;
    arm.rotation.z = 0.32;
    arm.position.set(0.72, 0.58, -1.05);
    g.add(arm);

    // 5 Animated Glowing Equalizer Bars behind the turntable
    const eqColors = [0x38bdf8, 0x818cf8, 0xc084fc, 0xf472b6, 0xfbbf24];
    const eqBars: THREE.Mesh[] = [];
    eqColors.forEach((col, i) => {
      const bm = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.45,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.2, 0.24), bm);
      bar.position.set((i - 2) * 0.44, 0.9, -1.68);
      g.add(bar);
      eqBars.push(bar);
      nightLights.push({
        bulbMaterial: bm,
        baseEmissiveIntensity: 0.45,
        nightEmissiveIntensity: 1.9,
        nightLightIntensity: 0,
      });
    });

    // Floating 3D Musical Note sculpture
    const noteGroup = new THREE.Group();
    const noteMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.5,
    });
    const noteHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), noteMat);
    const noteStem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), noteMat);
    noteStem.position.set(0.2, 0.45, 0);
    const noteFlag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.1), noteMat);
    noteFlag.position.set(0.4, 0.85, 0);
    noteFlag.rotation.z = -0.25;
    noteGroup.add(noteHead, noteStem, noteFlag);
    noteGroup.position.set(0.1, 2.35, -0.95);
    g.add(noteGroup);

    animatedItems.push({
      update: (t) => {
        vinylGroup.rotation.y = -t * 1.8;
        eqBars.forEach((bar, i) => {
          const sy = 0.45 + Math.abs(Math.sin(t * 3.2 + i * 0.9)) * 1.05;
          bar.scale.y = sy;
          bar.position.y = 0.42 + sy * 0.55;
        });
        noteGroup.position.y = 2.35 + Math.sin(t * 2.2) * 0.18;
        noteGroup.rotation.y = Math.sin(t * 1.1) * 0.45;
      },
    });
  } else if (style === 'kodu') {
    // Hovering Kodu-style cute dome bot + colorful stepped terrain blocks + mini castle turret!
    const terrainBlocks = new THREE.Group();
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 1.4), flatMat(0x52b788, 0.85));
    b1.position.set(-1.1, 0.325, -1.1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.15, 1.0), flatMat(0x74c69d, 0.85));
    b2.position.set(-1.25, 0.575, -1.3);
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 1.45, 6), creamMat);
    turret.position.set(1.25, 0.725, -1.2);
    const turretRoof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.75, 6), flatMat(0xe76f51, 0.8));
    turretRoof.position.set(1.25, 1.82, -1.2);
    terrainBlocks.add(b1, b2, turret, turretRoof);
    g.add(terrainBlocks);

    // Cute hovering Kodu-inspired dome robot
    const koduBot = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
      flatMat(0x10b981, 0.45, 0.15)
    );
    dome.position.y = 0.25;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.6, 0.32, 12), creamMat);
    collar.position.y = 0.12;
    const hoverRingMat = new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 0.7,
    });
    const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 6, 14), hoverRingMat);
    hoverRing.rotation.x = Math.PI / 2;
    hoverRing.position.y = -0.18;

    nightLights.push({
      bulbMaterial: hoverRingMat,
      baseEmissiveIntensity: 0.6,
      nightEmissiveIntensity: 2.2,
      nightLightIntensity: 0,
    });

    // Big expressive Kodu eyes
    const eyeWhite = flatMat(0xffffff, 0.3);
    const pupilMat = flatMat(0x1e293b, 0.2);
    for (const ex of [-0.26, 0.26]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), eyeWhite);
      ew.position.set(ex, 0.45, 0.62);
      const ep = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pupilMat);
      ep.position.set(ex, 0.45, 0.78);
      koduBot.add(ew, ep);
    }

    // Little glowing energy apple floating nearby
    const apple = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), flatMat(0xff595e, 0.5));
    apple.position.set(0.95, 0.85, -0.2);
    g.add(apple);

    koduBot.position.set(0, 1.35, -0.85);
    g.add(koduBot);

    animatedItems.push({
      update: (t) => {
        koduBot.position.y = 1.35 + Math.sin(t * 2.4) * 0.2;
        koduBot.rotation.y = Math.sin(t * 0.9) * 0.28;
        apple.position.y = 0.85 + Math.cos(t * 2.8) * 0.12;
        apple.rotation.y = t * 1.5;
      },
    });
  } else if (style === 'lightbulb') {
    // Giant Idea Lightbulb + Stacked Colorful Books (inspired directly by screenshot #2!)
    const bulbGroup = new THREE.Group();
    const baseScrew = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.56, 0.65, 10),
      flatMat(0x8d99ae, 0.38, 0.55)
    );
    baseScrew.position.y = 0.325;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.64, 0.18, 10),
      flatMat(0x6c757d, 0.4, 0.5)
    );
    collar.position.y = 0.72;

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffc845,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.05,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), glassMat);
    globe.position.y = 1.75;

    const bulbPointLight = new THREE.PointLight(0xffd670, 0, 10, 1.6);
    bulbPointLight.position.set(0, 1.85, 0);
    bulbGroup.add(baseScrew, collar, globe, bulbPointLight);
    bulbGroup.position.set(0.35, 0, -1.05);
    g.add(bulbGroup);

    nightLights.push({
      bulbMaterial: glassMat,
      pointLight: bulbPointLight,
      baseEmissiveIntensity: 0.42,
      nightEmissiveIntensity: 1.9,
      nightLightIntensity: 3.4,
    });

    // Stacked colorful notebooks / spreadsheets beside the bulb
    const makeStack = (x: number, z: number, colors: number[]) => {
      const stack = new THREE.Group();
      colors.forEach((c, idx) => {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.72), flatMat(c, 0.75));
        book.position.y = 0.09 + idx * 0.19;
        book.rotation.y = (idx - 1) * 0.18;
        stack.add(book);
      });
      stack.position.set(x, 0, z);
      return stack;
    };
    g.add(makeStack(-1.25, -0.55, [0x60a5fa, 0xfde68a, 0x34d399]));
    g.add(makeStack(-0.95, 0.45, [0xfca5a5, 0xfffbeb]));

    animatedItems.push({
      update: (t) => {
        globe.scale.setScalar(1 + Math.sin(t * 2.0) * 0.025);
      },
    });
  } else if (style === 'gallery') {
    // Cozy Open-Air Exhibition Gallery Pavilion + Easel (for Google Sites!)
    const pavilion = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 1.9), flatMat(0xefe5d1, 0.9));
    floor.position.y = 0.08;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 0.22), creamMat);
    backWall.position.set(0, 1.0, -0.78);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 2.25), flatMat(accentColor, 0.75));
    roof.position.set(0, 2.05, 0);
    roof.rotation.x = -0.08;

    // Two sleek pillars
    for (const px of [-1.2, 1.2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), woodMat);
      pillar.position.set(px, 1.0, 0.76);
      pavilion.add(pillar);
    }

    // 3 Framed Website Showcase Artworks on the wall
    const artColors = [0xfda4af, 0x93c5fd, 0xfcd34d];
    artColors.forEach((col, i) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.86, 0.08), woodMat);
      frame.position.set((i - 1) * 0.82, 1.12, -0.64);
      const canvasMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.15,
        roughness: 0.5,
      });
      const art = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.1), canvasMat);
      art.position.set((i - 1) * 0.82, 1.12, -0.63);
      pavilion.add(frame, art);
      nightLights.push({
        bulbMaterial: canvasMat,
        baseEmissiveIntensity: 0.15,
        nightEmissiveIntensity: 0.9,
        nightLightIntensity: 0,
      });
    });

    pavilion.position.set(0, 0, -0.95);
    g.add(pavilion);
  } else if (style === 'maze') {
    // Mini 3D Glowing Labyrinth Sculpture + Floating Cyan Orb
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 2.4), flatMat(0x263142, 0.7));
    base.position.set(0, 0.12, -0.95);
    g.add(base);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.4,
      roughness: 0.35,
    });
    nightLights.push({
      bulbMaterial: wallMat,
      baseEmissiveIntensity: 0.4,
      nightEmissiveIntensity: 1.85,
      nightLightIntensity: 0,
    });

    const wallSpecs: [number, number, number, number][] = [
      [0, -2.0, 2.2, 0.18],
      [-1.02, -0.95, 0.18, 2.1],
      [1.02, -0.95, 0.18, 2.1],
      [-0.45, 0.1, 1.2, 0.18],
      [0.15, -1.38, 1.2, 0.18],
      [-0.38, -0.78, 0.18, 1.0],
      [0.45, -0.5, 0.9, 0.18],
    ];
    for (const [wx, wz, ww, wd] of wallSpecs) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.85, wd), wallMat);
      w.position.set(wx, 0.65, wz);
      g.add(w);
    }

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.65,
      flatShading: true,
    });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), orbMat);
    orb.position.set(0, 2.1, -0.95);
    g.add(orb);

    animatedItems.push({
      update: (t) => {
        orb.position.y = 2.1 + Math.sin(t * 2.6) * 0.22;
        orb.rotation.y = t * 1.2;
        orb.rotation.z = t * 0.6;
      },
    });
  } else {
    // Observatory / Tech Automation Tower (for GAS Study Notes / Custom AI Island)
    const tower = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 1.35, 10), creamMat);
    base.position.y = 0.675;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      flatMat(accentColor, 0.55)
    );
    dome.position.y = 1.35;

    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.45, 8), darkMat);
    scope.position.set(0, 2.05, 0.72);
    scope.rotation.x = Math.PI / 3;

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
    });
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.055, 6, 20), ringMat);
    orbitRing.position.y = 1.6;
    orbitRing.rotation.x = 1.15;

    nightLights.push({
      bulbMaterial: ringMat,
      baseEmissiveIntensity: 0.45,
      nightEmissiveIntensity: 2.0,
      nightLightIntensity: 0,
    });

    tower.add(base, dome, scope, orbitRing);
    tower.position.set(0, 0, -1.0);
    g.add(tower);

    animatedItems.push({
      update: (t) => {
        orbitRing.rotation.z = t * 0.7;
        orbitRing.rotation.y = Math.sin(t * 0.5) * 0.25;
      },
    });
  }

  enableShadows(g, true, true);
  return g;
}

/**
 * Builds a complete hexagonal floating island with layered cliff sides, trees, rocks,
 * warm streetlamp, themed landmark, and a friendly standing NPC!
 */
export function createHexIsland(
  node: IslandNode,
  nightLights: NightLightRef[],
  animatedItems: AnimatedItem[]
): { group: THREE.Group; clickTarget: THREE.Mesh; foamRing: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(node.x, 0, node.z);
  const rand = seededRandom(node.index * 917 + 42);

  const r = node.radius;

  // 1. Layered hexagonal island body (pastel grass top + sandy rim + terracotta cliff dipping into water)
  const grassColor = node.work.grassTint || '#dde8cb';
  const grassTop = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.96, r * 0.98, 0.24, 6),
    flatMat(grassColor, 0.9)
  );
  grassTop.position.y = ISLAND_TOP_Y - 0.12;
  grassTop.userData.islandIndex = node.index;

  const sandRim = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.0, r * 0.96, 0.34, 6),
    flatMat(0xebd4b2, 0.92)
  );
  sandRim.position.y = ISLAND_TOP_Y - 0.4;
  sandRim.userData.islandIndex = node.index;

  const cliffBase = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.95, r * 0.72, 1.15, 6),
    flatMat(0xc78f63, 0.94)
  );
  cliffBase.position.y = ISLAND_TOP_Y - 1.12;
  cliffBase.userData.islandIndex = node.index;

  // Subtle shoreline foam hex ring
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
  });
  const foamRing = new THREE.Mesh(new THREE.RingGeometry(r * 0.96, r * 1.14, 6), foamMat);
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.rotation.z = Math.PI / 6;
  foamRing.position.y = 0.03;

  group.add(grassTop, sandRim, cliffBase, foamRing);

  // 2. Landmark centerpiece oriented to face the walkway
  const landmark = createLandmark(
    node.work.landmark,
    node.work.accentColor,
    nightLights,
    animatedItems
  );
  landmark.position.y = ISLAND_TOP_Y;
  landmark.rotation.y = node.facingAngle;
  group.add(landmark);

  // 3. Decorative stepping stones leading to arrival plaza
  const stoneMat = flatMat(0xd6d2c4, 0.95);
  for (let s = 0; s < 3; s++) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 6), stoneMat);
    const localAngle = node.facingAngle;
    const dist = 1.05 + s * 0.65;
    stone.position.set(
      Math.sin(localAngle) * dist + (s % 2 === 0 ? 0.14 : -0.14),
      ISLAND_TOP_Y + 0.02,
      Math.cos(localAngle) * dist
    );
    group.add(stone);
  }

  // 4. Perimeter Trees (placed on the sides/back of the island and automatically kept clear of bridges!)
  const treeCount = node.isHub ? 5 : 4;
  const treePreference = node.work.treeStyle || 'mixed';
  for (let t = 0; t < treeCount; t++) {
    // Cluster trees along the outer-back arc relative to facingAngle
    const spread = Math.PI * 1.25;
    const baseAngle = node.facingAngle + Math.PI - spread / 2 + (t / Math.max(1, treeCount - 1)) * spread;
    const dist = r * (0.72 + rand() * 0.1);
    const tx = Math.sin(baseAngle) * dist;
    const tz = Math.cos(baseAngle) * dist;

    // Skip any tree too close to a connected bridge entrance so paths stay spacious!
    const worldTx = node.x + tx;
    const worldTz = node.z + tz;
    const nearBridge = node.bridgeAnchors.some((b) => Math.hypot(worldTx - b.x, worldTz - b.z) < 1.9);
    if (nearBridge) continue;

    let style: 'pine' | 'round' | 'sakura';
    if (treePreference === 'mixed') {
      const styles: ('pine' | 'round' | 'sakura')[] = ['pine', 'round', 'sakura'];
      style = styles[t % 3];
    } else {
      style = treePreference;
    }

    const tree = createTree(style, 0.72 + rand() * 0.34, rand);
    tree.position.set(tx, ISLAND_TOP_Y, tz);
    tree.rotation.y = rand() * Math.PI * 2;
    group.add(tree);
  }

  // 5. Cute pebbles & flowers near trees
  const flowerColors = [0xff8fab, 0xffd166, 0xffffff, 0x90e0ef];
  for (let f = 0; f < 5; f++) {
    const fa = rand() * Math.PI * 2;
    const fd = r * (0.48 + rand() * 0.3);
    const fx = Math.sin(fa) * fd;
    const fz = Math.cos(fa) * fd;
    const flower = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.11, 0),
      flatMat(flowerColors[Math.floor(rand() * flowerColors.length)], 0.8)
    );
    flower.position.set(fx, ISLAND_TOP_Y + 0.09, fz);
    group.add(flower);
  }

  // 6. Vintage Streetlamp (positioned cleanly on bridge-free flank from layout single-source-of-truth!)
  const lamp = createStreetLamp(nightLights, true);
  lamp.position.set(node.lampX - node.x, ISLAND_TOP_Y, node.lampZ - node.z);
  group.add(lamp);

  // 7. Friendly Island Guide NPC standing neatly on the bridge-free side flank beside the landmark!
  const npcShirtColors = [0xf59e0b, 0x8b5cf6, 0x10b981, 0x3b82f6, 0xf43f5e, 0x06b6d4, 0xea580c];
  const npc = createChibiCharacter({
    shirtColor: npcShirtColors[node.index % npcShirtColors.length],
    pantsColor: 0x334155,
    hairColor: node.index % 2 === 0 ? 0x3b2f2f : 0x5c4033,
    hasBackpack: false,
  });
  npc.group.position.set(node.npcX - node.x, ISLAND_TOP_Y, node.npcZ - node.z);
  npc.group.rotation.y = node.npcFacing;
  npc.group.scale.setScalar(0.86);
  group.add(npc.group);

  animatedItems.push({
    update: (t) => {
      // Friendly idle breathing & gentle hand wave
      npc.bodyGroup.position.y = Math.sin(t * 2.2 + node.index) * 0.03;
      npc.rightArm.rotation.z = -0.35 + Math.sin(t * 3.1 + node.index) * 0.25;
      npc.rightArm.rotation.x = -0.4;
    },
  });

  enableShadows(grassTop, false, true);
  enableShadows(sandRim, true, true);
  enableShadows(cliffBase, true, true);

  // Invisible generous click target dome over island so clicking anywhere on the island is super responsive
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.98, r * 0.98, 2.2, 6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = ISLAND_TOP_Y + 0.9;
  hitMesh.userData.islandIndex = node.index;
  group.add(hitMesh);

  return { group, clickTarget: hitMesh, foamRing };
}

/**
 * Builds an arched cedar wooden footbridge with planks, side beams, and railing posts.
 */
export function createArchedBridge(bridge: BridgeLink): THREE.Group {
  const g = new THREE.Group();
  const plankMat = flatMat(0xc48b5a, 0.88);
  const plankAltMat = flatMat(0xb57b4a, 0.9);
  const postMat = flatMat(0x8c5a34, 0.92);
  const railMat = flatMat(0xa46c40, 0.88);

  const plankCount = Math.max(10, Math.round(bridge.length * 2.1));
  const dx = bridge.endX - bridge.startX;
  const dz = bridge.endZ - bridge.startZ;
  const ux = dx / bridge.length;
  const uz = dz / bridge.length;
  // Perpendicular vector
  const px = -uz;
  const pz = ux;

  // Individual wooden planks following the parabolic arch
  for (let i = 0; i <= plankCount; i++) {
    const t = i / plankCount;
    const x = bridge.startX + dx * t;
    const z = bridge.startZ + dz * t;
    const y = getBridgeY(t, bridge.archHeight);

    // Slope tangent for plank pitch
    const dyDt = 4 * bridge.archHeight * (1 - 2 * t);
    const pitch = Math.atan2(dyDt, bridge.length);

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(bridge.width, 0.13, (bridge.length / plankCount) * 0.86),
      i % 2 === 0 ? plankMat : plankAltMat
    );
    plank.position.set(x, y - 0.05, z);
    plank.rotation.order = 'YXZ';
    plank.rotation.y = bridge.angle;
    plank.rotation.x = -pitch;
    g.add(plank);
  }

  // Railing posts and connecting handrail bars on both sides
  const postCount = 5;
  const halfW = bridge.width * 0.47;
  for (const side of [-1, 1]) {
    const postTops: THREE.Vector3[] = [];
    for (let i = 0; i <= postCount; i++) {
      const t = i / postCount;
      const x = bridge.startX + dx * t + px * halfW * side;
      const z = bridge.startZ + dz * t + pz * halfW * side;
      const y = getBridgeY(t, bridge.archHeight);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), postMat);
      post.position.set(x, y + 0.3, z);
      g.add(post);
      postTops.push(new THREE.Vector3(x, y + 0.62, z));

      // Support pillar dipping into water at middle posts
      if (i === 1 || i === postCount - 1) {
        const support = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, y + 0.9, 6), postMat);
        support.position.set(x, (y - 0.9) / 2, z);
        g.add(support);
      }
    }

    // Handrail segments connecting posts
    for (let i = 0; i < postTops.length - 1; i++) {
      const a = postTops[i];
      const b = postTops[i + 1];
      const segLen = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, segLen), railMat);
      rail.position.copy(mid);
      rail.lookAt(b);
      g.add(rail);
    }
  }

  enableShadows(g, true, true);
  return g;
}

/**
 * Adds tiny floating outer hex islets, gently sailing sailboats, and bobbing lifebuoys
 * to bring the surrounding pastel ocean to life!
 */
export function createOceanDecorations(
  ringRadius: number,
  animatedItems: AnimatedItem[]
): THREE.Group {
  const group = new THREE.Group();
  const rand = seededRandom(2026);

  // 8 tiny decorative floating hex islets around the perimeter
  const isletCount = 8;
  for (let i = 0; i < isletCount; i++) {
    const angle = (i / isletCount) * Math.PI * 2 + 0.38;
    const dist = ringRadius + 7.2 + rand() * 5.5;
    const r = 1.15 + rand() * 0.9;

    const islet = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.95, r, 0.2, 6),
      flatMat(i % 3 === 0 ? 0xe7d6b5 : 0xd9e5c6, 0.92)
    );
    top.position.y = 0.25;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 0.65, 0.7, 6),
      flatMat(0xc48f65, 0.94)
    );
    base.position.y = -0.2;
    islet.add(top, base);

    if (i % 2 === 0) {
      const miniTree = createTree(i % 4 === 0 ? 'sakura' : 'pine', 0.55 + rand() * 0.25, rand);
      miniTree.position.set(0, 0.34, 0);
      islet.add(miniTree);
    } else {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), flatMat(0xb0b8c0, 0.9));
      rock.position.set(0.15, 0.48, -0.1);
      islet.add(rock);
    }

    islet.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    islet.rotation.y = rand() * Math.PI;
    enableShadows(islet, true, true);
    group.add(islet);
  }

  // 3 charming sailboats cruising gently around the archipelago!
  for (let b = 0; b < 3; b++) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 1.25), flatMat(0x9a5b32, 0.85));
    hull.position.y = 0.1;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 5), flatMat(0x6c4328, 0.9));
    mast.position.y = 0.68;
    const sailColors = [0xffffff, 0xffedd5, 0xe0f2fe];
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 0.92, 3),
      flatMat(sailColors[b % sailColors.length], 0.75)
    );
    sail.position.set(0, 0.78, 0.12);
    sail.scale.set(0.15, 1, 1);
    boat.add(hull, mast, sail);
    enableShadows(boat, true, false);
    group.add(boat);

    const orbitR = ringRadius + 5.6 + b * 2.4;
    const speed = (b % 2 === 0 ? 1 : -1) * (0.045 + b * 0.012);
    const startAngle = b * 2.1;

    animatedItems.push({
      update: (t) => {
        const a = startAngle + t * speed;
        boat.position.set(Math.cos(a) * orbitR, Math.sin(t * 2.0 + b) * 0.05, Math.sin(a) * orbitR);
        boat.rotation.y = -a + (speed > 0 ? 0 : Math.PI);
        boat.rotation.z = Math.sin(t * 1.8 + b) * 0.06;
      },
    });
  }

  // 3 cute floating orange-white lifebuoys
  for (let l = 0; l < 3; l++) {
    const a = l * 2.2 + 0.9;
    const d = ringRadius + 5.0 + l * 1.4;
    const buoy = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.12, 8, 12),
      flatMat(l % 2 === 0 ? 0xf97316 : 0xf43f5e, 0.7)
    );
    buoy.rotation.x = Math.PI / 2;
    buoy.position.set(Math.cos(a) * d, 0.04, Math.sin(a) * d);
    group.add(buoy);

    animatedItems.push({
      update: (t) => {
        buoy.position.y = 0.04 + Math.sin(t * 2.3 + l) * 0.04;
      },
    });
  }

  return group;
}
