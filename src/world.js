import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS, TRACK } from './cars.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

function dequantizeGeometry(geometry) {
  // Sketchfab's optimized exports store positions/normals as normalized
  // Int16 attributes with the real transform on the node. Baking matrixWorld
  // into those integer arrays silently loses scale, so convert to float first.
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    if (!attribute.normalized) continue;
    const itemSize = attribute.itemSize;
    const values = new Float32Array(attribute.count * itemSize);
    for (let i = 0; i < attribute.count; i++) {
      for (let c = 0; c < itemSize; c++) {
        values[i * itemSize + c] = attribute.getComponent(i, c);
      }
    }
    geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize, false));
  }
  return geometry;
}

function canvasTexture(width, height, draw, { repeat = [1, 1], srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function noiseAsphaltTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#17191c';
    ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 34;
      img.data[i] = clamp(img.data[i] + n, 0, 255);
      img.data[i + 1] = clamp(img.data[i + 1] + n, 0, 255);
      img.data[i + 2] = clamp(img.data[i + 2] + n, 0, 255);
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(${100 + Math.random() * 80},${100 + Math.random() * 80},${105 + Math.random() * 80},${rnd(0.03, 0.16)})`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, rnd(0.5, 2.3), 0, Math.PI * 2);
      ctx.fill();
    }
    // Faint rubber lines and seams keep the surface from reading as flat paint.
    ctx.strokeStyle = 'rgba(5,6,7,0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, 0);
      ctx.bezierCurveTo(Math.random() * w, h * 0.3, Math.random() * w, h * 0.7, Math.random() * w, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(240,240,240,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
  }, { repeat: [5, 140] });
}

function stripeTexture() {
  return canvasTexture(1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#15161a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff5a24';
    ctx.fillRect(0, 0, 22, h);
    ctx.fillStyle = '#e5dfd0';
    ctx.font = '700 44px "Barlow Condensed", sans-serif';
    ctx.letterSpacing = '3px';
    const words = ['APEX FUEL', 'NIGHT SHIFT', '1320 FT', 'NO PREP', 'REDLINE OIL'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(235,234,222,0.72)' : 'rgba(255,90,36,0.82)';
      ctx.fillText(words[i], 55 + i * 205, 82);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 0; x < w; x += 22) ctx.fillRect(x, 0, 10, 10);
  }, { repeat: [16, 1] });
}

function bannerTexture(title, subtitle, accent = '#ff5a24') {
  return canvasTexture(1024, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(190, 0); ctx.lineTo(110, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#050608';
    for (let i = -2; i < 8; i++) {
      ctx.save();
      ctx.translate(i * 42, 0);
      ctx.rotate(-0.35);
      ctx.fillRect(0, -30, 12, h + 70);
      ctx.restore();
    }
    ctx.fillStyle = '#f2eedf';
    ctx.font = '700 94px "Bebas Neue", "Arial Narrow", sans-serif';
    ctx.fillText(title, 225, 120);
    ctx.fillStyle = 'rgba(242,238,223,0.5)';
    ctx.font = '500 23px "Barlow Condensed", sans-serif';
    ctx.fillText(subtitle, 230, 154);
    ctx.strokeStyle = 'rgba(255,255,255,0.17)';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, w - 20, h - 20);
  });
}

function checkerTexture() {
  return canvasTexture(512, 128, (ctx, w, h) => {
    const c = 32;
    for (let y = 0; y < h / c; y++) {
      for (let x = 0; x < w / c; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#e6e1d2' : '#0b0c0e';
        ctx.fillRect(x * c, y * c, c, c);
      }
    }
    ctx.fillStyle = 'rgba(255,90,36,0.85)';
    ctx.fillRect(0, h - 8, w, 8);
  });
}

function stagingTexture() {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.font = '700 132px "Bebas Neue", "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(238,233,215,0.65)';
    ctx.fillText('STAGING', w / 2, 142);
    ctx.font = '500 32px "Barlow Condensed", sans-serif';
    ctx.fillStyle = 'rgba(255,90,36,0.8)';
    ctx.fillText('SECTOR 09  //  NO PREP  //  1320 FT', w / 2, 201);
  });
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.qualityScale = 1;
    this.quality = 'auto';
    this.lastFrame = performance.now();
    this.frameAvg = 16;
    this.qualityTimer = 0;
    this.elapsed = 0;
    this.mode = 'menu';
    this.menuOrbit = 0;
    this.menuOrbitTarget = 0;
    this.camMode = 0;
    this.camPos = new THREE.Vector3(3, 2, -4);
    this.camLook = new THREE.Vector3(0, 0.7, 0);
    this.shake = 0;
    this.smokeAccumulator = 0;
    this.templates = new Map();
    this.vehicles = { player: null, rival: null };
    this.menuCarIndex = 0;
    this.loader = new GLTFLoader();
    this.flameTimer = 0;
    this.treeState = { pre: [], amber: [], green: false, red: false };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070b);
    this.scene.fog = new THREE.FogExp2(0x06080c, 0.00172);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.12, 950);
    this.camera.position.set(3, 2, -4);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setClearColor(0x05070b, 1);
    this.resize();

    this.smokeTexture = radialTexture('rgba(220,217,207,0.8)', 'rgba(220,217,207,0)');
    this.glowTexture = radialTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)', 128);
    this.shadowTexture = radialTexture('rgba(0,0,0,0.72)', 'rgba(0,0,0,0)', 256);
  }

  async init() {
    this.makeEnvironment();
    this.makeSky();
    this.makeLights();
    this.makeTrack();
    this.makeCity();
    this.makeGrandstands();
    this.makeFloodlights();
    this.makeGantries();
    this.makeTree();
    this.makeDetails();
    this.makeParticles();
    this.renderer.render(this.scene, this.camera);
  }

  makeEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileCubemapShader();
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x020305);
    const geo = new THREE.PlaneGeometry(1, 1);
    const add = (w, h, color, x, y, z, rx, ry) => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      mesh.scale.set(w, h, 1);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, 0);
      env.add(mesh);
    };
    add(9, 3.5, 0xdfe7ff, 0, 6, -7, 0, 0);
    add(3.5, 7, 0xff5a24, -7, 2.5, 3, 0, Math.PI / 2);
    add(3.5, 7, 0x2396ff, 7, 2.5, 2, 0, -Math.PI / 2);
    add(4.5, 1.4, 0xffb15a, 0, 1.4, 7, 0, Math.PI);
    add(12, 10, 0x070b12, 0, 0, 0, 0, 0);
    add(2, 8, 0x9c1d0a, -3.5, 3.4, 7.4, 0, Math.PI);
    const envMap = pmrem.fromScene(env, 0.04).texture;
    this.scene.environment = envMap;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();
  }

  makeSky() {
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {},
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vPos;
        void main() {
          float h = vPos.y;
          vec3 bottom = vec3(0.055, 0.038, 0.036);
          vec3 horizon = vec3(0.095, 0.052, 0.045);
          vec3 top = vec3(0.008, 0.014, 0.026);
          vec3 col = mix(bottom, horizon, smoothstep(-0.12, 0.09, h));
          col = mix(col, top, smoothstep(0.08, 0.72, h));
          float cityGlow = pow(max(0.0, 1.0 - abs(h) * 5.0), 4.0);
          col += vec3(0.21, 0.055, 0.012) * cityGlow * 0.55;
          float band = exp(-pow((h - 0.06) * 16.0, 2.0));
          col += vec3(0.028, 0.018, 0.028) * band;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(680, 32, 18), skyMat);
    this.sky.frustumCulled = false;
    this.skyGroup.add(this.sky);

    const starGeo = new THREE.BufferGeometry();
    const stars = [];
    for (let i = 0; i < 380; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(rnd(0.02, 0.92));
      const r = 580;
      stars.push(Math.sin(phi) * Math.cos(theta) * r, Math.cos(phi) * r, Math.sin(phi) * Math.sin(theta) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xcfe0ff,
      size: 1.7,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.skyGroup.add(this.stars);

    const moon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture('rgba(235,242,255,0.96)', 'rgba(150,184,255,0)', 256),
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    }));
    moon.position.set(-240, 170, -430);
    moon.scale.set(70, 70, 1);
    this.skyGroup.add(moon);
    this.moon = moon;
  }

  makeLights() {
    this.scene.add(new THREE.HemisphereLight(0x6e8bb7, 0x130c08, 1.2));
    const key = new THREE.DirectionalLight(0xdbe7ff, 2.1);
    key.position.set(-10, 22, 18);
    this.scene.add(key);
    const warm = new THREE.DirectionalLight(0xffa06a, 1.5);
    warm.position.set(13, 8, -22);
    this.scene.add(warm);
    const startGlow = new THREE.PointLight(0xff6a32, 95, 45, 2);
    startGlow.position.set(0, 7, -1);
    this.scene.add(startGlow);
    const coolFill = new THREE.PointLight(0x2f8fff, 48, 60, 2);
    coolFill.position.set(-8, 5, 6);
    this.scene.add(coolFill);

    // Soft, fake floodlight pools keep the asphalt from reading as a black void.
    const poolMat = new THREE.MeshBasicMaterial({
      map: this.glowTexture,
      color: 0xffc693,
      transparent: true,
      opacity: 0.09,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(28, 34), poolMat.clone());
      pool.material.opacity = 0.055 + Math.random() * 0.035;
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(i % 2 ? 7 : -7, 0.018, 20 - i * 58);
      this.scene.add(pool);
    }
  }

  makeTrack() {
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x24262a,
      map: noiseAsphaltTexture(),
      roughness: 0.58,
      metalness: 0.22,
      envMapIntensity: 0.85,
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 950), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -170);
    this.scene.add(road);

    const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.84 });
    for (const x of [-14.3, 14.3]) {
      const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(5, 950), shoulderMat);
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(x, -0.005, -170);
      this.scene.add(shoulder);
    }

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xd8d5c8 });
    const laneLine = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 950), lineMat);
    laneLine.rotation.x = -Math.PI / 2;
    laneLine.position.set(0, 0.014, -170);
    this.scene.add(laneLine);
    for (const x of [-8.1, 8.1]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 950), lineMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(x, 0.014, -170);
      this.scene.add(edge);
    }

    // Rumble strips.
    const rumbleTex = canvasTexture(64, 64, (ctx, w, h) => {
      ctx.fillStyle = '#ff5a24'; ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#e4ddcc'; ctx.fillRect(0, h / 2, w, h / 2);
    }, { repeat: [1, 100] });
    const rumbleMat = new THREE.MeshStandardMaterial({ map: rumbleTex, roughness: 0.6 });
    for (const x of [-10.15, 10.15]) {
      const rumble = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 950), rumbleMat);
      rumble.rotation.x = -Math.PI / 2;
      rumble.position.set(x, 0.013, -170);
      this.scene.add(rumble);
    }

    // Wet patches/lane reflections.
    const wetMat = new THREE.MeshPhysicalMaterial({
      color: 0x090b0d,
      roughness: 0.08,
      metalness: 0.92,
      transparent: true,
      opacity: 0.52,
      envMapIntensity: 1.8,
      depthWrite: false,
    });
    for (const x of [-4.9, 4.9]) {
      const wet = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 950), wetMat);
      wet.rotation.x = -Math.PI / 2;
      wet.position.set(x, 0.011, -170);
      this.scene.add(wet);
    }

    // Burnout boxes.
    const burnoutMat = new THREE.MeshPhysicalMaterial({
      color: 0x070809, roughness: 0.12, metalness: 0.65,
      transparent: true, opacity: 0.8, envMapIntensity: 1.4,
    });
    for (const x of [-TRACK.laneOffset, TRACK.laneOffset]) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 8), burnoutMat);
      box.rotation.x = -Math.PI / 2;
      box.position.set(x, 0.016, 5.2);
      this.scene.add(box);
    }

    const startLine = new THREE.Mesh(new THREE.PlaneGeometry(19.4, 0.36), new THREE.MeshBasicMaterial({ color: 0xf3efdf }));
    startLine.rotation.x = -Math.PI / 2;
    startLine.position.set(0, 0.025, 0);
    this.scene.add(startLine);
    const startOrange = new THREE.Mesh(new THREE.PlaneGeometry(19.4, 0.11), new THREE.MeshBasicMaterial({ color: 0xff5a24 }));
    startOrange.rotation.x = -Math.PI / 2;
    startOrange.position.set(0, 0.026, 0.31);
    this.scene.add(startOrange);

    const finishTex = checkerTexture();
    const finish = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.8), new THREE.MeshBasicMaterial({ map: finishTex }));
    finish.rotation.x = -Math.PI / 2;
    finish.position.set(0, 0.027, -TRACK.quarterMile);
    this.scene.add(finish);

    const staging = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.75), new THREE.MeshBasicMaterial({
      map: stagingTexture(), transparent: true, depthWrite: false,
    }));
    staging.rotation.x = -Math.PI / 2;
    staging.position.set(0, 0.028, 15.5);
    this.scene.add(staging);

    // Tire marks just off the line.
    const markTex = canvasTexture(256, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        ctx.strokeStyle = `rgba(2,2,2,${rnd(0.16, 0.42)})`;
        ctx.lineWidth = rnd(3, 10);
        ctx.beginPath();
        ctx.moveTo(w / 2 + rnd(-35, 35), 0);
        ctx.bezierCurveTo(rnd(0, w), h * 0.4, rnd(0, w), h * 0.7, w / 2 + rnd(-35, 35), h);
        ctx.stroke();
      }
    });
    for (const x of [-TRACK.laneOffset, TRACK.laneOffset]) {
      const marks = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 15), new THREE.MeshBasicMaterial({
        map: markTex, transparent: true, opacity: 0.6, depthWrite: false,
      }));
      marks.rotation.x = -Math.PI / 2;
      marks.position.set(x, 0.022, 2.2);
      this.scene.add(marks);
    }

    // Concrete lane walls.
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.8, metalness: 0.16 });
    for (const x of [-10.7, 10.7]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 950), wallMat);
      wall.position.set(x, 0.55, -170);
      this.scene.add(wall);
      const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 950), new THREE.MeshBasicMaterial({ color: x < 0 ? 0xff5a24 : 0x43b5ff }));
      glowBar.position.set(x, 1.08, -170);
      this.scene.add(glowBar);
    }

    const stripe = stripeTexture();
    const stripeMat = new THREE.MeshBasicMaterial({ map: stripe, transparent: true });
    for (const side of [-1, 1]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(950, 0.62), stripeMat);
      banner.position.set(side * 10.49, 0.8, -170);
      banner.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(banner);
    }
  }

  makeCity() {
    const buildingGeos = [];
    const windowGeos = [];
    const neonOrange = [];
    const neonBlue = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      const z = rnd(-650, 230);
      const w = rnd(8, 24);
      const d = rnd(10, 30);
      const h = rnd(12, 70) * (Math.abs(z) > 300 ? 1.2 : 1);
      const x = side * rnd(34, 105);
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(x, h / 2, z);
      buildingGeos.push(geo);
      if (Math.abs(z) < 500) {
        const count = Math.floor(rnd(4, 12));
        for (let k = 0; k < count; k++) {
          const wy = rnd(4, h - 2);
          const wx = x - side * (w / 2 + 0.01);
          const wg = new THREE.BoxGeometry(0.11, rnd(0.2, 0.85), rnd(0.5, 1.8));
          wg.translate(wx, wy, z + rnd(-d / 2 + 1, d / 2 - 1));
          windowGeos.push(wg);
        }
        if (h > 32) {
          const ng = new THREE.BoxGeometry(0.18, h * 0.65, 0.18);
          ng.translate(x - side * (w / 2 + 0.12), h * 0.5, z + d / 2 - 0.5);
          (i % 3 ? neonBlue : neonOrange).push(ng);
        }
      }
    }

    // Skyline beyond the start line.
    for (let i = 0; i < 13; i++) {
      const w = rnd(15, 34);
      const h = rnd(35, 100);
      const d = rnd(12, 24);
      const x = rnd(-160, 160);
      const z = rnd(240, 370);
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(x, h / 2, z);
      buildingGeos.push(geo);
      for (let k = 0; k < 8; k++) {
        const wg = new THREE.BoxGeometry(0.18, rnd(0.4, 1.5), rnd(0.8, 2.4));
        wg.translate(x + rnd(-w / 2, w / 2), rnd(8, h - 3), z - d / 2 - 0.02);
        windowGeos.push(wg);
      }
    }

    const buildings = new THREE.Mesh(
      mergeGeometries(buildingGeos, false),
      new THREE.MeshStandardMaterial({ color: 0x070c13, roughness: 0.9, metalness: 0.1 })
    );
    this.scene.add(buildings);
    const windows = new THREE.Mesh(
      mergeGeometries(windowGeos, false),
      new THREE.MeshBasicMaterial({ color: 0xffbd74, transparent: true, opacity: 0.62 })
    );
    this.scene.add(windows);
    if (neonBlue.length) {
      const blue = new THREE.Mesh(mergeGeometries(neonBlue, false), new THREE.MeshBasicMaterial({ color: 0x1f8cbf }));
      this.scene.add(blue);
    }
    if (neonOrange.length) {
      const orange = new THREE.Mesh(mergeGeometries(neonOrange, false), new THREE.MeshBasicMaterial({ color: 0xff4a18 }));
      this.scene.add(orange);
    }
    dummy.dispose?.();
  }

  makeGrandstands() {
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.78, metalness: 0.2 });
    const crowdGeo = new THREE.BoxGeometry(0.24, 0.46, 0.24);
    const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    const crowd = new THREE.InstancedMesh(crowdGeo, crowdMat, 360);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    let ci = 0;
    for (const side of [-1, 1]) {
      for (let step = 0; step < 6; step++) {
        const tier = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 58), stepMat);
        tier.position.set(side * (15.2 + step * 2.08), 0.45 + step * 0.82, 48);
        this.scene.add(tier);
        for (let p = 0; p < 30; p++) {
          if (ci >= 360) break;
          const x = side * (15.2 + step * 2.08) + rnd(-0.75, 0.75);
          const z = rnd(21, 75);
          matrix.makeTranslation(x, 0.9 + step * 0.82 + 0.24, z);
          crowd.setMatrixAt(ci, matrix);
          const palette = [0xff5a24, 0x263c54, 0x191b1f, 0xcbbda1, 0x224f6a, 0x6c1b14];
          color.setHex(palette[Math.floor(Math.random() * palette.length)]);
          crowd.setColorAt(ci, color);
          ci++;
        }
      }
      const base = new THREE.Mesh(new THREE.BoxGeometry(13, 1.1, 58), stepMat);
      base.position.set(side * 20.5, 0.55, 48);
      this.scene.add(base);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(52, 1.4), new THREE.MeshBasicMaterial({ map: bannerTexture('APEX NIGHTS', 'INDUSTRIAL STRIP 09', '#ff5a24') }));
      banner.position.set(side * 14.1, 2.4, 48);
      banner.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.scene.add(banner);
    }
    crowd.instanceMatrix.needsUpdate = true;
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
    this.scene.add(crowd);
  }

  makeFloodlights() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.55, metalness: 0.6 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe0ae });
    const positions = [];
    for (let i = 0; i < 9; i++) {
      positions.push([i % 2 ? 17 : -17, 15 - i * 54]);
    }
    positions.forEach(([x, z], i) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 12.5, 8), poleMat);
      pole.position.set(x, 6.25, z);
      this.scene.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 0.22), poleMat);
      head.position.set(x, 12.6, z);
      this.scene.add(head);
      for (let k = 0; k < 4; k++) {
        const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.22), lampMat);
        lamp.position.set(x - 1.1 + k * 0.73, 12.58, z + 0.13);
        this.scene.add(lamp);
      }
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture, color: 0xffd5a0, transparent: true,
        opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      halo.position.set(x, 12.6, z + 0.4);
      halo.scale.set(7, 7, 1);
      this.scene.add(halo);

      if (i < 5) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(4.2, 11.8, 16, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xffca89, transparent: true, opacity: 0.018,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
          })
        );
        cone.position.set(x, 6.7, z);
        cone.rotation.z = Math.PI;
        this.scene.add(cone);
      }
    });
  }

  makeGantries() {
    const metal = new THREE.MeshStandardMaterial({ color: 0x1a1e23, roughness: 0.42, metalness: 0.7 });
    const startBanner = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.5), new THREE.MeshBasicMaterial({
      map: bannerTexture('MIDNIGHT APEX', 'OUTLAW 1/4 MILE  //  SECTOR 09', '#ff5a24'),
    }));
    startBanner.position.set(0, 7.1, 8.7);
    startBanner.rotation.y = Math.PI;
    this.scene.add(startBanner);
    for (const x of [-10.4, 10.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 8.1, 0.38), metal);
      post.position.set(x, 4.05, 8.7);
      this.scene.add(post);
      const diagonal = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.2, 0.15), metal);
      diagonal.position.set(x * 0.94, 6.6, 8.7);
      diagonal.rotation.z = x > 0 ? 0.38 : -0.38;
      this.scene.add(diagonal);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.2, 0.32, 0.32), metal);
    beam.position.set(0, 8.13, 8.7);
    this.scene.add(beam);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(20, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: 0xff5a24 }));
    glow.position.set(0, 8.33, 8.7);
    this.scene.add(glow);

    const finishBanner = new THREE.Mesh(new THREE.PlaneGeometry(17, 2.2), new THREE.MeshBasicMaterial({
      map: bannerTexture('FINISH', '1320 FT  //  MIDNIGHT APEX', '#e8e2d0'),
    }));
    finishBanner.position.set(0, 6.65, -TRACK.quarterMile - 0.8);
    this.scene.add(finishBanner);
    for (const x of [-9.8, 9.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.5, 0.35), metal);
      post.position.set(x, 3.75, -TRACK.quarterMile - 0.8);
      this.scene.add(post);
    }
    const finishBeam = new THREE.Mesh(new THREE.BoxGeometry(20, 0.3, 0.3), metal);
    finishBeam.position.set(0, 7.55, -TRACK.quarterMile - 0.8);
    this.scene.add(finishBeam);
    const finishGlow = new THREE.Mesh(new THREE.BoxGeometry(19, 0.055, 0.055), new THREE.MeshBasicMaterial({ color: 0xe8e2d0 }));
    finishGlow.position.set(0, 7.73, -TRACK.quarterMile - 0.8);
    this.scene.add(finishGlow);

    // Timing tower by the finish.
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4.6, 10, 4.6), metal);
    tower.position.set(-14.8, 5, -TRACK.quarterMile + 7);
    this.scene.add(tower);
    const towerLight = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.15, 3.7), new THREE.MeshBasicMaterial({ color: 0xff5a24 }));
    towerLight.position.set(-14.8, 10.08, -TRACK.quarterMile + 7);
    this.scene.add(towerLight);
  }

  makeTree() {
    const group = new THREE.Group();
    group.position.set(0, 0, 1.05);
    this.scene.add(group);
    this.treeGroup = group;
    const metal = new THREE.MeshStandardMaterial({ color: 0x11151a, metalness: 0.8, roughness: 0.3 });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.9, 0.32), metal);
    pole.position.y = 2.45;
    group.add(pole);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.16, 3.8, 0.24), metal);
    housing.position.set(0, 3.48, 0.18);
    group.add(housing);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 3.55), new THREE.MeshBasicMaterial({ color: 0x030405 }));
    face.position.set(0, 3.48, 0.31);
    group.add(face);

    const bulbGeo = new THREE.SphereGeometry(0.135, 14, 10);
    const makeBulb = (color, y, pre = false) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1a1208, emissive: color, emissiveIntensity: 0.02,
        roughness: 0.28, metalness: 0.1,
      });
      const mesh = new THREE.Mesh(bulbGeo, mat);
      mesh.position.set(0, y, 0.35);
      group.add(mesh);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture, color, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      halo.position.set(0, y, 0.42);
      halo.scale.set(pre ? 0.55 : 1.45, pre ? 0.55 : 1.45, 1);
      group.add(halo);
      return { mesh, halo, mat };
    };

    this.treeBulbs = {
      pre: [makeBulb(0xdff2ff, 4.85, true), makeBulb(0xdff2ff, 4.45, true)],
      amber: [makeBulb(0xff9d16, 3.98), makeBulb(0xff9d16, 3.54), makeBulb(0xff9d16, 3.1)],
      green: makeBulb(0x4dff8c, 2.58),
      red: makeBulb(0xff2418, 2.12),
    };
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.18), new THREE.MeshBasicMaterial({ color: 0xe9e3d2 }));
    label.position.set(0, 2.98, 0.39);
    group.add(label);
  }

  makeDetails() {
    // Distance boards.
    const signs = [
      ['60 FT', -18.288],
      ['330 FT', -100.584],
      ['1/8 MILE', -201.168],
      ['1000 FT', -304.8],
      ['1/4 MILE', -TRACK.quarterMile],
    ];
    for (const [text, z] of signs) {
      const tex = canvasTexture(512, 160, (ctx, w, h) => {
        ctx.fillStyle = '#0b0e12'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ff5a24'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#f1ecdc'; ctx.font = '700 76px "Bebas Neue", sans-serif';
        ctx.textAlign = 'center'; ctx.fillText(text, w / 2, 100);
        ctx.fillStyle = 'rgba(255,90,36,0.8)'; ctx.font = '500 22px "Barlow Condensed", sans-serif';
        ctx.fillText('SECTOR 09', w / 2, 134);
      });
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.1, 8), new THREE.MeshStandardMaterial({ color: 0x24282d, metalness: 0.5, roughness: 0.5 }));
      post.position.set(-9.7, 1.05, z);
      this.scene.add(post);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      sign.position.set(-9.7, 2.0, z);
      this.scene.add(sign);
    }

    // Trackside cones.
    const coneGeo = new THREE.ConeGeometry(0.19, 0.52, 10);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff5a24, roughness: 0.55, emissive: 0x3a0b02, emissiveIntensity: 0.3 });
    const cones = new THREE.InstancedMesh(coneGeo, coneMat, 26);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      m.makeTranslation(side * rnd(10.9, 12.8), 0.26, rnd(-120, 60));
      cones.setMatrixAt(i, m);
    }
    this.scene.add(cones);

    // Tire stacks near the start, a little lived-in grit.
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const stack = new THREE.Group();
      const count = 2 + (i % 3);
      for (let k = 0; k < count; k++) {
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 8, 16), tireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.y = 0.15 + k * 0.24;
        stack.add(tire);
      }
      stack.position.set(i < 3 ? -13.3 : 13.3, 0, 16 + (i % 3) * 2.2);
      this.scene.add(stack);
    }
  }

  makeParticles() {
    const count = 110;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: this.smokeTexture },
        uColor: { value: new THREE.Color(0xd7d2c5) },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (280.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
          vAlpha = aAlpha;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          gl_FragColor = vec4(uColor, t.a * vAlpha);
        }
      `,
    });
    this.smoke = new THREE.Points(geo, mat);
    this.smoke.frustumCulled = false;
    this.scene.add(this.smoke);
    this.smokeData = Array.from({ length: count }, () => ({
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 0, alpha: 0,
    }));
    this.smokeCursor = 0;
    this.smokeGeo = geo;

    // Drifting atmospheric embers around the start area.
    const emberCount = 90;
    const ep = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      ep[i * 3] = rnd(-20, 20);
      ep[i * 3 + 1] = rnd(0.3, 9);
      ep[i * 3 + 2] = rnd(-45, 30);
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
    const embers = new THREE.Points(eg, new THREE.PointsMaterial({
      color: 0xff9b52, size: 0.045, transparent: true, opacity: 0.48,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(embers);
    this.embers = embers;
  }

  async loadCars(onProgress) {
    let done = 0;
    await Promise.all(CARS.map(async (car, index) => {
      const gltf = await this.loader.loadAsync(car.model);
      const template = this.prepareTemplate(gltf.scene, car);
      this.templates.set(car.id, template);
      done++;
      onProgress?.(done / CARS.length, car);
      if (index === 0) {
        this.setMenuCar(0);
      }
    }));
  }

  tuneMaterials(car, materials) {
    for (const { mat } of materials.values()) {
      mat.envMapIntensity = 1.22;
      if (mat.map) mat.map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      if (mat.name?.includes('Paint') || mat.name?.includes('Coloured')) {
        mat.metalness = 0.45;
        mat.roughness = 0.24;
        mat.clearcoat = 1;
        mat.clearcoatRoughness = 0.10;
        if (car.id === 'camaro') mat.color.setHex(0xb21117);
        if (car.id === 'mustang') mat.color.setHex(0xf06a16);
      }
      if (car.id === 'camaro') {
        if (mat.name?.includes('Rim')) {
          mat.color.setHex(0x89919a);
          mat.metalness = 0.82;
          mat.roughness = 0.3;
        }
        if (mat.name?.includes('Tire')) {
          mat.color.setHex(0x090a0b);
          mat.roughness = 0.55;
        }
        if (mat.name?.includes('Taillight') || mat.name?.includes('LightCluster')) {
          mat.emissive = new THREE.Color(0xff2d16);
          mat.emissiveIntensity = 0.85;
        }
      }
      if (car.id === 'mustang') {
        if (mat.name?.includes('Tire')) mat.roughness = 0.62;
        if (mat.name?.includes('Taillight')) {
          mat.emissive = new THREE.Color(0xff160c);
          mat.emissiveIntensity = 1.5;
        }
      }
      if (car.id === 'challenger') {
        if (mat.name === 'Meshpart6Mtl') {
          mat.color.setHex(0x101216);
          mat.metalness = 0.62;
          mat.roughness = 0.2;
          mat.clearcoat = 1;
          mat.clearcoatRoughness = 0.11;
        }
        if (mat.name === 'R1Mtl') {
          mat.emissive = new THREE.Color(0xff2010);
          mat.emissiveIntensity = 1.1;
        }
      }
    }
  }

  prepareTemplate(root, car) {
    root.updateMatrixWorld(true);
    const groups = new Map();
    root.traverse((object) => {
      if (!object.isMesh || !object.geometry) return;
      const material = Array.isArray(object.material) ? object.material[0] : object.material;
      if (!material) return;
      let geometry = object.geometry.clone();
      // Strip animated/skinning data: these cars are static props.
      for (const key of ['skinIndex', 'skinWeight', 'morphTarget0', 'tangent']) {
        if (geometry.attributes[key]) geometry.deleteAttribute(key);
      }
      dequantizeGeometry(geometry);
      geometry.applyMatrix4(object.matrixWorld);
      const signature = Object.keys(geometry.attributes).sort().join(',');
      const key = material.uuid + '|' + signature;
      if (!groups.has(key)) groups.set(key, { mat: material, geos: [], indexed: geometry.index !== null });
      const group = groups.get(key);
      if (group.indexed !== (geometry.index !== null)) {
        if (group.geos.length) {
          if (group.indexed) group.geos = group.geos.map((g) => g.toNonIndexed());
          else geometry = geometry.toNonIndexed();
        }
        group.indexed = false;
      }
      group.geos.push(geometry);
    });

    const merged = new THREE.Group();
    for (const { mat, geos } of groups.values()) {
      const geometry = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!geometry) continue;
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      merged.add(mesh);
    }
    this.tuneMaterials(car, groups);

    const box = new THREE.Box3().setFromObject(merged);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 4.6 / Math.max(size.x, size.z);
    merged.scale.setScalar(scale);
    merged.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    merged.updateMatrixWorld(true);
    const holder = new THREE.Group();
    holder.add(merged);
    holder.rotation.y = car.yaw || 0;
    return holder;
  }

  createVehicle(car, lane, tint = null) {
    const template = this.templates.get(car.id);
    if (!template) return null;
    const body = template.clone(true);
    // Object3D.copy() copies the quaternion but leaves the Euler cache stale,
    // so re-apply the yaw before update() starts writing body.rotation.x.
    body.rotation.set(0, car.yaw || 0, 0);
    const group = new THREE.Group();
    group.add(body);
    group.position.set(lane, 0, TRACK.startZ);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.9, 2.2),
      new THREE.MeshBasicMaterial({
        map: this.shadowTexture, transparent: true, opacity: 0.82,
        depthWrite: false, color: 0x000000,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.018;
    group.add(shadow);

    const groundGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 2.0),
      new THREE.MeshBasicMaterial({
        map: this.glowTexture, color: tint || car.accent, transparent: true,
        opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.y = 0.027;
    group.add(groundGlow);

    const headlightMat = new THREE.SpriteMaterial({
      map: this.glowTexture, color: 0xc9e2ff, transparent: true,
      opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    for (const x of [-0.6, 0.6]) {
      const glow = new THREE.Sprite(headlightMat);
      glow.position.set(x, 0.55, -2.24);
      glow.scale.set(0.8, 0.45, 1);
      group.add(glow);
    }

    const tailMat = new THREE.SpriteMaterial({
      map: this.glowTexture, color: 0xff2a12, transparent: true,
      opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    for (const x of [-0.66, 0.66]) {
      const glow = new THREE.Sprite(tailMat);
      glow.position.set(x, 0.58, 2.26);
      glow.scale.set(0.78, 0.48, 1);
      group.add(glow);
    }

    const flameGroup = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.ConeGeometry(0.115, 0.85, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff5a16, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    outer.rotation.x = Math.PI / 2;
    outer.position.set(-0.55, 0.34, 2.32);
    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.55, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe2a1, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    inner.rotation.x = Math.PI / 2;
    inner.position.set(-0.55, 0.34, 2.25);
    const flame2 = outer.clone();
    flame2.position.x = 0.55;
    const inner2 = inner.clone();
    inner2.position.x = 0.55;
    flameGroup.add(outer, inner, flame2, inner2);
    flameGroup.visible = false;
    group.add(flameGroup);

    this.scene.add(group);
    return {
      car,
      group,
      body,
      shadow,
      groundGlow,
      flameGroup,
      flames: [outer, inner, flame2, inner2],
      bodyBaseY: 0,
      pitch: 0,
      smokeTimer: 0,
    };
  }

  setMenuCar(index) {
    const car = CARS[index];
    if (!this.templates.get(car.id)) return;
    if (this.vehicles.player) this.scene.remove(this.vehicles.player.group);
    this.menuCarIndex = index;
    this.vehicles.player = this.createVehicle(car, -TRACK.laneOffset);
    if (this.treeGroup) this.treeGroup.visible = false;
    if (this.vehicles.rival) {
      this.vehicles.rival.group.visible = false;
    }
    this.mode = 'menu';
  }

  prepareRace(playerIndex, rivalIndex) {
    const playerCar = CARS[playerIndex];
    const rivalCar = CARS[rivalIndex];
    if (this.vehicles.player) this.scene.remove(this.vehicles.player.group);
    if (this.vehicles.rival) this.scene.remove(this.vehicles.rival.group);
    if (this.treeGroup) this.treeGroup.visible = true;
    this.vehicles.player = this.createVehicle(playerCar, -TRACK.laneOffset);
    this.vehicles.rival = this.createVehicle(rivalCar, TRACK.laneOffset);
    this.vehicles.player.group.visible = true;
    this.vehicles.rival.group.visible = true;
    this.mode = 'staging';
  }

  setTree(state) {
    this.treeState = state;
    const set = (bulb, on, color = 1) => {
      bulb.mat.emissiveIntensity = on ? 2.6 * color : 0.02;
      bulb.halo.material.opacity = on ? 0.9 * color : 0;
    };
    this.treeBulbs.pre.forEach((b, i) => set(b, state.pre?.[i]));
    this.treeBulbs.amber.forEach((b, i) => set(b, state.amber?.[i]));
    set(this.treeBulbs.green, state.green);
    set(this.treeBulbs.red, state.red);
  }

  flameBurst(strength = 1) {
    this.flameTimer = Math.max(this.flameTimer, 0.16 * strength);
    const p = this.vehicles.player;
    if (p) {
      p.flameGroup.visible = true;
      for (const f of p.flames) {
        f.material.opacity = 0.7 + Math.random() * 0.3;
        f.scale.set(rnd(0.75, 1.2), rnd(0.7, 1.3), rnd(0.7, 1.3));
      }
    }
    if (this.vehicles.rival) {
      this.vehicles.rival.flameGroup.visible = true;
      this.vehicles.rival.flameGroup.scale.setScalar(rnd(0.7, 1.05));
    }
  }

  spawnSmoke(vehicle, amount = 8, strength = 1) {
    if (!vehicle) return;
    const x = vehicle.group.position.x;
    const z = vehicle.group.position.z;
    for (let i = 0; i < amount; i++) {
      const d = this.smokeData[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.smokeData.length;
      d.pos.set(x + rnd(-1, 1), rnd(0.1, 0.4), z + rnd(1.1, 2.1));
      d.vel.set(rnd(-0.5, 0.5), rnd(0.3, 1.2), rnd(0.2, 1.5));
      d.life = d.maxLife = rnd(0.8, 1.9);
      d.size = rnd(16, 39) * strength;
      d.alpha = rnd(0.12, 0.28);
    }
  }

  updateSmoke(dt) {
    const pos = this.smokeGeo.attributes.position.array;
    const sizes = this.smokeGeo.attributes.aSize.array;
    const alphas = this.smokeGeo.attributes.aAlpha.array;
    for (let i = 0; i < this.smokeData.length; i++) {
      const d = this.smokeData[i];
      if (d.life > 0) {
        d.life -= dt;
        d.pos.addScaledVector(d.vel, dt);
        d.vel.multiplyScalar(0.985);
        d.vel.y += dt * 0.16;
        d.vel.x += Math.sin((d.life + i) * 4.1) * dt * 0.22;
        const t = clamp(d.life / d.maxLife, 0, 1);
        pos[i * 3] = d.pos.x;
        pos[i * 3 + 1] = d.pos.y;
        pos[i * 3 + 2] = d.pos.z;
        sizes[i] = d.size * (1.55 - t * 0.55);
        alphas[i] = d.alpha * t;
      } else {
        alphas[i] = 0;
      }
    }
    this.smokeGeo.attributes.position.needsUpdate = true;
    this.smokeGeo.attributes.aSize.needsUpdate = true;
    this.smokeGeo.attributes.aAlpha.needsUpdate = true;
  }

  setCameraMode(mode) {
    this.camMode = mode % 3;
  }

  lookAtMenu(drag) {
    this.menuOrbitTarget = clamp(this.menuOrbitTarget + drag, -0.6, 0.6);
  }

  update(dt, state) {
    this.elapsed += dt;
    const player = this.vehicles.player;
    const rival = this.vehicles.rival;
    if (player) {
      const px = -TRACK.laneOffset;
      const pz = TRACK.startZ - (state.player?.distance || 0);
      player.group.position.x = THREE.MathUtils.damp(player.group.position.x, px, 8, dt);
      player.group.position.z = pz;
      const targetPitch = clamp((state.player?.accel || 0) * 0.0022, -0.025, 0.035);
      player.pitch = THREE.MathUtils.damp(player.pitch, targetPitch, 6, dt);
      player.body.rotation.x = player.pitch;
      player.body.position.y = THREE.MathUtils.damp(player.body.position.y, state.player?.launched ? 0.012 : 0, 6, dt);
    }
    if (rival) {
      rival.group.position.x = TRACK.laneOffset;
      rival.group.position.z = TRACK.startZ - (state.rival?.distance || 0);
      const targetPitch = clamp((state.rival?.accel || 0) * 0.0022, -0.025, 0.035);
      rival.pitch = THREE.MathUtils.damp(rival.pitch, targetPitch, 6, dt);
      rival.body.rotation.x = rival.pitch;
    }

    if (this.flameTimer > 0) {
      this.flameTimer -= dt;
      if (player) {
        const flicker = 0.65 + Math.random() * 0.7;
        player.flameGroup.scale.set(flicker, 0.8 + Math.random() * 0.55, flicker);
      }
      if (this.flameTimer <= 0) {
        if (player) player.flameGroup.visible = false;
        if (rival) rival.flameGroup.visible = false;
      }
    }

    if (state.mode === 'staging' || state.mode === 'race') {
      const throttle = state.player?.throttle || 0;
      const wheelspin = state.player?.wheelspin || 0;
      if (player && wheelspin > 0.15) {
        player.smokeTimer -= dt;
        if (player.smokeTimer <= 0) {
          this.spawnSmoke(player, 2 + Math.floor(wheelspin * 4), 1 + wheelspin * 0.4);
          player.smokeTimer = 0.035;
        }
      }
      if (rival && state.rival?.wheelspin > 0.1) {
        rival.smokeTimer -= dt;
        if (rival.smokeTimer <= 0) {
          this.spawnSmoke(rival, 1 + Math.floor(state.rival.wheelspin * 3), 0.9);
          rival.smokeTimer = 0.06;
        }
      }
      this.shake = THREE.MathUtils.damp(this.shake, (state.player?.speed || 0) / 82 + (state.player?.rpm || 0) / 8000 * 0.4, 2, dt);
    } else {
      this.shake = THREE.MathUtils.damp(this.shake, 0, 3, dt);
    }

    this.updateSmoke(dt);
    this.updateCamera(dt, state);

    const p = this.smokeGeo.attributes.position.array;
    if (this.embers) {
      const e = this.embers.geometry.attributes.position.array;
      for (let i = 0; i < e.length; i += 3) {
        e[i + 1] += dt * (0.04 + (i % 7) * 0.008);
        e[i] += Math.sin(this.elapsed * 0.6 + i) * dt * 0.015;
        if (e[i + 1] > 10) e[i + 1] = 0.2;
      }
      this.embers.geometry.attributes.position.needsUpdate = true;
    }
    if (this.skyGroup) {
      this.skyGroup.position.set(this.camera.position.x, 0, this.camera.position.z);
    }

    this.qualityTimer += dt;
    const frame = performance.now();
    const frameMs = frame - this.lastFrame;
    this.lastFrame = frame;
    this.frameAvg += (Math.min(frameMs, 80) - this.frameAvg) * 0.045;
    if (this.quality === 'auto' && this.qualityTimer > 6) {
      if (this.frameAvg > 29 && this.qualityScale > 0.66) {
        this.qualityScale = Math.max(0.66, this.qualityScale - 0.12);
        this.applyResolution();
        this.qualityTimer = 2;
      } else if (this.frameAvg < 17 && this.qualityScale < 1) {
        this.qualityScale = Math.min(1, this.qualityScale + 0.06);
        this.applyResolution();
        this.qualityTimer = 3;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  updateCamera(dt, state) {
    const player = this.vehicles.player;
    let desiredPos;
    let desiredLook;
    let damping = 5;
    let fov = 38;

    if (state.mode === 'menu') {
      this.menuOrbit = THREE.MathUtils.damp(this.menuOrbit, this.menuOrbitTarget + Math.sin(this.elapsed * 0.23) * 0.055, 2.5, dt);
      const target = new THREE.Vector3(-TRACK.laneOffset + 0.55, 0.62, TRACK.startZ);
      const offset = new THREE.Vector3(-4.85, 1.75, -7.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.menuOrbit);
      desiredPos = target.clone().add(offset);
      desiredLook = target.clone().add(new THREE.Vector3(0, 0.1, 0));
      damping = 4;
      fov = 34;
    } else if (state.mode === 'staging') {
      desiredPos = new THREE.Vector3(6.7, 2.05, 10.8);
      desiredLook = new THREE.Vector3(0, 0.72, -2.1);
      damping = 4.2;
      fov = 39;
    } else if (state.mode === 'finish') {
      const t = this.elapsed * 0.34;
      const target = new THREE.Vector3(player?.group.position.x ?? -TRACK.laneOffset, 0.62, player?.group.position.z ?? -TRACK.quarterMile);
      desiredPos = target.clone().add(new THREE.Vector3(Math.cos(t) * 5.6, 1.3 + Math.sin(t * 0.8) * 0.35, Math.sin(t) * 5.6));
      desiredLook = target.clone().add(new THREE.Vector3(0, 0.12, 0));
      damping = 2.1;
      fov = 35;
    } else {
      if (!player) return;
      if (this.camMode === 1) {
        desiredPos = new THREE.Vector3(player.group.position.x, 0.98, player.group.position.z + 0.2);
        desiredLook = new THREE.Vector3(player.group.position.x, 0.72, player.group.position.z - 18);
        damping = 12;
        fov = 51;
      } else if (this.camMode === 2) {
        desiredPos = new THREE.Vector3(player.group.position.x + 4.7, 1.24, player.group.position.z + 1.6);
        desiredLook = new THREE.Vector3(player.group.position.x + 0.4, 0.7, player.group.position.z - 8);
        damping = 4.5;
        fov = 42;
      } else {
        const speed = state.player?.speed || 0;
        desiredPos = new THREE.Vector3(player.group.position.x + 1.05, 1.64 + speed * 0.001, player.group.position.z + 7.1 + speed * 0.012);
        desiredLook = new THREE.Vector3(player.group.position.x - 0.25, 0.7, player.group.position.z - 7.5 - speed * 0.035);
        damping = 6.5;
        fov = 43 + clamp(speed / 75, 0, 1) * 9;
      }
    }

    const shake = state.mode === 'race' ? this.shake : 0;
    desiredPos.x += (Math.sin(this.elapsed * 38.1) + Math.sin(this.elapsed * 17.3)) * 0.018 * shake;
    desiredPos.y += (Math.sin(this.elapsed * 29.7) + Math.cos(this.elapsed * 13.1)) * 0.016 * shake;
    this.camPos.lerp(desiredPos, 1 - Math.exp(-damping * dt));
    this.camLook.lerp(desiredLook, 1 - Math.exp(-damping * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    const targetFov = fov;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 3.5, dt);
    this.camera.updateProjectionMatrix();
  }

  applyResolution() {
    this.renderer.setPixelRatio(this.maxDpr * this.qualityScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.applyResolution();
  }

  setQuality(quality) {
    this.quality = quality;
    if (quality === 'low') this.qualityScale = 0.72;
    else if (quality === 'high') this.qualityScale = 1;
    else {
      this.qualityScale = 1;
      this.qualityTimer = 0;
    }
    this.applyResolution();
  }
}
