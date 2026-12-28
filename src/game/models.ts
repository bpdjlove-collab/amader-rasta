import * as THREE from 'three';
import { BikeSpec } from './types';
import { ProceduralTexturePack } from './textures';

export interface PlayerBikeRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  riderPivot: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  steerPivot: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightBeamMat: THREE.MeshBasicMaterial;
  headlightCone: THREE.Mesh;
  nitroFlames: THREE.Mesh[];
  paintMaterials: THREE.MeshPhysicalMaterial[];
  secondaryMaterials: THREE.MeshStandardMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  rimMaterials: THREE.MeshStandardMaterial[];
  frameMaterials: THREE.MeshStandardMaterial[];
  suitMaterials: THREE.MeshStandardMaterial[];
  helmetMaterials: THREE.MeshPhysicalMaterial[];
  visorMaterials: THREE.MeshPhysicalMaterial[];
  applySpec: (spec: BikeSpec, customPaintHex?: string | null) => void;
}

/**
 * Builds a high-detail composite sports superbike with articulated rider.
 * Forward direction is -Z. Ground rests at y = 0.
 */
export function createPlayerBike(spec: BikeSpec, shadowTex: THREE.CanvasTexture): PlayerBikeRig {
  const root = new THREE.Group();

  // Contact shadow grounding plane
  const shadowGeo = new THREE.PlaneGeometry(1.4, 3.2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    metalness: 0.55,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    metalness: 0.25,
    roughness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    metalness: 0.5,
    roughness: 0.28,
    emissive: spec.accentColor,
    emissiveIntensity: 0.1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: spec.rimColor,
    metalness: 0.85,
    roughness: 0.22,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: spec.frameColor,
    metalness: 0.78,
    roughness: 0.34,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#121316',
    metalness: 0.05,
    roughness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e5e7eb',
    metalness: 0.96,
    roughness: 0.12,
  });
  const goldForkMat = new THREE.MeshStandardMaterial({
    color: '#d4af37',
    metalness: 0.92,
    roughness: 0.18,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#181a20',
    metalness: 0.3,
    roughness: 0.42,
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#fef9c3',
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  // Helper to build a detailed motorcycle wheel
  const buildWheel = (radius: number, tireTube: number, discOffset: number): THREE.Group => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - tireTube * 0.45, tireTube, 14, 28), rubberMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);

    // Outer metallic rim ring
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - tireTube * 1.15, 0.032, 8, 24), rimMat);
    rim.rotation.y = Math.PI / 2;
    wg.add(rim);

    // Hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.18, 12), frameMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);

    // 5 spokes
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.025, radius * 1.25, 0.032), rimMat);
      spoke.rotation.x = (i / 5) * Math.PI * 2;
      wg.add(spoke);
    }

    // Brake disc rotor
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.012, 20), chromeMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = discOffset;
    wg.add(rotor);

    return wg;
  };

  // Rear wheel
  const rearWheel = buildWheel(0.33, 0.095, 0.09);
  rearWheel.position.set(0, 0.34, 0.72);
  bodyPivot.add(rearWheel);

  // Rear swingarm
  const swingGeo = new THREE.BoxGeometry(0.06, 0.085, 0.68);
  const swingL = new THREE.Mesh(swingGeo, frameMat);
  swingL.position.set(-0.14, 0.37, 0.42);
  swingL.rotation.x = -0.1;
  bodyPivot.add(swingL);
  const swingR = swingL.clone();
  swingR.position.x = 0.14;
  bodyPivot.add(swingR);

  // Engine block & core chassis
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.58), frameMat);
  engineBlock.position.set(0, 0.48, -0.02);
  engineBlock.castShadow = true;
  bodyPivot.add(engineBlock);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.74), carbonMat);
  bellyPan.position.set(0, 0.28, -0.08);
  bellyPan.rotation.x = 0.06;
  bodyPivot.add(bellyPan);

  // Twin side fairings
  const fairingGeo = new THREE.BoxGeometry(0.08, 0.42, 0.86);
  const fairingL = new THREE.Mesh(fairingGeo, paintMat);
  fairingL.position.set(-0.21, 0.62, -0.25);
  fairingL.rotation.y = 0.1;
  fairingL.castShadow = true;
  bodyPivot.add(fairingL);

  const fairingR = fairingL.clone();
  fairingR.position.x = 0.21;
  fairingR.rotation.y = -0.1;
  bodyPivot.add(fairingR);

  // Accent winglet strips on fairings
  const stripeGeo = new THREE.BoxGeometry(0.09, 0.06, 0.62);
  const stripeL = new THREE.Mesh(stripeGeo, accentMat);
  stripeL.position.set(-0.22, 0.66, -0.32);
  stripeL.rotation.x = 0.28;
  bodyPivot.add(stripeL);
  const stripeR = stripeL.clone();
  stripeR.position.x = 0.22;
  bodyPivot.add(stripeR);

  // Sculpted fuel tank
  const tankMain = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.25, 0.58), paintMat);
  tankMain.position.set(0, 0.87, -0.12);
  tankMain.rotation.x = -0.12;
  tankMain.castShadow = true;
  bodyPivot.add(tankMain);

  const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), chromeMat);
  tankCap.position.set(0, 1.0, -0.14);
  bodyPivot.add(tankCap);

  // Seat & sculpted tail cowl
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.08, 0.42), carbonMat);
  seat.position.set(0, 0.79, 0.34);
  bodyPivot.add(seat);

  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.16, 0.56), paintMat);
  tailCowl.position.set(0, 0.91, 0.69);
  tailCowl.rotation.x = 0.22;
  tailCowl.castShadow = true;
  bodyPivot.add(tailCowl);

  const tailAccent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.38), secondaryMat);
  tailAccent.position.set(0, 0.99, 0.66);
  tailAccent.rotation.x = 0.22;
  bodyPivot.add(tailAccent);

  // LED brake & tail light bar
  const brakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), brakeLightMat);
  brakeLight.position.set(0, 0.96, 0.96);
  bodyPivot.add(brakeLight);

  // License plate bracket
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.04), carbonMat);
  fender.position.set(0, 0.80, 1.0);
  fender.rotation.x = 0.45;
  bodyPivot.add(fender);

  // Twin titanium exhaust pipes + nitro flame cones
  const nitroFlames: THREE.Mesh[] = [];
  const flameGeo = new THREE.ConeGeometry(0.068, 0.78, 10);
  flameGeo.rotateX(Math.PI / 2);

  for (const side of [-0.19, 0.19]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.58, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.16;
    pipe.position.set(side, 0.48, 0.66);
    bodyPivot.add(pipe);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 12), carbonMat);
    tip.rotation.x = Math.PI / 2 - 0.16;
    tip.position.set(side, 0.525, 0.94);
    bodyPivot.add(tip);

    // Nitro exhaust plasma cone
    const fMat = new THREE.MeshBasicMaterial({
      color: side < 0 ? '#38bdf8' : '#06b6d4',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flame = new THREE.Mesh(flameGeo, fMat);
    flame.position.set(side, 0.54, 1.38);
    flame.visible = false;
    bodyPivot.add(flame);
    nitroFlames.push(flame);
  }

  // Front steering assembly (forks, front wheel, handlebars, nose fairing, headlight)
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.72, -0.49);
  bodyPivot.add(steerPivot);

  const frontWheel = buildWheel(0.32, 0.078, -0.08);
  frontWheel.position.set(0, -0.40, -0.27);
  steerPivot.add(frontWheel);

  // Front mudguard
  const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.34), paintMat);
  frontFender.position.set(0, -0.07, -0.27);
  frontFender.rotation.x = 0.2;
  steerPivot.add(frontFender);

  // Inverted gold USD forks
  for (const fx of [-0.125, 0.125]) {
    const upperFork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.54, 10), goldForkMat);
    upperFork.position.set(fx, -0.14, -0.14);
    upperFork.rotation.x = -0.34;
    steerPivot.add(upperFork);

    const lowerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 10), chromeMat);
    lowerFork.position.set(fx, -0.31, -0.205);
    lowerFork.rotation.x = -0.34;
    steerPivot.add(lowerFork);
  }

  // Triple clamp & clip-on handlebars
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.12), carbonMat);
  clamp.position.set(0, 0.15, -0.04);
  steerPivot.add(clamp);

  for (const side of [-1, 1]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), carbonMat);
    bar.rotation.z = Math.PI / 2 - side * 0.18;
    bar.position.set(side * 0.24, 0.16, 0.01);
    steerPivot.add(bar);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.018), carbonMat);
    mirrorArm.position.set(side * 0.24, 0.28, -0.22);
    mirrorArm.rotation.z = -side * 0.45;
    steerPivot.add(mirrorArm);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.03), paintMat);
    mirrorHead.position.set(side * 0.30, 0.34, -0.22);
    steerPivot.add(mirrorHead);
  }

  // Aerodynamic nose cowl
  const noseCowl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.34), paintMat);
  noseCowl.position.set(0, 0.14, -0.28);
  noseCowl.rotation.x = 0.28;
  noseCowl.castShadow = true;
  steerPivot.add(noseCowl);

  // Tinted bubble windscreen
  const windscreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.04),
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      metalness: 0.2,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
    })
  );
  windscreen.position.set(0, 0.33, -0.24);
  windscreen.rotation.x = -0.68;
  steerPivot.add(windscreen);

  // Dual aggressive LED headlights
  for (const hx of [-0.11, 0.11]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.05), headlightMat);
    hl.position.set(hx, 0.11, -0.45);
    steerPivot.add(hl);
  }

  // Soft headlight forward projection cone (brighter at night)
  const beamGeo = new THREE.ConeGeometry(2.6, 16, 16, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, -8);
  const headlightBeamMat = new THREE.MeshBasicMaterial({
    color: '#fef3c7',
    transparent: true,
    opacity: 0.05,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightCone = new THREE.Mesh(beamGeo, headlightBeamMat);
  headlightCone.position.set(0, 0.08, -0.5);
  steerPivot.add(headlightCone);

  // Custom Articulated Rider (styled after user portrait: pink button-down shirt, dark jeans, spiky faded hair, portrait face)
  const riderPivot = new THREE.Group();
  riderPivot.position.set(0, 0.84, 0.26);
  bodyPivot.add(riderPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: '#d49a73',
    metalness: 0.04,
    roughness: 0.62,
  });
  const shirtPinkMat = new THREE.MeshStandardMaterial({
    color: '#f9a8d4',
    metalness: 0.02,
    roughness: 0.8,
  });
  const shirtShadowMat = new THREE.MeshStandardMaterial({
    color: '#f472b6',
    metalness: 0.02,
    roughness: 0.84,
  });
  const whiteButtonMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    metalness: 0.1,
    roughness: 0.35,
  });
  const jeansMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.04,
    roughness: 0.9,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#151316',
    metalness: 0.12,
    roughness: 0.52,
  });
  const fadeHairMat = new THREE.MeshStandardMaterial({
    color: '#2c2524',
    metalness: 0.05,
    roughness: 0.78,
  });
  const sneakerMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    metalness: 0.08,
    roughness: 0.72,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    metalness: 0.02,
    roughness: 0.65,
  });

  // Hips / dark jeans on seat
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.26), jeansMat);
  hips.position.set(0, 0.06, 0.04);
  hips.castShadow = true;
  riderPivot.add(hips);

  // Dark belt at waist
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.04, 0.27), sneakerMat);
  belt.position.set(0, 0.145, 0.03);
  riderPivot.add(belt);

  // Torso in bright pastel pink button-down shirt
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.49, 0.23), shirtPinkMat);
  torso.position.set(0, 0.31, -0.14);
  torso.rotation.x = 0.68;
  torso.castShadow = true;
  riderPivot.add(torso);

  // Shirt placket strip + crisp white buttons on chest front
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.015), shirtShadowMat);
  placket.position.set(0, 0.30, -0.255);
  placket.rotation.x = 0.68;
  riderPivot.add(placket);
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), whiteButtonMat);
    btn.rotation.x = Math.PI / 2 + 0.68;
    btn.position.set(0, 0.36 - b * 0.09, -0.265 - (0.06 - b * 0.065));
    riderPivot.add(btn);
  }

  // Subtle back shirt yoke seam so rear chase view looks realistic
  const backYoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.02), shirtShadowMat);
  backYoke.position.set(0, 0.44, -0.02);
  backYoke.rotation.x = 0.68;
  riderPivot.add(backYoke);

  // Folded shirt collar around neck
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 8, 16), shirtPinkMat);
  collarRing.position.set(0, 0.49, -0.28);
  collarRing.rotation.x = Math.PI / 2 + 0.38;
  riderPivot.add(collarRing);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.14, 10), skinMat);
  neck.position.set(0, 0.51, -0.31);
  neck.rotation.x = 0.35;
  riderPivot.add(neck);

  // Shoulders, rolled pink shirt sleeves, bare tan forearms & hands gripping bars
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 10), shirtPinkMat);
    shoulder.position.set(side * 0.21, 0.42, -0.25);
    riderPivot.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.31, 10), shirtPinkMat);
    upperArm.position.set(side * 0.24, 0.31, -0.39);
    upperArm.rotation.x = 1.04;
    upperArm.rotation.z = side * 0.18;
    upperArm.castShadow = true;
    riderPivot.add(upperArm);

    // Rolled sleeve cuff
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 12), shirtShadowMat);
    cuff.position.set(side * 0.24, 0.23, -0.49);
    cuff.rotation.x = 1.04;
    riderPivot.add(cuff);

    // Tan bare forearm
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.28, 10), skinMat);
    forearm.position.set(side * 0.23, 0.14, -0.58);
    forearm.rotation.x = 1.38;
    riderPivot.add(forearm);

    // Hand gripping handlebar
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    hand.position.set(side * 0.23, 0.08, -0.71);
    riderPivot.add(hand);

    // Legs in dark slim jeans gripping tank
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.36, 10), jeansMat);
    thigh.position.set(side * 0.21, -0.06, -0.08);
    thigh.rotation.x = 1.25;
    thigh.rotation.z = side * 0.2;
    thigh.castShadow = true;
    riderPivot.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.34, 10), jeansMat);
    shin.position.set(side * 0.22, -0.26, -0.02);
    shin.rotation.x = -0.35;
    riderPivot.add(shin);

    // Dark sneaker with crisp white sole
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.062, 0.22), sneakerMat);
    shoe.position.set(side * 0.22, -0.40, 0.06);
    riderPivot.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.02, 0.228), soleMat);
    sole.position.set(side * 0.22, -0.438, 0.06);
    riderPivot.add(sole);
  }

  // Sculpted Head with Portrait Face, Fade Haircut & Spiky Styled Black Top
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, -0.35);
  // Slight upright lift so face reads clearly in menu & garage orbit
  headGroup.rotation.x = -0.14;
  riderPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 22, 18), skinMat);
  headMesh.scale.set(0.92, 1.08, 0.98);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Subtle nose bridge + ears
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 6), skinMat);
  nose.rotation.x = -Math.PI / 2 - 0.15;
  nose.position.set(0, -0.005, -0.142);
  headGroup.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.45, 1.0, 0.72);
    ear.position.set(side * 0.128, -0.005, 0.01);
    headGroup.add(ear);
  }

  // Faded dark hair covering sides & back of head
  const fadeCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.143, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    fadeHairMat
  );
  fadeCap.scale.set(0.92, 1.05, 1.0);
  fadeCap.rotation.x = 0.36;
  headGroup.add(fadeCap);

  // Back hair bulk (clearly visible from rear chase camera!)
  const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.09), hairMat);
  backHair.position.set(0, 0.01, 0.095);
  headGroup.add(backHair);

  // Styled spiky black top hair locks matching portrait
  const topCrown = new THREE.Mesh(new THREE.SphereGeometry(0.126, 14, 12), hairMat);
  topCrown.scale.set(1.0, 0.55, 1.12);
  topCrown.position.set(0, 0.115, -0.01);
  headGroup.add(topCrown);

  const spikeCoords: Array<[number, number, number, number, number]> = [
    [0, 0.17, -0.06, -0.45, 0],
    [-0.045, 0.165, -0.05, -0.4, 0.25],
    [0.045, 0.165, -0.05, -0.4, -0.25],
    [-0.025, 0.18, -0.01, -0.15, 0.12],
    [0.03, 0.18, -0.01, -0.15, -0.12],
    [0, 0.165, 0.04, 0.22, 0],
    [-0.055, 0.15, 0.01, -0.1, 0.38],
    [0.055, 0.15, 0.01, -0.1, -0.38],
  ];
  const spikeGeo = new THREE.ConeGeometry(0.034, 0.095, 6);
  for (const [sx, sy, sz, rx, rz] of spikeCoords) {
    const spike = new THREE.Mesh(spikeGeo, hairMat);
    spike.position.set(sx, sy, sz);
    spike.rotation.set(rx, 0, rz);
    headGroup.add(spike);
  }

  // Fallback stylized beard stubble & eyebrows (smoothly covered once photo texture loads)
  const browGeo = new THREE.BoxGeometry(0.048, 0.012, 0.018);
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(side * 0.042, 0.038, -0.125);
    brow.rotation.z = side * -0.08;
    headGroup.add(brow);
  }
  const beardMesh = new THREE.Mesh(new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.36), fadeHairMat);
  beardMesh.scale.set(0.92, 0.9, 0.92);
  beardMesh.position.set(0, -0.02, -0.028);
  headGroup.add(beardMesh);

  // Actual attached portrait face texture mapped cleanly onto contoured front face cap
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = 256;
    const fc = document.createElement('canvas');
    fc.width = size;
    fc.height = size;
    const fctx = fc.getContext('2d');
    if (!fctx) return;

    // Draw warm base fade so mask edges blend invisibly into tan 3D head
    fctx.fillStyle = '#d49a73';
    fctx.fillRect(0, 0, size, size);

    // Tight crop centered around the face in the portrait (eyes, brows, nose, mustache, beard)
    const sx = img.width * 0.24;
    const sy = img.height * 0.14;
    const sw = img.width * 0.52;
    const sh = img.height * 0.44;
    fctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

    // Soft elliptical radial feather mask to remove background bokeh corners
    fctx.globalCompositeOperation = 'destination-in';
    const mask = fctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.26, size * 0.5, size * 0.5, size * 0.49);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.75, 'rgba(0,0,0,0.92)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = mask;
    fctx.fillRect(0, 0, size, size);

    const faceTex = new THREE.CanvasTexture(fc);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.needsUpdate = true;

    const faceGeo = new THREE.PlaneGeometry(0.195, 0.22);
    // Curve the plane gently around the front of the 3D head sphere
    const pos = faceGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const bend = -(px * px * 2.2 + py * py * 1.4);
      pos.setZ(i, bend);
    }
    faceGeo.computeVertexNormals();

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      roughness: 0.6,
      metalness: 0.02,
      depthWrite: false,
    });
    const facePlane = new THREE.Mesh(faceGeo, faceMat);
    // Face looks forward along -Z
    facePlane.rotation.y = Math.PI;
    facePlane.position.set(0, -0.004, -0.145);
    headGroup.add(facePlane);
  };
  img.src = '/assets/aistudio/Neon-lit_3D_Portrait_in_Pink_c9714dea.png';

  const paintMaterials = [paintMat];
  const secondaryMaterials = [secondaryMat];
  const accentMaterials = [accentMat];
  const rimMaterials = [rimMat];
  const frameMaterials = [frameMat];
  // Keep rider outfit (pink shirt, dark jeans, portrait head) preserved when switching bikes!
  const suitMaterials: THREE.MeshStandardMaterial[] = [];
  const helmetMaterials: THREE.MeshPhysicalMaterial[] = [];
  const visorMaterials: THREE.MeshPhysicalMaterial[] = [];

  const applySpec = (next: BikeSpec, customPaintHex?: string | null) => {
    const mainCol = customPaintHex || next.bodyColor;
    paintMaterials.forEach((m) => m.color.set(mainCol));
    secondaryMaterials.forEach((m) => m.color.set(next.secondaryColor));
    accentMaterials.forEach((m) => {
      m.color.set(next.accentColor);
      m.emissive.set(next.accentColor);
    });
    rimMaterials.forEach((m) => m.color.set(next.rimColor));
    frameMaterials.forEach((m) => m.color.set(next.frameColor));
    suitMaterials.forEach((m) => m.color.set(next.suitColor));
    helmetMaterials.forEach((m) => m.color.set(customPaintHex || next.helmetColor));
    visorMaterials.forEach((m) => m.color.set(next.visorColor));
  };

  return {
    root,
    bodyPivot,
    riderPivot,
    frontWheel,
    rearWheel,
    steerPivot,
    brakeLightMat,
    headlightBeamMat,
    headlightCone,
    nitroFlames,
    paintMaterials,
    secondaryMaterials,
    accentMaterials,
    rimMaterials,
    frameMaterials,
    suitMaterials,
    helmetMaterials,
    visorMaterials,
    applySpec,
  };
}

export type TrafficKind = 'sedan' | 'suv' | 'truck' | 'bus' | 'barrier';

export interface TrafficMesh {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  beacon?: THREE.Mesh;
  halfW: number;
  halfL: number;
}

const CAR_COLORS = ['#ef4444', '#2563eb', '#e2e8f0', '#f59e0b', '#0f766e', '#64748b', '#7c3aed', '#18181b'];
const TRUCK_CAB_COLORS = ['#f8fafc', '#1e40af', '#b91c1c', '#d97706'];
const BUS_COLORS = ['#0284c7', '#eab308', '#059669', '#dc2626'];

export function createTrafficVehicle(kind: TrafficKind, textures: ProceduralTexturePack): TrafficMesh {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];

  const rubberMat = new THREE.MeshStandardMaterial({ color: '#111216', roughness: 0.9, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0b1220', roughness: 0.08, metalness: 0.35, clearcoat: 1.0 });
  const hlMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fef08a', emissiveIntensity: 1.6 });
  const tlMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.8 });
  headlightMats.push(hlMat);
  taillightMats.push(tlMat);

  const addWheel = (x: number, y: number, z: number, r = 0.36, w = 0.26) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), rubberMat);
    tire.rotation.z = Math.PI / 2;
    wg.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 10), rimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    wg.position.set(x, y, z);
    group.add(wg);
    wheels.push(wg);
  };

  const addShadow = (w: number, l: number) => {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(w, l),
      new THREE.MeshBasicMaterial({ map: textures.shadowMap, transparent: true, depthWrite: false, opacity: 0.65 })
    );
    s.rotation.x = -Math.PI / 2;
    s.position.y = 0.02;
    group.add(s);
  };

  if (kind === 'sedan') {
    const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    const bodyMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.25, clearcoat: 0.9 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.58, 4.3), bodyMat);
    chassis.position.set(0, 0.56, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.54, 2.2), bodyMat);
    cabin.position.set(0, 1.06, 0.1);
    cabin.castShadow = true;
    group.add(cabin);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.42, 2.02), glassMat);
    glassBand.position.set(0, 1.05, 0.1);
    group.add(glassBand);

    // Front headlights (-Z) & rear brake lights (+Z)
    for (const lx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), hlMat);
      hl.position.set(lx, 0.62, -2.14);
      group.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tlMat);
      tl.position.set(lx, 0.64, 2.14);
      group.add(tl);
    }

    addWheel(-0.92, 0.34, -1.32, 0.34, 0.24);
    addWheel(0.92, 0.34, -1.32, 0.34, 0.24);
    addWheel(-0.92, 0.34, 1.32, 0.34, 0.24);
    addWheel(0.92, 0.34, 1.32, 0.34, 0.24);
    addShadow(2.4, 4.9);

    return { group, wheels, headlightMats, taillightMats, halfW: 0.94, halfL: 2.18 };
  }

  if (kind === 'suv') {
    const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    const bodyMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.28, clearcoat: 0.85 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.72, 4.75), bodyMat);
    chassis.position.set(0, 0.72, 0);
    chassis.castShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.70, 3.1), bodyMat);
    cabin.position.set(0, 1.38, 0.42);
    cabin.castShadow = true;
    group.add(cabin);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.54, 2.86), glassMat);
    glassBand.position.set(0, 1.38, 0.42);
    group.add(glassBand);

    for (const rx of [-0.74, 0.74]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.5), rimMat);
      rail.position.set(rx, 1.77, 0.48);
      group.add(rail);
    }

    for (const lx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), hlMat);
      hl.position.set(lx, 0.78, -2.37);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.20, 0.08), tlMat);
      tl.position.set(lx, 0.88, 2.37);
      group.add(tl);
    }

    addWheel(-1.0, 0.42, -1.48, 0.42, 0.28);
    addWheel(1.0, 0.42, -1.48, 0.42, 0.28);
    addWheel(-1.0, 0.42, 1.48, 0.42, 0.28);
    addWheel(1.0, 0.42, 1.48, 0.42, 0.28);
    addShadow(2.6, 5.4);

    return { group, wheels, headlightMats, taillightMats, halfW: 1.02, halfL: 2.38 };
  }

  if (kind === 'truck') {
    const cabColor = TRUCK_CAB_COLORS[Math.floor(Math.random() * TRUCK_CAB_COLORS.length)];
    const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, metalness: 0.35, roughness: 0.35 });
    const boxMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', metalness: 0.15, roughness: 0.62 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 8.2), rubberMat);
    chassis.position.set(0, 0.62, 0);
    group.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.05, 2.15), cabMat);
    cab.position.set(0, 1.85, -3.0);
    cab.castShadow = true;
    group.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.82, 0.12), glassMat);
    windshield.position.set(0, 2.25, -4.05);
    group.add(windshield);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.65, 5.85), boxMat);
    cargo.position.set(0, 2.15, 1.15);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 5.6), stripeMat);
    sideStripe.position.set(0, 2.35, 1.15);
    group.add(sideStripe);

    for (const lx of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.08), hlMat);
      hl.position.set(lx, 1.15, -4.08);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.1), tlMat);
      tl.position.set(lx, 0.92, 4.1);
      group.add(tl);
    }

    addWheel(-1.12, 0.48, -2.9, 0.48, 0.3);
    addWheel(1.12, 0.48, -2.9, 0.48, 0.3);
    addWheel(-1.12, 0.48, 1.5, 0.48, 0.32);
    addWheel(1.12, 0.48, 1.5, 0.48, 0.32);
    addWheel(-1.12, 0.48, 2.8, 0.48, 0.32);
    addWheel(1.12, 0.48, 2.8, 0.48, 0.32);
    addShadow(3.0, 9.2);

    return { group, wheels, headlightMats, taillightMats, halfW: 1.22, halfL: 4.12 };
  }

  if (kind === 'bus') {
    const color = BUS_COLORS[Math.floor(Math.random() * BUS_COLORS.length)];
    const bodyMat = new THREE.MeshPhysicalMaterial({ color, metalness: 0.28, roughness: 0.32, clearcoat: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.65, 10.6), bodyMat);
    body.position.set(0, 1.78, 0);
    body.castShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.22, 10.3), trimMat);
    roof.position.set(0, 3.16, 0);
    group.add(roof);

    // AC pods on roof
    for (const az of [-2.2, 1.8]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 1.8), trimMat);
      ac.position.set(0, 3.38, az);
      group.add(ac);
    }

    // Panoramic tinted windows band
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.54, 1.05, 9.9), glassMat);
    winBand.position.set(0, 2.22, -0.1);
    group.add(winBand);

    // Front destination LED sign
    const signMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.08), signMat);
    sign.position.set(0, 2.86, -5.31);
    group.add(sign);

    for (const lx of [-0.9, 0.9]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.08), hlMat);
      hl.position.set(lx, 0.92, -5.31);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.08), tlMat);
      tl.position.set(lx, 1.05, 5.31);
      group.add(tl);
    }

    addWheel(-1.2, 0.48, -3.2, 0.48, 0.32);
    addWheel(1.2, 0.48, -3.2, 0.48, 0.32);
    addWheel(-1.2, 0.48, 2.4, 0.48, 0.32);
    addWheel(1.2, 0.48, 2.4, 0.48, 0.32);
    addWheel(-1.2, 0.48, 3.6, 0.48, 0.32);
    addWheel(1.2, 0.48, 3.6, 0.48, 0.32);
    addShadow(3.1, 11.4);

    return { group, wheels, headlightMats, taillightMats, halfW: 1.25, halfL: 5.32 };
  }

  // Construction roadblock barrier with flashing amber beacon + cones
  const barrierMat = new THREE.MeshStandardMaterial({
    map: textures.barrierMap,
    roughness: 0.78,
    metalness: 0.1,
  });
  const block = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.05, 0.72), barrierMat);
  block.position.set(0, 0.525, 0);
  block.castShadow = true;
  group.add(block);

  const beaconMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), beaconMat);
  beacon.position.set(0, 1.22, 0);
  group.add(beacon);

  const coneMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.5 });
  for (const cx of [-1.05, 1.05]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 10), coneMat);
    cone.position.set(cx, 0.325, 0.72);
    group.add(cone);
  }
  addShadow(2.9, 2.0);

  return { group, wheels, headlightMats, taillightMats, beacon, halfW: 1.24, halfL: 0.6 };
}

export function createCoinMesh(): THREE.Group {
  const g = new THREE.Group();

  const poopMat = new THREE.MeshPhysicalMaterial({
    color: '#3f1e0a',
    metalness: 0.08,
    roughness: 0.22,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
    emissive: '#220e04',
    emissiveIntensity: 0.22,
  });

  const darkCreaseMat = new THREE.MeshStandardMaterial({
    color: '#2a1205',
    metalness: 0.04,
    roughness: 0.42,
  });

  // 3 stacked soft-serve swirl tiers
  const bottomTier = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.16, 12, 22), poopMat);
  bottomTier.rotation.x = Math.PI / 2;
  bottomTier.position.y = -0.22;
  bottomTier.castShadow = true;
  g.add(bottomTier);

  // Solid base fill so it doesn't look hollow underneath
  const baseFill = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.22, 16), darkCreaseMat);
  baseFill.position.y = -0.26;
  g.add(baseFill);

  const midTier = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.145, 12, 20), poopMat);
  midTier.rotation.x = Math.PI / 2;
  midTier.position.y = 0.01;
  midTier.castShadow = true;
  g.add(midTier);

  const topTier = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.115, 10, 18), poopMat);
  topTier.rotation.x = Math.PI / 2;
  topTier.position.y = 0.21;
  topTier.castShadow = true;
  g.add(topTier);

  // Curled soft-serve tip on top
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), poopMat);
  tip.position.set(0.03, 0.37, 0);
  tip.rotation.z = -0.35;
  g.add(tip);

  // Cute googly cartoon eyes & smile facing the player (+Z)
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#111827' });

  for (const ex of [-0.125, 0.125]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), eyeWhiteMat);
    eye.scale.set(0.95, 1.08, 0.55);
    eye.position.set(ex, 0.03, 0.355);
    g.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), pupilMat);
    pupil.scale.set(1, 1, 0.5);
    pupil.position.set(ex, 0.025, 0.398);
    g.add(pupil);
  }

  // Happy mouth curve
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 6, 12, Math.PI), eyeWhiteMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.09, 0.468);
  g.add(smile);

  // Subtle green-yellow stink wisps floating above
  const stinkMat = new THREE.MeshBasicMaterial({
    color: '#a3e635',
    transparent: true,
    opacity: 0.65,
  });
  for (const [sx, sy, sz, rot] of [
    [-0.18, 0.52, -0.02, 0.25],
    [0.19, 0.57, 0.04, -0.22],
  ] as Array<[number, number, number, number]>) {
    const wisp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.24, 6), stinkMat);
    wisp.position.set(sx, sy, sz);
    wisp.rotation.z = rot;
    g.add(wisp);
  }

  g.scale.setScalar(1.12);
  return g;
}

export function createStreetlight(side: -1 | 1): { group: THREE.Group; bulbMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const timberMat = new THREE.MeshStandardMaterial({ color: '#5c3b1e', roughness: 0.92, metalness: 0.04 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#292524', metalness: 0.72, roughness: 0.5 });

  // Rugged timber trail post
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 5.4, 7), timberMat);
  pole.position.y = 2.7;
  group.add(pole);

  // Diagonal wooden brace arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), timberMat);
  arm.position.set(-side * 0.65, 5.1, 0);
  group.add(arm);

  // Hanging iron lantern cap
  const fixture = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), ironMat);
  fixture.position.set(-side * 1.25, 4.92, 0);
  group.add(fixture);

  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), bulbMat);
  bulb.position.set(-side * 1.25, 4.68, 0);
  group.add(bulb);

  return { group, bulbMat };
}

export function createTree(variant: number): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d321c', roughness: 0.95 });
  const greens = ['#2b4c24', '#395a2a', '#4a612c', '#264222'];
  const leafMat = new THREE.MeshStandardMaterial({
    color: greens[variant % greens.length],
    roughness: 0.9,
  });

  if (variant % 3 !== 2) {
    // Tall mountain pine conifer
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 2.8, 7), trunkMat);
    trunk.position.y = 1.4;
    g.add(trunk);

    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(2.25, 3.8, 7), leafMat);
    cone1.position.y = 3.5;
    g.add(cone1);

    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.65, 3.3, 7), leafMat);
    cone2.position.y = 5.6;
    g.add(cone2);

    const cone3 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.5, 7), leafMat);
    cone3.position.y = 7.2;
    g.add(cone3);
  } else {
    // Hardy hillside shrub-tree
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 7), trunkMat);
    trunk.position.y = 1.1;
    g.add(trunk);

    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), leafMat);
    crown1.position.set(0, 3.2, 0);
    g.add(crown1);

    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), leafMat);
    crown2.position.set(0.65, 3.9, 0.45);
    g.add(crown2);
  }
  return g;
}

export function createMountainBoulder(variant: number): THREE.Group {
  const g = new THREE.Group();
  const colors = ['#6b523e', '#5d4a3b', '#785a42', '#4f433a'];
  const rockMat = new THREE.MeshStandardMaterial({
    color: colors[variant % colors.length],
    roughness: 0.96,
    metalness: 0.04,
    flatShading: true,
  });

  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (variant % 3) * 0.55, 0), rockMat);
  mainRock.scale.set(1.25, 0.85, 1.05);
  mainRock.rotation.set(variant * 0.7, variant * 1.1, variant * 0.3);
  mainRock.position.y = 0.75;
  g.add(mainRock);

  const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), rockMat);
  sideRock.scale.set(1.1, 0.7, 1.2);
  sideRock.position.set((variant % 2 === 0 ? 1 : -1) * 1.2, 0.35, 0.6);
  g.add(sideRock);

  return g;
}

export function createOverheadGantry(textures: ProceduralTexturePack): THREE.Group {
  const g = new THREE.Group();
  const timberMat = new THREE.MeshStandardMaterial({ color: '#4d3018', roughness: 0.94, metalness: 0.03 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#a17a4d', roughness: 0.92 });

  // Heavy rustic log pillars on both sides of the dirt road
  for (const sx of [-6.2, 6.2]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 7.6, 8), timberMat);
    leg.position.set(sx, 3.8, 0);
    g.add(leg);

    // Stone collar base
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.78, 0.85, 7),
      new THREE.MeshStandardMaterial({ color: '#5c4b3c', roughness: 0.96, flatShading: true })
    );
    base.position.set(sx, 0.42, 0);
    g.add(base);
  }

  // Thick timber crossbeam
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 14.2, 8), timberMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(0, 7.3, 0);
  g.add(beam);

  // Wooden brace ropes
  for (const rx of [-3.6, 3.6]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.18), ropeMat);
    tie.position.set(rx, 6.9, 0.32);
    g.add(tie);
  }

  const signMat = new THREE.MeshStandardMaterial({
    map: textures.gantryMap,
    emissive: '#fef3c7',
    emissiveMap: textures.gantryMap,
    emissiveIntensity: 0.16,
    roughness: 0.78,
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.0, 0.26), signMat);
  sign.position.set(0, 6.55, 0.34);
  g.add(sign);

  return g;
}
