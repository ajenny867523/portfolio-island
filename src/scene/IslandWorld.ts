import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { IslandWork } from '../types/island';
import {
  AnimatedItem,
  ChibiRig,
  createArchedBridge,
  createCustomPochaccoRig,
  createHexIsland,
  createOceanDecorations,
  NightLightRef,
} from './landmarks';
import {
  ArchipelagoLayout,
  buildArchipelagoLayout,
  computePathToIsland,
  findNearestIslandIndex,
  ISLAND_TOP_Y,
  sampleWalkableSurface,
  Waypoint,
} from './layout';

export type CameraMode = 'overview' | 'follow';
export type TimeOfDay = 'day' | 'sunset' | 'night';

export interface LabelProjection {
  index: number;
  x: number;
  y: number;
  visible: boolean;
}

export interface IslandWorldCallbacks {
  onActiveIslandChange: (index: number) => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onIslandClick: (index: number, isAlreadyHere: boolean) => void;
  onArriveIsland: (index: number) => void;
  onUpdateLabels: (projections: LabelProjection[]) => void;
}

export class IslandWorld {
  private container: HTMLElement;
  private callbacks: IslandWorldCallbacks;
  public layout: ArchipelagoLayout;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private islandHitTargets: THREE.Mesh[] = [];
  private foamRings: THREE.Mesh[] = [];
  private nightLights: NightLightRef[] = [];
  private animatedItems: AnimatedItem[] = [];
  private fireflies!: THREE.Points;
  private fireflyMat!: THREE.PointsMaterial;

  // Lighting & atmosphere (Sunny Day / Golden Sunset / Starry Night)
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private waterMesh!: THREE.Mesh;
  private waterMat!: THREE.MeshStandardMaterial;

  private readonly moodPresets: Record<
    TimeOfDay,
    {
      sky: THREE.Color;
      water: THREE.Color;
      sun: THREE.Color;
      sunIntensity: number;
      hemiIntensity: number;
      lampFactor: number;
      fireflyFactor: number;
      sunPos: THREE.Vector3;
    }
  > = {
    day: {
      sky: new THREE.Color(0xcceeff),
      water: new THREE.Color(0x88cde3),
      sun: new THREE.Color(0xfff9eb),
      sunIntensity: 1.55,
      hemiIntensity: 1.08,
      lampFactor: 0,
      fireflyFactor: 0,
      sunPos: new THREE.Vector3(22, 36, 20),
    },
    sunset: {
      sky: new THREE.Color(0xf4b692),
      water: new THREE.Color(0xd9967e),
      sun: new THREE.Color(0xffa96b),
      sunIntensity: 1.35,
      hemiIntensity: 0.78,
      lampFactor: 0.55,
      fireflyFactor: 0.25,
      sunPos: new THREE.Vector3(-28, 16, 22),
    },
    night: {
      sky: new THREE.Color(0x131d33),
      water: new THREE.Color(0x182945),
      sun: new THREE.Color(0x8fb2f8),
      sunIntensity: 0.55,
      hemiIntensity: 0.36,
      lampFactor: 1,
      fireflyFactor: 1,
      sunPos: new THREE.Vector3(-18, 28, -16),
    },
  };

  private targetMood: TimeOfDay = 'day';
  private curSky = new THREE.Color(0xcceeff);
  private curWater = new THREE.Color(0x88cde3);
  private curSun = new THREE.Color(0xfff9eb);
  private curSunPos = new THREE.Vector3(22, 36, 20);
  private curLampFactor = 0;
  private curFireflyFactor = 0;

  // Player character state
  private player!: ChibiRig;
  private playerPos = new THREE.Vector3();
  private playerYaw = 0;
  private walkCycle = 0;
  private idleSeconds = 1.0;
  private isSittingPose = true;
  private poseBounceTimer = 0;
  private poseBounceDir: 'sit' | 'stand' = 'sit';
  private waypoints: Waypoint[] = [];
  private walkTargetIslandIndex: number | null = null;
  private currentIslandIndex = 0;
  private targetBeacon!: THREE.Mesh;

  // Camera state
  private cameraMode: CameraMode = 'overview';
  private desiredTarget = new THREE.Vector3(0, 0.8, 3.2);
  private desiredOffset = new THREE.Vector3(0, 32, 36);
  private isTransitioningCamera = false;
  private cameraLerpProgress = 0;
  private followOffset = new THREE.Vector3(9.5, 11.5, 11.5);
  private overviewOffset = new THREE.Vector3(0, 32, 36);
  private overviewTarget = new THREE.Vector3(0, 0.8, 3.2);

  // Keyboard input state
  private keys = new Set<string>();
  private modalOpen = false;

  // Lifecycle
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private labelAnchors: THREE.Vector3[] = [];
  private tempVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    works: IslandWork[],
    callbacks: IslandWorldCallbacks,
    initialMood: TimeOfDay = 'day'
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.layout = buildArchipelagoLayout(works);
    this.targetMood = initialMood;

    // Initialize colors directly to the visitor's current real-world time of day (no startup flash!)
    const initPreset = this.moodPresets[initialMood];
    this.curSky.copy(initPreset.sky);
    this.curWater.copy(initPreset.water);
    this.curSun.copy(initPreset.sun);
    this.curSunPos.copy(initPreset.sunPos);
    this.curLampFactor = initPreset.lampFactor;
    this.curFireflyFactor = initPreset.fireflyFactor;

    // Adjust overview camera distance automatically for island count AND portrait phone screens!
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.updateOverviewFraming(width, height);

    this.scene = new THREE.Scene();
    this.scene.background = this.curSky.clone();
    this.scene.fog = new THREE.FogExp2(this.curSky.getHex(), 0.0068);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 260);
    this.camera.position.copy(this.overviewTarget).add(this.overviewOffset);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    const scaleFactor = Math.max(1, this.layout.ringRadius / 15.2);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2.22;
    this.controls.minPolarAngle = 0.28;
    this.controls.minDistance = 8.5;
    this.controls.maxDistance = 115 * scaleFactor;
    this.controls.target.copy(this.overviewTarget);

    // Cancel automatic camera glide if user manually drags/zooms
    this.controls.addEventListener('start', () => {
      this.isTransitioningCamera = false;
    });

    this.setupLights();
    this.setupWater();
    this.setupArchipelago();
    this.setupPlayer();
    this.setupFireflies();
    this.bindEvents();
    this.animate();
  }

  private setupLights() {
    const p = this.moodPresets[this.targetMood];
    this.hemiLight = new THREE.HemisphereLight(0xf6fbff, 0x8ea885, p.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(this.curSun, p.sunIntensity);
    this.dirLight.position.copy(this.curSunPos);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    const d = Math.max(30, this.layout.ringRadius + 14);
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 95;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
  }

  private setupWater() {
    const waterGeo = new THREE.PlaneGeometry(260, 260, 36, 36);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshStandardMaterial({
      color: this.curWater,
      roughness: 0.32,
      metalness: 0.08,
      flatShading: true,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.y = 0;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);
  }

  private setupArchipelago() {
    // 1. Islands
    for (const node of this.layout.nodes) {
      const { group, clickTarget, foamRing } = createHexIsland(
        node,
        this.nightLights,
        this.animatedItems
      );
      this.scene.add(group);
      this.islandHitTargets.push(clickTarget);
      this.foamRings.push(foamRing);

      // Anchor floating pill cleanly ABOVE each landmark so the 3D sculpture is NEVER obstructed from any rotation angle!
      const labelHeight = node.isHub ? 3.85 : 4.55;
      this.labelAnchors.push(
        new THREE.Vector3(node.x, ISLAND_TOP_Y + labelHeight, node.z)
      );
    }

    // 2. Arched Wooden Bridges
    for (const bridge of this.layout.bridges) {
      const bridgeMesh = createArchedBridge(bridge);
      this.scene.add(bridgeMesh);
    }

    // 3. Surrounding ocean islets, sailboats, and lifebuoys
    const oceanDecor = createOceanDecorations(this.layout.ringRadius, this.animatedItems);
    this.scene.add(oceanDecor);

    // 4. Glowing destination beacon ring
    const beaconGeo = new THREE.RingGeometry(0.42, 0.62, 24);
    beaconGeo.rotateX(-Math.PI / 2);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
    });
    this.targetBeacon = new THREE.Mesh(beaconGeo, beaconMat);
    this.targetBeacon.position.y = ISLAND_TOP_Y + 0.04;
    this.scene.add(this.targetBeacon);
  }

  private setupPlayer() {
    // Load the user's dual-pose Blender-crafted 3D Pochacco (.glb): standing walk + sitting idle!
    this.player = createCustomPochaccoRig(
      './models/pochacco-stand.glb',
      './models/pochacco-sit.glb'
    );
    const hub = this.layout.nodes[0];
    this.playerPos.set(hub ? hub.arrivalX : 0, ISLAND_TOP_Y, hub ? hub.arrivalZ : 1.5);
    this.player.group.position.copy(this.playerPos);
    this.scene.add(this.player.group);
  }

  private setupFireflies() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const spread = this.layout.ringRadius + 9;
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spread * 2;
      positions[i * 3 + 1] = 1.6 + Math.random() * 5.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: 0xffe58f,
      size: 0.28,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(geo, this.fireflyMat);
    this.scene.add(this.fireflies);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
  }

  private updateOverviewFraming(width: number, height: number) {
    const scaleFactor = Math.max(1, this.layout.ringRadius / 15.2);
    const aspect = width / Math.max(1, height);
    // Pull back gracefully on portrait smartphones / narrow tablets so all outer islands & labels stay inside frame
    const portraitBoost = aspect < 1.1 ? Math.min(2.05, 1.24 / Math.max(0.46, aspect)) : 1;
    this.overviewOffset.set(
      0,
      36.5 * scaleFactor * portraitBoost,
      40.5 * scaleFactor * portraitBoost
    );
    this.overviewTarget.set(0, 0.8, (aspect < 0.8 ? 4.2 : 6.2) * scaleFactor);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.updateOverviewFraming(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.modalOpen) return;
    const key = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      this.keys.add(key);
      // Cancel auto-walk immediately for responsive manual exploration
      if (this.waypoints.length > 0) {
        this.waypoints = [];
        this.walkTargetIslandIndex = null;
      }
      if (this.cameraMode === 'overview') {
        this.setCameraMode('follow');
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.islandHitTargets, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    // Ignore drag gestures
    if (moveDist > 7) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.islandHitTargets, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.islandIndex as number;
      if (typeof idx === 'number') {
        const isAlreadyHere = idx === this.currentIslandIndex && this.waypoints.length === 0;
        this.callbacks.onIslandClick(idx, isAlreadyHere);
      }
    }
  };

  // === Public API for React UI ===

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
    }
  }

  public setTimeOfDay(mood: TimeOfDay) {
    this.targetMood = mood;
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    this.isTransitioningCamera = true;
    this.cameraLerpProgress = 0;
    if (mode === 'overview') {
      this.desiredTarget.copy(this.overviewTarget);
      this.desiredOffset.copy(this.overviewOffset);
    } else {
      this.desiredTarget.set(this.playerPos.x, this.playerPos.y + 0.8, this.playerPos.z);
      this.desiredOffset.copy(this.followOffset);
    }
    this.callbacks.onCameraModeChange(mode);
  }

  public walkToIsland(targetIndex: number) {
    if (targetIndex < 0 || targetIndex >= this.layout.nodes.length) return;
    const path = computePathToIsland(
      this.layout,
      this.playerPos.x,
      this.playerPos.z,
      targetIndex
    );
    this.waypoints = path;
    this.walkTargetIslandIndex = targetIndex;

    const dest = this.layout.nodes[targetIndex];
    this.targetBeacon.position.set(dest.arrivalX, ISLAND_TOP_Y + 0.05, dest.arrivalZ);

    // Smoothly zoom in to follow character on their cozy bridge stroll!
    if (this.cameraMode === 'overview') {
      this.setCameraMode('follow');
    }
  }

  public getCurrentIslandIndex(): number {
    return this.currentIslandIndex;
  }

  // === Main Animation Loop ===

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.updateNightTransition(dt, elapsed);
    this.updateMovement(dt, elapsed);
    this.updateCamera(dt);
    this.updateEnvironmentAnimations(elapsed, dt);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.projectLabels();
  };

  private updateNightTransition(dt: number, elapsed: number) {
    const preset = this.moodPresets[this.targetMood];
    const speed = Math.min(1, dt * 3.4);

    this.curSky.lerp(preset.sky, speed);
    this.curWater.lerp(preset.water, speed);
    this.curSun.lerp(preset.sun, speed);
    this.curSunPos.lerp(preset.sunPos, speed);
    this.curLampFactor = THREE.MathUtils.lerp(this.curLampFactor, preset.lampFactor, speed);
    this.curFireflyFactor = THREE.MathUtils.lerp(this.curFireflyFactor, preset.fireflyFactor, speed);

    (this.scene.background as THREE.Color).copy(this.curSky);
    (this.scene.fog as THREE.FogExp2).color.copy(this.curSky);
    this.waterMat.color.copy(this.curWater);
    this.dirLight.color.copy(this.curSun);
    this.dirLight.position.copy(this.curSunPos);
    this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, preset.sunIntensity, speed);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, preset.hemiIntensity, speed);

    for (const ref of this.nightLights) {
      ref.bulbMaterial.emissiveIntensity = THREE.MathUtils.lerp(
        ref.baseEmissiveIntensity,
        ref.nightEmissiveIntensity,
        this.curLampFactor
      );
      if (ref.haloMaterial) {
        ref.haloMaterial.opacity = this.curLampFactor * 0.28;
      }
      if (ref.pointLight) {
        ref.pointLight.intensity = ref.nightLightIntensity * this.curLampFactor;
      }
    }

    // Gentle firefly shimmer at sunset/night
    this.fireflyMat.opacity = this.curFireflyFactor * (0.65 + Math.sin(elapsed * 2.2) * 0.25);
    if (this.curFireflyFactor > 0.02) {
      this.fireflies.rotation.y = elapsed * 0.03;
      this.fireflies.position.y = Math.sin(elapsed * 0.9) * 0.35;
    }
  }

  private updateMovement(dt: number, elapsed: number) {
    let isMoving = false;
    let moveAngle = this.playerYaw;

    // 1. Manual WASD / Arrow Keys
    const moveForward =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
    const moveRight =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);

    if (moveForward !== 0 || moveRight !== 0) {
      // Derive camera-relative horizontal basis vectors
      const camForward = new THREE.Vector3();
      this.camera.getWorldDirection(camForward);
      camForward.y = 0;
      if (camForward.lengthSq() < 0.0001) camForward.set(0, 0, -1);
      camForward.normalize();

      const camRight = new THREE.Vector3(-camForward.z, 0, camForward.x);
      const moveDir = new THREE.Vector3()
        .addScaledVector(camForward, moveForward)
        .addScaledVector(camRight, moveRight)
        .normalize();

      const speed = 7.4;
      const stepX = moveDir.x * speed * dt;
      const stepZ = moveDir.z * speed * dt;

      const candX = this.playerPos.x + stepX;
      const candZ = this.playerPos.z + stepZ;

      // Try full step, then axis-sliding along edges so walking near hex rims & bridge rails feels silky
      let sample = sampleWalkableSurface(this.layout, candX, candZ);
      let nextX = candX;
      let nextZ = candZ;
      if (!sample.walkable) {
        const slideX = sampleWalkableSurface(this.layout, candX, this.playerPos.z);
        const slideZ = sampleWalkableSurface(this.layout, this.playerPos.x, candZ);
        if (slideX.walkable) {
          sample = slideX;
          nextX = candX;
          nextZ = this.playerPos.z;
        } else if (slideZ.walkable) {
          sample = slideZ;
          nextX = this.playerPos.x;
          nextZ = candZ;
        }
      }

      if (sample.walkable) {
        this.playerPos.x = nextX;
        this.playerPos.z = nextZ;
        this.playerPos.y = THREE.MathUtils.lerp(this.playerPos.y, sample.y, Math.min(1, dt * 16));
        moveAngle = Math.atan2(moveDir.x, moveDir.z);
        isMoving = true;

        if (sample.islandIndex !== null && sample.islandIndex !== this.currentIslandIndex) {
          this.currentIslandIndex = sample.islandIndex;
          this.callbacks.onActiveIslandChange(sample.islandIndex);
        }
      }
    } else if (this.waypoints.length > 0) {
      // 2. Auto-walk along bridge waypoints
      const wp = this.waypoints[0];
      const dx = wp.x - this.playerPos.x;
      const dz = wp.z - this.playerPos.z;
      const horizDist = Math.hypot(dx, dz);
      const speed = 8.4;
      const step = speed * dt;

      if (horizDist <= step + 0.08) {
        this.playerPos.set(wp.x, wp.y, wp.z);
        if (wp.islandIndex !== null && wp.islandIndex !== this.currentIslandIndex) {
          this.currentIslandIndex = wp.islandIndex;
          this.callbacks.onActiveIslandChange(wp.islandIndex);
        }
        this.waypoints.shift();

        // Check if arrived at final destination
        if (this.waypoints.length === 0 && this.walkTargetIslandIndex !== null) {
          const arrivedIdx = this.walkTargetIslandIndex;
          this.walkTargetIslandIndex = null;
          this.currentIslandIndex = arrivedIdx;
          this.callbacks.onActiveIslandChange(arrivedIdx);
          this.callbacks.onArriveIsland(arrivedIdx);
        }
      } else {
        const ratio = step / horizDist;
        this.playerPos.x += dx * ratio;
        this.playerPos.z += dz * ratio;
        this.playerPos.y = THREE.MathUtils.lerp(this.playerPos.y, wp.y, Math.min(1, dt * 12));
        moveAngle = Math.atan2(dx, dz);
        isMoving = true;
      }

      // Track current island while traversing
      const nearest = findNearestIslandIndex(this.layout, this.playerPos.x, this.playerPos.z);
      const nearestNode = this.layout.nodes[nearest];
      if (
        nearest !== this.currentIslandIndex &&
        Math.hypot(this.playerPos.x - nearestNode.x, this.playerPos.z - nearestNode.z) <
          nearestNode.radius * 0.92
      ) {
        this.currentIslandIndex = nearest;
        this.callbacks.onActiveIslandChange(nearest);
      }
    }

    // Update destination beacon visibility
    const beaconMat = this.targetBeacon.material as THREE.MeshBasicMaterial;
    if (this.waypoints.length > 0) {
      beaconMat.opacity = 0.55 + Math.sin(elapsed * 6) * 0.25;
      const pulse = 1 + Math.sin(elapsed * 5) * 0.14;
      this.targetBeacon.scale.setScalar(pulse);
    } else {
      beaconMat.opacity = THREE.MathUtils.lerp(beaconMat.opacity, 0, Math.min(1, dt * 8));
    }

    // Smooth character rotation, dual-pose (Standing Walk <-> Sitting Idle) & lively animations!
    const standPose = this.player.standPose;
    const sitPose = this.player.sitPose;

    if (isMoving) {
      let diff = moveAngle - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);

      this.idleSeconds = 0;
      if (this.isSittingPose) {
        this.isSittingPose = false;
        this.poseBounceTimer = 0.28;
        this.poseBounceDir = 'stand';
      }

      if (standPose && sitPose) {
        standPose.container.visible = standPose.loaded || !sitPose.loaded;
        sitPose.container.visible = !standPose.container.visible;
      }

      this.walkCycle += dt * 13;
      const swing = Math.sin(this.walkCycle);
      const legAmp = 0.62;
      const armAmp = 0.52;
      this.player.leftLeg.rotation.x = swing * legAmp;
      this.player.rightLeg.rotation.x = -swing * legAmp;
      this.player.leftArm.rotation.x = -swing * armAmp;
      this.player.rightArm.rotation.x = swing * armAmp;
      this.player.bodyGroup.position.y = Math.abs(Math.cos(this.walkCycle)) * 0.16;
      this.player.bodyGroup.rotation.z = swing * 0.075;

      // Cute floppy ear bounce & happy tail wag while trotting!
      if (this.player.leftEar && this.player.rightEar) {
        const earBounce = Math.abs(Math.sin(this.walkCycle)) * 0.26;
        this.player.leftEar.rotation.z = earBounce;
        this.player.rightEar.rotation.z = -earBounce;
      }
      if (this.player.tail) {
        this.player.tail.rotation.y = Math.sin(elapsed * 16) * 0.58;
      }
    } else {
      this.idleSeconds += dt;
      const wantSit = this.idleSeconds >= 0.45 && Boolean(sitPose?.loaded);

      if (wantSit && !this.isSittingPose) {
        this.isSittingPose = true;
        this.poseBounceTimer = 0.32;
        this.poseBounceDir = 'sit';
      }

      if (standPose && sitPose) {
        const showSit = this.isSittingPose && sitPose.loaded;
        sitPose.container.visible = showSit;
        standPose.container.visible = !showSit;
      }

      if (this.isSittingPose && sitPose && sitPose.loaded) {
        // Adorable animated sitting idle: cozy breathing, gentle sway, playful paw kicks, ear perk & tail wag!
        this.player.bodyGroup.position.y = THREE.MathUtils.lerp(
          this.player.bodyGroup.position.y,
          0,
          Math.min(1, dt * 12)
        );
        const cozySway = Math.sin(elapsed * 1.45) * 0.032;
        this.player.bodyGroup.rotation.z = THREE.MathUtils.lerp(
          this.player.bodyGroup.rotation.z,
          cozySway,
          Math.min(1, dt * 8)
        );

        // Gentle breathing chest rise/fall on the sitting container
        const breath = Math.sin(elapsed * 2.6) * 0.024;
        sitPose.container.scale.set(1 - breath * 0.45, 1 + breath, 1 - breath * 0.45);

        // Playful alternating tiny paw kicks so his cute paw pads wiggle while resting!
        const pawKick = Math.sin(elapsed * 3.1) * 0.13;
        sitPose.leftLeg.rotation.x = pawKick;
        sitPose.rightLeg.rotation.x = -pawKick;

        // Soft happy arm bob
        const armBob = Math.sin(elapsed * 2.5) * 0.08;
        sitPose.leftArm.rotation.x = armBob;
        sitPose.rightArm.rotation.x = -armBob;

        // Floppy ears gentle sway + periodic cute ear perk!
        const earPerk = Math.pow(Math.max(0, Math.sin(elapsed * 0.95)), 8) * 0.18;
        const earIdle = Math.sin(elapsed * 2.3) * 0.065 + earPerk;
        sitPose.leftEar.rotation.z = earIdle;
        sitPose.rightEar.rotation.z = -earIdle;

        // Happy puppy tail wag
        sitPose.tail.rotation.y = Math.sin(elapsed * 6.4) * 0.4;
      } else {
        // Brief standing settle right after stopping before sitting down
        this.player.leftLeg.rotation.x = THREE.MathUtils.lerp(this.player.leftLeg.rotation.x, 0, dt * 12);
        this.player.rightLeg.rotation.x = THREE.MathUtils.lerp(this.player.rightLeg.rotation.x, 0, dt * 12);
        this.player.leftArm.rotation.x = THREE.MathUtils.lerp(this.player.leftArm.rotation.x, 0, dt * 12);
        this.player.rightArm.rotation.x = THREE.MathUtils.lerp(this.player.rightArm.rotation.x, 0, dt * 12);
        this.player.bodyGroup.position.y = THREE.MathUtils.lerp(
          this.player.bodyGroup.position.y,
          Math.sin(elapsed * 2.4) * 0.025,
          dt * 10
        );
        this.player.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.player.bodyGroup.rotation.z, 0, dt * 10);
        if (this.player.leftEar && this.player.rightEar) {
          const idleEar = Math.sin(elapsed * 2.6) * 0.05;
          this.player.leftEar.rotation.z = THREE.MathUtils.lerp(this.player.leftEar.rotation.z, idleEar, dt * 8);
          this.player.rightEar.rotation.z = THREE.MathUtils.lerp(this.player.rightEar.rotation.z, -idleEar, dt * 8);
        }
        if (this.player.tail) {
          this.player.tail.rotation.y = Math.sin(elapsed * 5.5) * 0.3;
        }
      }
    }

    // Elastic Pixar-like squish/stretch spring whenever switching Stand <-> Sit!
    if (this.poseBounceTimer > 0) {
      this.poseBounceTimer = Math.max(0, this.poseBounceTimer - dt);
      const duration = this.poseBounceDir === 'sit' ? 0.32 : 0.28;
      const p = 1 - this.poseBounceTimer / duration;
      const wave = Math.sin(p * Math.PI) * (1 - p * 0.35);
      if (this.poseBounceDir === 'sit') {
        // Soft "plop" squish as he sits down
        this.player.bodyGroup.scale.set(1 + wave * 0.1, 1 - wave * 0.15, 1 + wave * 0.1);
      } else {
        // Energetic "hop" stretch as he pops up to walk
        this.player.bodyGroup.scale.set(1 - wave * 0.07, 1 + wave * 0.13, 1 - wave * 0.07);
      }
    } else {
      this.player.bodyGroup.scale.set(1, 1, 1);
    }

    this.player.group.position.copy(this.playerPos);
    this.player.group.rotation.y = this.playerYaw;
  }

  private updateCamera(dt: number) {
    if (this.cameraMode === 'follow') {
      // Gently keep OrbitControls target tracking the player while preserving user's manual orbit angle & zoom!
      const prevTarget = this.controls.target.clone();
      const targetPos = new THREE.Vector3(
        this.playerPos.x,
        this.playerPos.y + 0.85,
        this.playerPos.z
      );
      this.controls.target.lerp(targetPos, Math.min(1, dt * 5.2));
      const deltaTarget = this.controls.target.clone().sub(prevTarget);
      this.camera.position.add(deltaTarget);

      if (this.isTransitioningCamera) {
        const goalCam = targetPos.clone().add(this.followOffset);
        this.camera.position.lerp(goalCam, Math.min(1, dt * 4.2));
        this.cameraLerpProgress += dt;
        if (this.camera.position.distanceTo(goalCam) < 0.35 || this.cameraLerpProgress > 1.4) {
          this.isTransitioningCamera = false;
        }
      }
    } else if (this.isTransitioningCamera) {
      // Glide smoothly back to full-archipelago overview
      this.controls.target.lerp(this.desiredTarget, Math.min(1, dt * 4.2));
      const goalCam = this.desiredTarget.clone().add(this.desiredOffset);
      this.camera.position.lerp(goalCam, Math.min(1, dt * 4.2));
      this.cameraLerpProgress += dt;
      if (this.camera.position.distanceTo(goalCam) < 0.4 || this.cameraLerpProgress > 1.6) {
        this.isTransitioningCamera = false;
      }
    }
  }

  private updateEnvironmentAnimations(elapsed: number, dt: number) {
    for (const item of this.animatedItems) {
      item.update(elapsed, dt);
    }

    // Gentle ocean shoreline foam pulse
    for (let i = 0; i < this.foamRings.length; i++) {
      const ring = this.foamRings[i];
      const s = 1 + Math.sin(elapsed * 1.6 + i * 0.9) * 0.03;
      ring.scale.set(s, s, 1);
    }
  }

  private projectLabels() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const projections: LabelProjection[] = [];

    for (let i = 0; i < this.labelAnchors.length; i++) {
      this.tempVec.copy(this.labelAnchors[i]);
      this.tempVec.project(this.camera);

      const visible = this.tempVec.z < 1 && this.tempVec.z > -1;
      const rawX = (this.tempVec.x * 0.5 + 0.5) * width;
      const y = (-this.tempVec.y * 0.5 + 0.5) * height;
      // Gently keep pill centers inside phone screen margins so side island labels never clip offscreen
      const marginX = width < 640 ? 74 : 40;
      const x =
        rawX >= -40 && rawX <= width + 40
          ? Math.max(marginX, Math.min(width - marginX, rawX))
          : rawX;
      projections.push({ index: i, x, y, visible });
    }

    this.callbacks.onUpdateLabels(projections);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);

    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
  }
}
