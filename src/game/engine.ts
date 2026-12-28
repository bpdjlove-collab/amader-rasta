import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BIKE_CATALOG,
  BikeSpec,
  CameraMode,
  Difficulty,
  GamePhase,
  HudSnapshot,
  InputState,
  RunSummary,
  TimeOfDay,
} from './types';
import { createProceduralTextures, createSkyGradientTexture, ProceduralTexturePack } from './textures';
import {
  createCoinMesh,
  createMountainBoulder,
  createOverheadGantry,
  createPlayerBike,
  createStreetlight,
  createTrafficVehicle,
  createTree,
  PlayerBikeRig,
  TrafficKind,
  TrafficMesh,
} from './models';
import { GameAudio } from './audio';

// Road geometry constants (meters) - compact 3-lane highway
const ROAD_WIDTH = 10.8;
const ROAD_LENGTH = 360;
const LANE_CENTERS = [-3.17, 0, 3.17];
const BIKE_MAX_X = 4.65;
const BIKE_HALF_W = 0.42;
const BIKE_HALF_L = 1.05;

interface TrafficEntity {
  id: number;
  kind: TrafficKind;
  mesh: TrafficMesh;
  lane: number;
  x: number;
  z: number;
  speedMs: number;
  nearMissed: boolean;
}

interface CoinEntity {
  mesh: THREE.Group;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onCoinCollected: (totalRunCoins: number) => void;
  onContextLost: () => void;
}

// Pre-allocated math helpers to keep the render loop GC-free
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class HighwayBikeEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: GameAudio;

  private isSoftwareGl = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTexturePack;
  private skyTex: THREE.CanvasTexture | null = null;

  // Lighting rig
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private buildingMaterials: THREE.MeshStandardMaterial[] = [];
  private lightBulbMats: THREE.MeshBasicMaterial[] = [];
  private roadMat!: THREE.MeshStandardMaterial;

  // World groups
  private bikeRig!: PlayerBikeRig;
  private roadScrollOffset = 0;
  private sceneryProps: Array<{ obj: THREE.Object3D; wrapLen: number }> = [];
  private traffic: TrafficEntity[] = [];
  private coins: CoinEntity[] = [];
  private particles: Particle[] = [];

  // Particle reusable geometries/materials
  private sparkGeo = new THREE.BoxGeometry(0.11, 0.11, 0.32);
  private coinSparkMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
  private poopSparkMat = new THREE.MeshBasicMaterial({ color: '#78350f' });
  private crashSparkMat = new THREE.MeshBasicMaterial({ color: '#fb923c' });
  private nitroSparkMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  // Loop management
  private frameId = 0;
  private running = true;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private nextTrafficId = 1;

  // Current game configuration
  private phase: GamePhase = 'menu';
  private bikeSpec: BikeSpec = BIKE_CATALOG[0];
  private customPaintHex: string | null = null;
  private timeOfDay: TimeOfDay = 'sunset';
  private cameraMode: CameraMode = 'chase';
  private difficulty: Difficulty = 'pro';
  private autoAccelerate = false;
  private bestScore = 0;

  // Dynamic racing state
  private input: InputState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    nitro: false,
    horn: false,
  };
  private bikeX = 0;
  private bikeVelX = 0;
  private bikeLean = 0;
  private speedMs = 0;
  private nitro = 100;
  private nitroActive = false;
  private distanceM = 0;
  private score = 0;
  private runCoins = 0;
  private nearMisses = 0;
  private combo = 0;
  private comboTimer = 0;
  private maxSpeedKmh = 0;
  private spawnTimer = 0.8;
  private coinTimer = 1.4;
  private crashAnimTime = 0;
  private crashing = false;
  private crashReason = '';
  private screenShake = 0;
  private menuOrbitAngle = 0;
  private garageAngle = 0.65;
  private toastId = 1;
  private activeToast: HudSnapshot['toast'] = null;
  private toastTimer = 0;
  private nitroSparkAccum = 0;
  private lastGear = 1;

  // Motion intensity callback for crisp 2D speed-lines overlay
  private onMotionIntensity?: (intensity: number, nitro: boolean) => void;

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    audio: GameAudio,
    initial: {
      bikeSpec: BikeSpec;
      customPaintHex: string | null;
      timeOfDay: TimeOfDay;
      cameraMode: CameraMode;
      difficulty: Difficulty;
      autoAccelerate: boolean;
      bestScore: number;
    },
    onMotionIntensity?: (intensity: number, nitro: boolean) => void
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = audio;
    this.bikeSpec = initial.bikeSpec;
    this.customPaintHex = initial.customPaintHex;
    this.timeOfDay = initial.timeOfDay;
    this.cameraMode = initial.cameraMode;
    this.difficulty = initial.difficulty;
    this.autoAccelerate = initial.autoAccelerate;
    this.bestScore = initial.bestScore;
    this.onMotionIntensity = onMotionIntensity;

    this.initScene();
    this.applyEnvironment(this.timeOfDay);
    this.bindEvents();

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private initScene(): void {
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#1e1b2e', 0.0052);

    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.25, 420);
    this.camera.position.set(0, 3.3, 7.6);
    _currentLookAt.set(0, 1.3, -10);

    // Studio environment map for crisp superbike metal & clearcoat reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 3-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#fed7aa', '#1e293b', 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff1d6', 2.1);
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 120;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.03;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#93c5fd', 0.85);
    this.rimLight.position.set(-18, 12, -26);
    this.scene.add(this.rimLight);

    // Build road, terrain, guardrails, scenery, mountains, and bike
    this.buildRoadAndTerrain();
    this.buildScenery();
    this.buildMountains();

    this.bikeRig = createPlayerBike(this.bikeSpec, this.textures.shadowMap);
    this.bikeRig.applySpec(this.bikeSpec, this.customPaintHex);
    this.scene.add(this.bikeRig.root);

    // Seed some scenic menu traffic so the live background feels alive immediately
    this.seedShowcaseTraffic();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildRoadAndTerrain(): void {
    // Endless scrolling packed dirt mountain trail
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_LENGTH);
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadMap,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.94,
      metalness: 0.03,
    });
    const road = new THREE.Mesh(roadGeo, this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -ROAD_LENGTH * 0.36);
    road.receiveShadow = true;
    this.scene.add(road);

    // Wide earthy mountain ground terrain extending to fog horizon
    const terrainGeo = new THREE.PlaneGeometry(460, ROAD_LENGTH + 140);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrainMap,
      roughness: 0.98,
      metalness: 0.01,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.set(0, -0.08, -ROAD_LENGTH * 0.36);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Mud/stone hillside embankment berms + rustic wooden mountain guardrails on both edges
    const railWoodMat = new THREE.MeshStandardMaterial({ color: '#614023', metalness: 0.04, roughness: 0.92 });
    const bermMat = new THREE.MeshStandardMaterial({ color: '#664328', roughness: 0.96, flatShading: true });
    for (const side of [-1, 1]) {
      const berm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, ROAD_LENGTH), bermMat);
      berm.position.set(side * (ROAD_WIDTH * 0.5 + 0.52), 0.16, -ROAD_LENGTH * 0.36);
      berm.receiveShadow = true;
      this.scene.add(berm);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, ROAD_LENGTH), railWoodMat);
      rail.position.set(side * (ROAD_WIDTH * 0.5 + 0.34), 0.72, -ROAD_LENGTH * 0.36);
      this.scene.add(rail);
    }
  }

  private buildScenery(): void {
    const wrapLen = 300;
    const zStart = 45;

    // Rustic wooden trail lanterns along both edges
    for (let i = 0; i < 10; i++) {
      const z = zStart - i * 30;
      for (const side of [-1, 1] as const) {
        const sl = createStreetlight(side);
        sl.group.position.set(side * (ROAD_WIDTH * 0.5 + 1.15), 0, z);
        this.scene.add(sl.group);
        this.lightBulbMats.push(sl.bulbMat);
        this.sceneryProps.push({ obj: sl.group, wrapLen });
      }
    }

    // Timber mountain pass arches
    for (let i = 0; i < 3; i++) {
      const gantry = createOverheadGantry(this.textures);
      gantry.position.set(0, 0, -45 - i * 100);
      this.scene.add(gantry);
      this.sceneryProps.push({ obj: gantry, wrapLen });
    }

    this.buildingMaterials = [];

    // Shared materials for rocky dirt cliffs & hillside embankments
    const cliffMatA = new THREE.MeshStandardMaterial({ color: '#704b2d', roughness: 0.96, flatShading: true });
    const cliffMatB = new THREE.MeshStandardMaterial({ color: '#5c4636', roughness: 0.95, flatShading: true });
    const grassCapMat = new THREE.MeshStandardMaterial({ color: '#42552b', roughness: 0.94, flatShading: true });

    // Wooden fence posts, roadside boulders, pine trees, and dirt hill slopes lining both sides
    for (let i = 0; i < 20; i++) {
      const z = zStart - i * 15;
      for (const side of [-1, 1] as const) {
        // Roadside wooden guardrail vertical post
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.95, 0.24),
          new THREE.MeshStandardMaterial({ color: '#4d311a', roughness: 0.95 })
        );
        post.position.set(side * (ROAD_WIDTH * 0.5 + 0.34), 0.48, z);
        this.scene.add(post);
        this.sceneryProps.push({ obj: post, wrapLen });

        // Scattered roadside boulders & dirt rocks
        if (i % 2 === 0) {
          const rock = createMountainBoulder(i + (side > 0 ? 1 : 0));
          const rx = side * (ROAD_WIDTH * 0.5 + 2.4 + Math.random() * 4.5);
          const rs = 0.7 + Math.random() * 0.95;
          rock.scale.setScalar(rs);
          rock.position.set(rx, -0.1, z + (Math.random() - 0.5) * 6);
          this.scene.add(rock);
          this.sceneryProps.push({ obj: rock, wrapLen });
        }

        // Mountain pine / scrub tree along hillside
        const tree = createTree(i + (side > 0 ? 1 : 0));
        const tx = side * (ROAD_WIDTH * 0.5 + 4.4 + Math.random() * 8.5);
        const s = 0.85 + Math.random() * 0.65;
        tree.scale.set(s, s, s);
        tree.position.set(tx, -0.05, z + (Math.random() - 0.5) * 5);
        this.scene.add(tree);
        this.sceneryProps.push({ obj: tree, wrapLen });

        // Close earthen hillside cliff mounds replacing city buildings
        if (i % 2 === 0) {
          const moundGroup = new THREE.Group();
          const rad = 12 + Math.random() * 11;
          const h = 11 + Math.random() * 20;
          const hill = new THREE.Mesh(
            new THREE.ConeGeometry(rad, h, 7),
            (i + (side > 0 ? 1 : 0)) % 2 === 0 ? cliffMatA : cliffMatB
          );
          hill.scale.set(1.25, 1, 1.35);
          hill.position.y = h * 0.42;
          moundGroup.add(hill);

          // Mossy green ridge cap on some hills
          if (h > 18) {
            const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.68, h * 0.35, 7), grassCapMat);
            cap.scale.set(1.2, 1, 1.3);
            cap.position.y = h * 0.7;
            moundGroup.add(cap);
          }

          const mx = side * (ROAD_WIDTH * 0.5 + 20 + Math.random() * 16);
          moundGroup.position.set(mx, -1.2, z + (Math.random() - 0.5) * 6);
          this.scene.add(moundGroup);
          this.sceneryProps.push({ obj: moundGroup, wrapLen });
        }
      }
    }
  }

  private buildMountains(): void {
    const mountainMatA = new THREE.MeshStandardMaterial({ color: '#6a4b32', roughness: 0.95, flatShading: true });
    const mountainMatB = new THREE.MeshStandardMaterial({ color: '#4c523c', roughness: 0.94, flatShading: true });
    const mountainMatC = new THREE.MeshStandardMaterial({ color: '#5b4b3f', roughness: 0.94, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#e7dfd5', roughness: 0.88, flatShading: true });

    const wrapLen = 360;
    for (let i = 0; i < 14; i++) {
      const z = 40 - i * 26;
      for (const side of [-1, 1] as const) {
        const mGroup = new THREE.Group();
        const radius = 32 + Math.random() * 28;
        const height = 44 + Math.random() * 62;
        const mats = [mountainMatA, mountainMatB, mountainMatC];
        const peak = new THREE.Mesh(
          new THREE.ConeGeometry(radius, height, 6),
          mats[(i + (side > 0 ? 1 : 0)) % mats.length]
        );
        peak.position.y = height * 0.44;
        mGroup.add(peak);

        if (height > 74) {
          const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.34, height * 0.28, 6), snowMat);
          cap.position.y = height * 0.77;
          mGroup.add(cap);
        }

        mGroup.position.set(side * (62 + Math.random() * 52), -2.5, z);
        this.scene.add(mGroup);
        this.sceneryProps.push({ obj: mGroup, wrapLen });
      }
    }
  }

  private seedShowcaseTraffic(): void {
    this.clearTrafficAndCoins();
    const kinds: TrafficKind[] = ['sedan', 'suv', 'truck', 'bus'];
    for (let i = 0; i < 3; i++) {
      const lane = i;
      const z = -28 - i * 38;
      const kind = kinds[i % kinds.length];
      this.spawnTrafficInLane(kind, lane, z, 18 + Math.random() * 10);
    }
  }

  public applyEnvironment(mode: TimeOfDay): void {
    this.timeOfDay = mode;
    if (this.skyTex) {
      this.skyTex.dispose();
    }
    this.skyTex = createSkyGradientTexture(mode);
    this.scene.background = this.skyTex;

    if (mode === 'day') {
      this.scene.fog = new THREE.FogExp2('#c4b59d', 0.0036);
      this.hemiLight.color.set('#e0f2fe');
      this.hemiLight.groundColor.set('#6b4423');
      this.hemiLight.intensity = 1.15;
      this.keyLight.color.set('#fffbeb');
      this.keyLight.intensity = 2.4;
      this.keyLight.position.set(28, 42, 20);
      this.rimLight.color.set('#bae6fd');
      this.rimLight.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.08;
      this.lightBulbMats.forEach((m) => m.color.set('#e2c9a6'));
      this.bikeRig.headlightBeamMat.opacity = 0.015;
      this.roadMat.roughness = 0.94;
    } else if (mode === 'sunset') {
      this.scene.fog = new THREE.FogExp2('#7c463c', 0.0044);
      this.hemiLight.color.set('#fdba74');
      this.hemiLight.groundColor.set('#432414');
      this.hemiLight.intensity = 0.94;
      this.keyLight.color.set('#ffedd5');
      this.keyLight.intensity = 2.2;
      this.keyLight.position.set(-20, 18, -36);
      this.rimLight.color.set('#f59e0b');
      this.rimLight.intensity = 0.7;
      this.renderer.toneMappingExposure = 1.14;
      this.lightBulbMats.forEach((m) => m.color.set('#fde68a'));
      this.bikeRig.headlightBeamMat.opacity = 0.07;
      this.roadMat.roughness = 0.86;
    } else {
      // Night mountain dirt trail
      this.scene.fog = new THREE.FogExp2('#101520', 0.0054);
      this.hemiLight.color.set('#3b82f6');
      this.hemiLight.groundColor.set('#1f1510');
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.set('#e2e8f0');
      this.keyLight.intensity = 1.2;
      this.keyLight.position.set(14, 28, 12);
      this.rimLight.color.set('#38bdf8');
      this.rimLight.intensity = 0.95;
      this.renderer.toneMappingExposure = 1.28;
      this.lightBulbMats.forEach((m) => m.color.set('#fef08a'));
      this.bikeRig.headlightBeamMat.opacity = 0.16;
      this.roadMat.roughness = 0.78;
    }
  }

  public setPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    if (nextPhase === 'paused') {
      this.audio.setPaused(true);
    } else if (nextPhase === 'playing') {
      this.audio.unlock();
      this.audio.setPaused(false);
      if (!this.crashing) {
        this.audio.setEngineRunning(true);
      }
    } else {
      this.audio.setPaused(false);
      this.audio.setEngineRunning(false);
    }
  }

  public startNewRace(): void {
    this.clearTrafficAndCoins();
    this.bikeX = 0;
    this.bikeVelX = 0;
    this.bikeLean = 0;
    this.bikeRig.root.position.set(0, 0, 0);
    this.bikeRig.root.rotation.set(0, 0, 0);
    this.bikeRig.bodyPivot.rotation.set(0, 0, 0);
    this.bikeRig.bodyPivot.position.set(0, 0, 0);

    this.speedMs = 24; // Crisp rolling launch (~86 km/h)
    this.nitro = 100;
    this.nitroActive = false;
    this.distanceM = 0;
    this.score = 0;
    this.runCoins = 0;
    this.nearMisses = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxSpeedKmh = Math.round(this.speedMs * 3.6);
    this.spawnTimer = 0.9;
    this.coinTimer = 0.6;
    this.crashing = false;
    this.crashAnimTime = 0;
    this.crashReason = '';
    this.screenShake = 0;
    this.activeToast = null;
    this.toastTimer = 0;
    this.input = { left: false, right: false, accelerate: false, brake: false, nitro: false, horn: false };

    this.phase = 'playing';
    this.audio.unlock();
    this.audio.setPaused(false);
    this.audio.setEngineRunning(true);
    this.audio.playStartSound();

    // Emit initial clean HUD frame
    this.emitHud();
  }

  public setBikeConfig(spec: BikeSpec, customPaintHex: string | null): void {
    this.bikeSpec = spec;
    this.customPaintHex = customPaintHex;
    this.bikeRig.applySpec(spec, customPaintHex);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
  }

  public setAutoAccelerate(enabled: boolean): void {
    this.autoAccelerate = enabled;
  }

  public setBestScore(best: number): void {
    this.bestScore = best;
  }

  public setInputState(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
    if (partial.horn !== undefined) {
      if (this.phase === 'playing' && !this.crashing) {
        this.audio.unlock();
        this.audio.setHorn(partial.horn);
      } else {
        this.audio.setHorn(false);
      }
    }
  }

  public triggerHornPulse(): void {
    if (this.phase !== 'playing' || this.crashing) return;
    this.audio.unlock();
    this.audio.setHorn(true);
    window.setTimeout(() => {
      if (!this.input.horn) this.audio.setHorn(false);
    }, 320);
  }

  private clearTrafficAndCoins(): void {
    for (const t of this.traffic) {
      this.scene.remove(t.mesh.group);
    }
    this.traffic = [];
    for (const c of this.coins) {
      this.scene.remove(c.mesh);
    }
    this.coins = [];
  }

  private spawnTrafficInLane(kind: TrafficKind, lane: number, z: number, speedMs: number): void {
    const mesh = createTrafficVehicle(kind, this.textures);
    const x = LANE_CENTERS[lane];
    mesh.group.position.set(x, 0, z);
    this.scene.add(mesh.group);
    this.traffic.push({
      id: this.nextTrafficId++,
      kind,
      mesh,
      lane,
      x,
      z,
      speedMs: kind === 'barrier' ? 0 : speedMs,
      nearMissed: false,
    });
  }

  private spawnWave(): void {
    const diffMult = this.difficulty === 'cruise' ? 0.78 : this.difficulty === 'insane' ? 1.25 : 1.0;
    const distKm = this.distanceM / 1000;
    const levelBoost = Math.min(1.0, distKm * 0.22);

    // Choose 1 or 2 lanes (never all 3 at once so player always has an escape lane)
    const count = Math.random() < 0.28 + levelBoost * 0.28 ? 2 : 1;
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, count);

    for (const lane of lanes) {
      // Make sure lane isn't already occupied near the spawn horizon
      const blocked = this.traffic.some((t) => t.lane === lane && t.z < -155);
      if (blocked) continue;

      const r = Math.random();
      let kind: TrafficKind = 'sedan';
      if (r < 0.36) kind = 'sedan';
      else if (r < 0.60) kind = 'suv';
      else if (r < 0.77) kind = 'truck';
      else if (r < 0.89) kind = 'bus';
      else kind = 'barrier';

      // Right lane slightly faster highway traffic, left lane slower trucks/buses
      const baseTrafficSpeed = (kind === 'truck' || kind === 'bus' ? 16 : 23) + (lane === 2 ? 7 : lane === 1 ? 3 : 0);
      const speed = baseTrafficSpeed * (0.9 + Math.random() * 0.25) * diffMult;
      const zOffset = -215 - Math.random() * 45;
      this.spawnTrafficInLane(kind, lane, zOffset, speed);
    }
  }

  private spawnCoinLine(): void {
    const lane = Math.floor(Math.random() * LANE_CENTERS.length);
    const x = LANE_CENTERS[lane];
    const count = 4 + Math.floor(Math.random() * 3);
    const baseZ = -210;
    for (let i = 0; i < count; i++) {
      const z = baseZ - i * 4.8;
      // Avoid placing coins directly inside a static barrier
      const insideBarrier = this.traffic.some(
        (t) => t.lane === lane && Math.abs(t.z - z) < t.mesh.halfL + 2.5
      );
      if (insideBarrier) continue;

      const mesh = createCoinMesh();
      mesh.position.set(x, 0.62, z);
      this.scene.add(mesh);
      this.coins.push({
        mesh,
        x,
        z,
        collected: false,
        phase: i * 0.45,
      });
    }
  }

  private spawnBurst(x: number, y: number, z: number, count: number, mat: THREE.MeshBasicMaterial, spread = 8): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 90) {
        const old = this.particles.shift();
        if (old) this.scene.remove(old.mesh);
      }
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * spread,
        vy: 1.5 + Math.random() * (spread * 0.7),
        vz: (Math.random() - 0.5) * spread + 5,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
      });
    }
  }

  private showToast(label: string, tone: 'gold' | 'amber' | 'cyan' | 'red', sublabel?: string): void {
    this.activeToast = { id: this.toastId++, label, sublabel, tone };
    this.toastTimer = 1.45;
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const scale = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, scale));
    }
  }

  private updateSceneryScroll(dt: number, scrollSpeed: number): void {
    const dz = scrollSpeed * dt;
    // Match exact world speed of repeat-14 road plane (ROAD_LENGTH / 14) so asphalt stripes stay locked to roadside poles
    const uvDelta = dz / (ROAD_LENGTH / 14);
    this.roadScrollOffset = (this.roadScrollOffset + uvDelta) % 1;
    this.textures.roadMap.offset.y = this.roadScrollOffset;
    this.textures.roadRoughness.offset.y = this.roadScrollOffset;
    this.textures.terrainMap.offset.y = (this.textures.terrainMap.offset.y + dz / ((ROAD_LENGTH + 140) / 30)) % 1;

    for (let i = 0; i < this.sceneryProps.length; i++) {
      const sp = this.sceneryProps[i];
      sp.obj.position.z += dz;
      if (sp.obj.position.z > 55) {
        sp.obj.position.z -= sp.wrapLen;
      }
    }
  }

  private updateMenuOrGarage(dt: number, elapsed: number): void {
    if (this.phase === 'menu' || this.phase === 'settings') {
      // Live scenic highway cruising idle behind menu
      this.updateSceneryScroll(dt, 22);
      this.menuOrbitAngle += dt * 0.24;

      this.bikeRig.root.position.set(0, 0, 0);
      this.bikeRig.root.rotation.set(0, 0, 0);
      this.bikeRig.bodyPivot.position.set(0, 0, 0);
      this.bikeRig.bodyPivot.rotation.set(0, 0, Math.sin(elapsed * 1.4) * 0.04);
      this.bikeRig.steerPivot.rotation.y = 0;
      this.bikeRig.riderPivot.rotation.x = 0.05;
      this.bikeRig.frontWheel.rotation.x -= dt * 16;
      this.bikeRig.rearWheel.rotation.x -= dt * 16;
      this.bikeRig.nitroFlames.forEach((f) => (f.visible = false));

      // Move showcase traffic gently
      for (const t of this.traffic) {
        t.z += (22 - t.speedMs * 0.4) * dt;
        if (t.z > 28) t.z = -180 - Math.random() * 40;
        t.mesh.group.position.z = t.z;
        for (const w of t.mesh.wheels) w.rotation.x -= dt * 12;
      }

      const isPortrait = this.camera.aspect < 0.9;
      // Frame bike cleanly on right/center on wide screens, or centered above title on portrait phones
      _camTargetPos.set(
        Math.sin(this.menuOrbitAngle) * (isPortrait ? 3.2 : 4.4) + (isPortrait ? 0.3 : 2.1),
        (isPortrait ? 2.25 : 2.05) + Math.sin(elapsed * 0.5) * 0.18,
        (isPortrait ? 6.4 : 4.6) + Math.cos(this.menuOrbitAngle) * 1.1
      );
      _camLookAt.set(isPortrait ? 0 : -0.35, isPortrait ? 0.65 : 0.95, isPortrait ? -0.4 : -0.8);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.5 * dt));
      _currentLookAt.lerp(_camLookAt, 1 - Math.exp(-4.0 * dt));
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, isPortrait ? 62 : 54, 4, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_currentLookAt);
      this.onMotionIntensity?.(0, false);
    } else if (this.phase === 'garage') {
      // Smooth turntable showcase centered nicely above bottom garage dock
      this.garageAngle += dt * 0.55;
      this.bikeRig.root.position.set(0, 0, 0);
      this.bikeRig.root.rotation.set(0, this.garageAngle, 0);
      this.bikeRig.bodyPivot.position.set(0, 0, 0);
      this.bikeRig.bodyPivot.rotation.set(0, 0, 0);
      this.bikeRig.steerPivot.rotation.y = 0;
      this.bikeRig.nitroFlames.forEach((f) => (f.visible = false));

      const isPortrait = this.camera.aspect < 0.9;
      _camTargetPos.set(0, isPortrait ? 1.8 : 1.55, isPortrait ? 5.6 : 4.15);
      _camLookAt.set(0, isPortrait ? 0.45 : 0.58, 0);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-5 * dt));
      _currentLookAt.lerp(_camLookAt, 1 - Math.exp(-5 * dt));
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, isPortrait ? 54 : 46, 5, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(_currentLookAt);
      this.onMotionIntensity?.(0, false);
    } else if (this.phase === 'gameover') {
      this.updateParticles(dt);
      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 1.8);
      }
      const shakeX = (Math.random() - 0.5) * this.screenShake * 0.6;
      const shakeY = (Math.random() - 0.5) * this.screenShake * 0.4;
      _camTargetPos.set(this.bikeX + 3.2 + shakeX, 2.8 + shakeY, 6.2);
      _camLookAt.set(this.bikeX, 0.6, -1.5);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3 * dt));
      _currentLookAt.lerp(_camLookAt, 1 - Math.exp(-4 * dt));
      this.camera.lookAt(_currentLookAt);
      this.onMotionIntensity?.(0, false);
    }
  }

  private updateRacing(dt: number, elapsed: number): void {
    const p = this.bikeSpec.physics;
    const diffLevel = 1 + Math.floor(this.distanceM / 600);
    const diffFactor = this.difficulty === 'cruise' ? 0.85 : this.difficulty === 'insane' ? 1.18 : 1.0;

    // Handle active crash tumbling sequence before Game Over modal opens
    if (this.crashing) {
      this.crashAnimTime += dt;
      this.speedMs = Math.max(0, this.speedMs - 38 * dt);
      this.updateSceneryScroll(dt, this.speedMs);
      this.updateParticles(dt);

      this.bikeRig.bodyPivot.rotation.z += dt * 4.8;
      this.bikeRig.bodyPivot.rotation.x += dt * 2.1;
      this.bikeRig.bodyPivot.position.y = Math.max(0.25, Math.sin(this.crashAnimTime * 4.5) * 0.85);
      this.bikeRig.nitroFlames.forEach((f) => (f.visible = false));

      this.screenShake = Math.max(0, 1 - this.crashAnimTime * 1.2);
      this.onMotionIntensity?.(0, false);

      if (this.crashAnimTime >= 0.72) {
        this.crashing = false;
        this.phase = 'gameover';
        const finalScore = Math.floor(this.score);
        const isNewBest = finalScore > this.bestScore;
        if (isNewBest) this.bestScore = finalScore;
        this.callbacks.onGameOver({
          score: finalScore,
          bestScore: this.bestScore,
          isNewBest,
          distanceKm: Number((this.distanceM / 1000).toFixed(2)),
          coinsEarned: this.runCoins,
          nearMisses: this.nearMisses,
          maxSpeedKmh: this.maxSpeedKmh,
          crashReason: this.crashReason,
        });
      }
      return;
    }

    // Throttle / Brake / Nitro
    const wantsAccel = this.input.accelerate || this.autoAccelerate;
    const isBraking = this.input.brake;
    const canNitro = this.input.nitro && this.nitro > 4 && !isBraking;
    this.nitroActive = canNitro;

    if (canNitro) {
      this.nitro = Math.max(0, this.nitro - p.nitroDrain * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + p.nitroRegen * dt);
    }

    const difficultyTopBonus = Math.min(16, (diffLevel - 1) * 2.2) * diffFactor;
    const cruiseBaseMs = 26 * diffFactor;
    const targetMax = p.maxSpeedMs * (this.difficulty === 'cruise' ? 0.92 : 1.0) + difficultyTopBonus + (canNitro ? p.nitroBonusMs : 0);

    if (isBraking) {
      this.speedMs = Math.max(12, this.speedMs - p.brakeRate * dt);
    } else if (canNitro) {
      this.speedMs = Math.min(targetMax, this.speedMs + p.accelRate * 2.15 * dt);
    } else if (wantsAccel) {
      this.speedMs = Math.min(targetMax, this.speedMs + p.accelRate * dt);
    } else {
      // Gentle natural engine coasting around cruising speed
      if (this.speedMs > cruiseBaseMs) {
        this.speedMs = Math.max(cruiseBaseMs, this.speedMs - 14 * dt);
      } else {
        this.speedMs = Math.min(cruiseBaseMs, this.speedMs + 8 * dt);
      }
    }

    const speedKmh = Math.round(this.speedMs * 3.6);
    if (speedKmh > this.maxSpeedKmh) this.maxSpeedKmh = speedKmh;

    // Steering physics with responsive lateral acceleration + leaning visual feedback
    let steerDir = 0;
    if (this.input.left) steerDir -= 1;
    if (this.input.right) steerDir += 1;

    const speedSteerScale = 0.85 + Math.min(0.45, this.speedMs / 120);
    const targetVelX = steerDir * p.steerSpeed * speedSteerScale;
    this.bikeVelX = THREE.MathUtils.damp(this.bikeVelX, targetVelX, 11.5, dt);
    const nextBikeX = this.bikeX + this.bikeVelX * dt;

    // Side guardrail impact = instant crash & Game Over
    if (Math.abs(nextBikeX) >= BIKE_MAX_X) {
      this.bikeX = Math.sign(nextBikeX) * BIKE_MAX_X;
      this.bikeRig.root.position.set(this.bikeX, 0, 0);
      this.triggerCrash('guardrail');
      return;
    }
    this.bikeX = nextBikeX;

    const targetLean = -this.bikeVelX * 0.042;
    this.bikeLean = THREE.MathUtils.damp(this.bikeLean, targetLean, 10, dt);

    // Apply transforms to bike rig
    this.bikeRig.root.position.set(this.bikeX, 0, 0);
    this.bikeRig.bodyPivot.rotation.z = this.bikeLean;
    this.bikeRig.bodyPivot.rotation.x = THREE.MathUtils.damp(
      this.bikeRig.bodyPivot.rotation.x,
      canNitro ? -0.045 : isBraking ? 0.05 : 0,
      8,
      dt
    );
    this.bikeRig.steerPivot.rotation.y = THREE.MathUtils.damp(this.bikeRig.steerPivot.rotation.y, -steerDir * 0.14, 10, dt);
    this.bikeRig.riderPivot.rotation.x = THREE.MathUtils.damp(
      this.bikeRig.riderPivot.rotation.x,
      canNitro || speedKmh > 220 ? 0.24 : 0.04,
      6,
      dt
    );

    // Spin wheels proportionally to speed
    const wheelOmega = this.speedMs / 0.33;
    this.bikeRig.frontWheel.rotation.x -= wheelOmega * dt;
    this.bikeRig.rearWheel.rotation.x -= wheelOmega * dt;

    // Brake light flare
    this.bikeRig.brakeLightMat.emissiveIntensity = isBraking ? 4.2 : 1.1;

    // Nitro exhaust plasma flames & sparks
    this.bikeRig.nitroFlames.forEach((f, idx) => {
      f.visible = canNitro;
      if (canNitro) {
        const flicker = 0.85 + Math.sin(elapsed * 65 + idx * 2) * 0.3;
        f.scale.set(0.95 + flicker * 0.15, 0.95 + flicker * 0.15, flicker * 1.45);
      }
    });
    if (canNitro) {
      this.nitroSparkAccum += dt;
      if (this.nitroSparkAccum > 0.03) {
        this.nitroSparkAccum = 0;
        this.spawnBurst(this.bikeX + (Math.random() - 0.5) * 0.32, 0.55, 1.3, 1, this.nitroSparkMat, 3);
      }
    }

    // Distance & score accumulation
    this.distanceM += this.speedMs * dt;
    const speedScoreMult = 1 + (canNitro ? 0.55 : 0);
    this.score += this.speedMs * dt * 1.65 * speedScoreMult;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.activeToast = null;
    }

    // Scroll highway & scenery
    this.updateSceneryScroll(dt, this.speedMs);

    // Traffic spawning
    this.spawnTimer -= dt;
    const minInterval = Math.max(0.55, 1.55 - (diffLevel - 1) * 0.1) / diffFactor;
    if (this.spawnTimer <= 0) {
      this.spawnWave();
      this.spawnTimer = minInterval * (0.8 + Math.random() * 0.45);
    }

    // Coin spawning
    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this.spawnCoinLine();
      this.coinTimer = 2.4 + Math.random() * 1.6;
    }

    // Update traffic & check collisions / near-misses
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      const relSpeed = this.speedMs - t.speedMs;
      t.z += relSpeed * dt;
      t.mesh.group.position.z = t.z;

      for (const w of t.mesh.wheels) {
        w.rotation.x -= (t.speedMs / 0.38) * dt;
      }

      if (t.mesh.beacon) {
        const pulse = Math.sin(elapsed * 12 + t.id) > 0;
        (t.mesh.beacon.material as THREE.MeshBasicMaterial).color.set(pulse ? '#fbbf24' : '#78350f');
      }

      // Remove passed vehicles far behind camera
      if (t.z > 24) {
        this.scene.remove(t.mesh.group);
        this.traffic.splice(i, 1);
        continue;
      }

      // Tight, fair AABB collision check (slight forgiving inset for thrilling weaving)
      const dx = Math.abs(this.bikeX - t.x);
      const dz = Math.abs(t.z);
      const hitW = BIKE_HALF_W + t.mesh.halfW - 0.14;
      const hitL = BIKE_HALF_L + t.mesh.halfL - 0.22;

      if (dx < hitW && dz < hitL) {
        this.triggerCrash(t.kind);
        return;
      }

      // Near-miss detection when cleanly passing right alongside a vehicle at speed
      if (!t.nearMissed && t.z > 1.2 && t.z < 5.0 && dx < hitW + 1.15 && dx >= hitW && this.speedMs > 30) {
        t.nearMissed = true;
        this.nearMisses += 1;
        this.combo = Math.min(10, this.combo + 1);
        this.comboTimer = 3.2;
        const bonus = 100 + this.combo * 25;
        this.score += bonus;
        this.nitro = Math.min(100, this.nitro + 12);
        this.audio.playNearMiss();
        this.showToast(`NEAR MISS +${bonus}`, 'cyan', this.combo > 1 ? `Combo x${this.combo}` : undefined);
      }
    }

    // Update coins & check collection
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += this.speedMs * dt;
      c.mesh.position.z = c.z;
      c.mesh.position.y = 0.62 + Math.sin(elapsed * 4.5 + c.phase) * 0.11;
      c.mesh.rotation.y = Math.sin(elapsed * 3.0 + c.phase) * 0.45;

      if (c.z > 12) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        continue;
      }

      const dx = Math.abs(this.bikeX - c.x);
      const dz = Math.abs(c.z);
      if (dx < 1.35 && dz < 1.65) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        this.runCoins += 1;
        this.combo = Math.min(10, this.combo + 1);
        this.comboTimer = 2.6;
        this.score += 25;
        this.nitro = Math.min(100, this.nitro + 4);
        this.audio.playCoin(this.combo);
        this.spawnBurst(c.x, 0.65, 0, 8, this.poopSparkMat, 7);
        this.callbacks.onCoinCollected(this.runCoins);
      }
    }

    // Particles
    this.updateParticles(dt);

    // Gear & RPM calculation for realistic superbike engine sound + HUD
    const speedRatio = Math.min(1, this.speedMs / (p.maxSpeedMs + p.nitroBonusMs));
    const gear = Math.min(6, Math.max(1, Math.floor(speedRatio * 5.8) + 1));
    const gearSpan = 1 / 6;
    const gearLocal = ((speedRatio - (gear - 1) * gearSpan) / gearSpan);
    const rpmRatio = THREE.MathUtils.clamp(0.28 + gearLocal * 0.72, 0.25, 1.0);
    if (gear !== this.lastGear) {
      if (gear > this.lastGear && (wantsAccel || canNitro)) {
        this.audio.playBulletPataka(canNitro ? 1.05 : 0.78);
      }
      this.lastGear = gear;
    }
    this.audio.updateEngine(rpmRatio, speedRatio, canNitro, isBraking, wantsAccel, dt);

    // Dynamic Camera Follow with portrait mobile FOV adaptation & speed boost
    const aspect = this.camera.aspect;
    const portraitFactor = aspect < 1.1 ? THREE.MathUtils.clamp((1.1 - aspect) / 0.65, 0, 1) : 0;

    if (this.cameraMode === 'chase') {
      _camTargetPos.set(
        this.bikeX * 0.82,
        2.95 + portraitFactor * 0.55 + (canNitro ? -0.18 : 0),
        6.8 + portraitFactor * 1.9 + (canNitro ? 0.95 : isBraking ? -0.45 : 0)
      );
      _camLookAt.set(this.bikeX * 0.92, 1.25 - portraitFactor * 0.15, -18);
    } else if (this.cameraMode === 'close') {
      _camTargetPos.set(
        this.bikeX * 0.9,
        1.95 + portraitFactor * 0.35,
        4.1 + portraitFactor * 1.1 + (canNitro ? 0.55 : 0)
      );
      _camLookAt.set(this.bikeX * 0.95, 1.12, -16);
    } else {
      // Cockpit / First-person view just above windscreen
      _camTargetPos.set(this.bikeX, 1.38, -0.35);
      _camLookAt.set(this.bikeX - this.bikeVelX * 0.2, 1.15, -24);
    }

    // Subtle high-speed micro vibration
    const vib = canNitro ? 0.055 : speedRatio > 0.7 ? 0.02 : 0;
    if (vib > 0) {
      _camTargetPos.x += (Math.random() - 0.5) * vib;
      _camTargetPos.y += (Math.random() - 0.5) * vib;
    }

    this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-(this.cameraMode === 'cockpit' ? 22 : 9) * dt));
    _currentLookAt.lerp(_camLookAt, 1 - Math.exp(-12 * dt));
    this.camera.lookAt(_currentLookAt);
    this.camera.rotation.z += this.bikeLean * (this.cameraMode === 'cockpit' ? 0.55 : 0.2);

    const portraitFovBoost = portraitFactor * (this.cameraMode === 'cockpit' ? 14 : 24);
    const targetFov = (this.cameraMode === 'cockpit' ? 70 : 62) + portraitFovBoost + speedRatio * 14 + (canNitro ? 10 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    // Update motion-blur speed lines intensity (starts feeling fast above ~180 km/h)
    const motionIntensity = canNitro
      ? 1.0
      : THREE.MathUtils.clamp((speedKmh - 165) / 140, 0, 0.75);
    this.onMotionIntensity?.(motionIntensity, canNitro);

    // Emit HUD snapshot (~20 Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud(gear, rpmRatio, isBraking, diffLevel);
    }
  }

  private triggerCrash(kind: TrafficKind | 'guardrail'): void {
    this.crashing = true;
    this.crashAnimTime = 0;
    this.screenShake = 1.0;
    this.nitroActive = false;
    this.crashReason =
      kind === 'guardrail'
        ? 'Crashed into the hillside barrier'
        : kind === 'barrier'
        ? 'Struck a highway roadblock'
        : kind === 'truck'
        ? 'Collided with a cargo truck'
        : kind === 'bus'
        ? 'Collided with a highway bus'
        : kind === 'suv'
        ? 'Rear-ended an SUV'
        : 'Collided with a sedan';

    this.audio.playCrash();
    this.spawnBurst(this.bikeX, 0.9, -0.5, 28, this.crashSparkMat, 14);
    this.spawnBurst(this.bikeX, 1.0, -0.4, 14, this.coinSparkMat, 10);
    this.showToast('CRASH!', 'red', this.crashReason);
    this.emitHud();
  }

  private emitHud(gear = 1, rpmRatio = 0.3, isBraking = false, difficultyLevel = 1): void {
    this.callbacks.onHudUpdate({
      speedKmh: Math.round(this.speedMs * 3.6),
      maxSpeedKmh: Math.round((this.bikeSpec.physics.maxSpeedMs + this.bikeSpec.physics.nitroBonusMs) * 3.6),
      gear,
      rpmRatio,
      nitro: Math.round(this.nitro),
      nitroActive: this.nitroActive,
      distanceKm: this.distanceM / 1000,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      runCoins: this.runCoins,
      nearMisses: this.nearMisses,
      combo: this.combo,
      difficultyLevel,
      isBraking,
      hornActive: this.input.horn,
      toast: this.activeToast,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    const elapsed = now / 1000;

    if (this.phase === 'playing') {
      this.updateRacing(dt, elapsed);
    } else if (this.phase !== 'paused') {
      this.updateMenuOrGarage(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize = (): void => {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearTrafficAndCoins();
    this.textures.dispose();
    if (this.skyTex) this.skyTex.dispose();
    this.sparkGeo.dispose();
    this.coinSparkMat.dispose();
    this.poopSparkMat.dispose();
    this.crashSparkMat.dispose();
    this.nitroSparkMat.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });

    this.renderer.dispose();
  }
}
