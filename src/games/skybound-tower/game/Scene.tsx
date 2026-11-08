import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { memo, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Character, type Animate } from "./Character";

/** Fixed simulation step (seconds). */
const SIM_DT = 1 / 60;
import type { CharDef, ThemeDef, TrailDef } from "./content";
import { HALF, POWER_INFO, VIEW_HALF, step, type GEvent, type Game, type Input, type PType } from "./sim";

export interface SceneProps {
  gameRef: MutableRefObject<Game>;
  inputRef: MutableRefObject<Input>;
  running: boolean;
  theme: ThemeDef;
  char: CharDef;
  trail: TrailDef;
  shadows: boolean;
  onEvent: (e: GEvent) => void;
}

export const GameScene = memo(function GameScene(props: SceneProps) {
  return (
    <Canvas
      shadows={props.shadows}
      dpr={[1, 1.5]}
      camera={{ fov: 50, near: 0.5, far: 200, position: [0, 4, 18] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => { gl.domElement.parentElement?.parentElement?.setAttribute("data-scene-ready", "1"); }}
    >
      <World {...props} />
    </Canvas>
  );
});

function canvasTex(draw: (c: CanvasRenderingContext2D, s: number) => void, size = 256) {
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  draw(cv.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function brickTex(base: string, mortar: string) {
  return canvasTex((c, s) => {
    c.fillStyle = mortar; c.fillRect(0, 0, s, s);
    const rows = 8, bh = s / rows, bw = s / 4;
    for (let r = 0; r < rows; r++) for (let i = -1; i < 5; i++) {
      const col = new THREE.Color(base).offsetHSL(0, 0, (Math.sin(r * 13.1 + i * 7.7) * 0.5) * 0.08);
      c.fillStyle = `#${col.getHexString()}`;
      c.fillRect(i * bw + (r % 2) * bw / 2 + 3, r * bh + 3, bw - 6, bh - 6);
    }
  });
}
function stoneTex(base: string) {
  return canvasTex((c, s) => {
    c.fillStyle = base; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) {
      c.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${Math.random() * 0.12})`;
      c.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 10, 2 + Math.random() * 6);
    }
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 3;
    for (let x = 0; x < s; x += s / 4) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, s); c.stroke(); }
  }, 128);
}
function skyTex(top: string, bottom: string) {
  return canvasTex((c, s) => {
    const g = c.createLinearGradient(0, 0, 0, s); g.addColorStop(0, top); g.addColorStop(1, bottom);
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }, 64);
}

const TYPE_COLORS: Partial<Record<PType, string>> = {
  ice: "#bfeaff", breaking: "#8a6a4a", bouncy: "#22c55e", speed: "#f97316", cloud: "#ffffff",
  vanish: "#c084fc", spring: "#facc15", spike: "#7f1d1d",
};

const NP = 48, NC = 40, NW = 8, NH = 10, NPART = 260, NWEATHER = 260;

function World({ gameRef, inputRef, running, theme, char, trail, shadows, onEvent }: SceneProps) {
  const { camera, size, gl } = useThree();
  const quality = useRef({ frames: 0, elapsed: 0, scale: 1 });
  const spikeGeometry = useMemo(() => {
    const cones = [-0.4, -0.2, 0, 0.2, 0.4].flatMap((x) => [-0.6, 0, 0.6].map((z) => {
      const cone = new THREE.ConeGeometry(0.09, 0.36, 6);
      cone.translate(x, 0.18, z);
      return cone;
    }));
    const merged = mergeGeometries(cones);
    cones.forEach((cone) => cone.dispose());
    return merged ?? new THREE.BufferGeometry();
  }, []);
  useEffect(() => () => spikeGeometry.dispose(), [spikeGeometry]);
  const animRef = useRef<Animate | null>(null);
  const platRefs = useRef<(THREE.Group | null)[]>([]);
  const coinRefs = useRef<(THREE.Group | null)[]>([]);
  const powRefs = useRef<(THREE.Group | null)[]>([]);
  const hazRefs = useRef<(THREE.Mesh | null)[]>([]);
  const wallsRef = useRef<THREE.Group>(null);
  const decoRef = useRef<THREE.Group>(null);
  const sceneryRef = useRef<THREE.Group>(null);
  const skyRef = useRef<THREE.Mesh>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const parts = useRef<THREE.InstancedMesh>(null);
  const weather = useRef<THREE.InstancedMesh>(null);
  const shake = useRef(0);
  const camSmooth = useRef(4);
  const simAcc = useRef(0);

  const mats = useMemo(() => {
    const side = stoneTex(theme.platSide);
    const top: Record<string, THREE.Material> = {};
    const sideM: Record<string, THREE.Material> = {};
    const types: PType[] = ["normal", "ice", "moving", "breaking", "bouncy", "speed", "cloud", "vanish", "spring", "spike"];
    for (const t of types) {
      const c = t === "normal" ? theme.platTop : t === "moving" ? theme.accent : TYPE_COLORS[t]!;
      const glow = theme.emissiveDecor || t === "speed" || t === "spring";
      top[t] = new THREE.MeshStandardMaterial({
        color: c, roughness: t === "ice" ? 0.08 : t === "cloud" ? 1 : 0.6, metalness: t === "ice" ? 0.3 : 0,
        emissive: glow ? c : "#000000", emissiveIntensity: glow ? 0.35 : 0,
        transparent: t === "vanish" || t === "ice", opacity: t === "vanish" ? 0.75 : t === "ice" ? 0.92 : 1,
      });
      sideM[t] = new THREE.MeshStandardMaterial({
        map: side, color: t === "cloud" ? "#f1f5f9" : t === "normal" || t === "moving" ? "#ffffff" : new THREE.Color(c).lerp(new THREE.Color("#ffffff"), 0.4),
        roughness: 0.85, transparent: t === "vanish", opacity: t === "vanish" ? 0.7 : 1,
      });
    }
    const wallTex = brickTex(theme.wall, theme.mortar); wallTex.repeat.set(1, 15);
    const backTex = brickTex(theme.back, theme.mortar); backTex.repeat.set(4, 15);
    return {
      top, side: sideM,
      wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8, emissive: theme.emissiveDecor ? theme.mortar : "#000", emissiveIntensity: theme.emissiveDecor ? 0.15 : 0 }),
      back: new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.95, color: "#d4d4d4" }),
      sky: new THREE.MeshBasicMaterial({ map: skyTex(theme.skyTop, theme.skyBottom), fog: false, depthWrite: false }),
      gold: new THREE.MeshStandardMaterial({ color: "#ffc93c", metalness: 1, roughness: 0.25, emissive: "#a86b00", emissiveIntensity: 0.4 }),
      silver: new THREE.MeshStandardMaterial({ color: "#e5e7eb", metalness: 1, roughness: 0.2, emissive: "#555", emissiveIntensity: 0.3 }),
      diamond: new THREE.MeshStandardMaterial({ color: "#7dd3fc", metalness: 0.2, roughness: 0.05, emissive: "#38bdf8", emissiveIntensity: 0.7 }),
      crystal: new THREE.MeshStandardMaterial({ color: "#d946ef", roughness: 0.1, emissive: "#c026d3", emissiveIntensity: 0.7 }),
      key: new THREE.MeshStandardMaterial({ color: "#facc15", metalness: 1, roughness: 0.3, emissive: "#ca8a04", emissiveIntensity: 0.6 }),
      rock: new THREE.MeshStandardMaterial({ color: theme.id === "lava" ? "#3b1a10" : theme.id === "frozen" ? "#a5d8ff" : "#6b5b4b", roughness: 0.9, emissive: theme.id === "lava" ? "#ff4500" : "#000", emissiveIntensity: theme.id === "lava" ? 0.6 : 0 }),
      spike: new THREE.MeshStandardMaterial({ color: "#d4d4d8", metalness: 0.9, roughness: 0.3 }),
      deco: new THREE.MeshStandardMaterial({ color: theme.sceneryColor, roughness: 0.6, emissive: theme.emissiveDecor ? theme.sceneryColor : "#000", emissiveIntensity: theme.emissiveDecor ? 0.8 : 0, transparent: theme.scenery === "clouds", opacity: theme.scenery === "clouds" ? 0.9 : 1 }),
      wallDeco: new THREE.MeshStandardMaterial({ color: theme.accent, roughness: 0.3, emissive: theme.emissiveDecor ? theme.accent : "#000", emissiveIntensity: theme.emissiveDecor ? 1 : 0, transparent: theme.id === "frozen", opacity: 0.85 }),
    };
  }, [theme]);
  const powMats = useMemo(() => Array.from({ length: NW }, () => new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.3, emissiveIntensity: 0.9 })), []);

  const scenery = useMemo(() => Array.from({ length: 14 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * (12 + Math.random() * 22), y: -40 + (i / 14) * 80 + Math.random() * 4, z: -18 - Math.random() * 26,
    s: 2 + Math.random() * 5, r: Math.random() * 6,
  })), [theme]);

  // particles
  const pdata = useMemo(() => ({
    pos: new Float32Array(NPART * 3), vel: new Float32Array(NPART * 3), life: new Float32Array(NPART), i: 0,
    wx: Float32Array.from({ length: NWEATHER }, () => (Math.random() - 0.5) * 40),
    wy: Float32Array.from({ length: NWEATHER }, () => (Math.random() - 0.5) * 30),
    wz: Float32Array.from({ length: NWEATHER }, () => -2 + Math.random() * 12 - 6),
  }), []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const tmpC = useMemo(() => new THREE.Color(), []);
  const burst = (x: number, y: number, n: number, color: string, speed = 4, up = 2) => {
    const m = parts.current; if (!m) return;
    for (let k = 0; k < n; k++) {
      const i = pdata.i = (pdata.i + 1) % NPART;
      pdata.pos.set([x, y, 0.3 + (Math.random() - 0.5)], i * 3);
      const a = Math.random() * Math.PI * 2;
      pdata.vel.set([Math.cos(a) * speed * Math.random(), Math.abs(Math.sin(a)) * speed * Math.random() + up, (Math.random() - 0.5) * speed], i * 3);
      pdata.life[i] = 0.5 + Math.random() * 0.6;
      tmpC.set(color === "rainbow" ? `hsl(${Math.random() * 360},90%,60%)` : color);
      m.setColorAt(i, tmpC);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };

  useFrame((state, dtRaw) => {
    // Change only pixel density under sustained load, never physics or content.
    const ql = quality.current;
    if (!document.hidden && dtRaw < 0.5) {
      ql.frames++;
      ql.elapsed += dtRaw;
      if (ql.frames >= 120) {
        const average = ql.elapsed / ql.frames;
        const next = average > 1 / 40 ? Math.max(0.72, ql.scale - 0.14)
          : average < 1 / 58 ? Math.min(1, ql.scale + 0.14) : ql.scale;
        if (next !== ql.scale) {
          ql.scale = next;
          gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * next);
        }
        if (import.meta.env.DEV) {
          Object.assign(window, { __skyboundPerformance: {
            fps: Math.round(1 / average), calls: gl.info.render.calls,
            triangles: gl.info.render.triangles, pixelRatio: gl.getPixelRatio(),
          } });
        }
        ql.frames = 0; ql.elapsed = 0;
      }
    }
    const dt = Math.min(dtRaw, 0.05);
    const t = state.clock.elapsedTime;
    const g = gameRef.current;
    if (running && !g.over) {
      // Asha's Wonderland fix: advance in fixed 1/60 s slices so jump height
      // (and every other move) matches the original on slow phones too.
      simAcc.current += dt;
      while (simAcc.current >= SIM_DT && !g.over) {
        step(g, SIM_DT, inputRef.current);
        inputRef.current.jumpPressed = false;
        simAcc.current -= SIM_DT;
      }
    }
    // events
    if (g.events.length) {
      for (const e of g.events) {
        if (e.t === "jump") burst(e.x, e.y, 8, "#ffffff", 2, 0.5);
        if (e.t === "hijump") { burst(e.x, e.y, 18, theme.accent, 4, 1); shake.current = 0.15; }
        if (e.t === "wall") burst(e.x, e.y + 0.8, 12, "#ffffff", 3, 0.5);
        if (e.t === "land") burst(e.x, e.y, 10, theme.platTop, 2.5, 0.3);
        if (e.t === "coin") burst(e.x, e.y, 10, "#ffd34d", 3, 1);
        if (e.t === "power") burst(e.x, e.y, 24, "#ffffff", 5, 1);
        if (e.t === "break") burst(e.x, e.y, 26, theme.platSide, 4, 0);
        if (e.t === "spring") { burst(e.x, e.y, 16, "#facc15", 4, 1); shake.current = 0.2; }
        if (e.t === "combo") { burst(e.x, e.y + 1, 30 + Math.min(60, e.big ?? 0), "rainbow", 7, 2); shake.current = 0.3; }
        if (e.t === "hurt" || e.t === "over") { burst(e.x, e.y + 0.7, 20, "#ef4444", 4, 1); shake.current = 0.35; }
        if (e.t === "shield") burst(e.x, e.y + 0.7, 20, "#facc15", 4, 1);
        if (e.t === "dash") burst(e.x, e.y + 0.7, 14, "#22d3ee", 3, 0);
        onEvent(e);
      }
      g.events.length = 0;
    }
    if (running && trail.color && !g.p.ground && Math.random() < 0.6) burst(g.p.x, g.p.y + 0.5, 1, trail.color, 0.6, 0);

    // camera: fit tower width on narrow screens
    const aspect = size.width / size.height;
    const tanH = Math.tan(THREE.MathUtils.degToRad(25));
    const dist = Math.max(VIEW_HALF / tanH, (HALF + 1.2) / (tanH * aspect));
    camSmooth.current = THREE.MathUtils.damp(camSmooth.current, g.camY, 8, dt);
    const cy = camSmooth.current;
    shake.current = Math.max(0, shake.current - dt);
    const sk = shake.current * 0.6;
    camera.position.set(g.p.x * 0.12 + (Math.random() - 0.5) * sk, cy + 2.2 + (Math.random() - 0.5) * sk, dist);
    camera.lookAt(g.p.x * 0.05, cy, 0);

    if (sun.current) { sun.current.position.set(6, cy + 12, 10); sun.current.target.position.set(0, cy, 0); sun.current.target.updateMatrixWorld(); }
    if (skyRef.current) skyRef.current.position.set(0, cy, -60);
    if (wallsRef.current) wallsRef.current.position.y = Math.floor(cy / 4) * 4;
    if (decoRef.current) decoRef.current.position.y = Math.floor(cy / 8) * 8;
    if (sceneryRef.current) sceneryRef.current.children.forEach((o, i) => {
      const sc = scenery[i]!;
      o.position.y = cy + (((sc.y - cy * 0.12) % 80) + 120) % 80 - 40;
      o.rotation.y = sc.r + t * 0.05;
    });

    // platforms
    const vis = g.plats.filter((q) => !q.gone && Math.abs(q.y - cy) < 16);
    for (let i = 0; i < NP; i++) {
      const gr = platRefs.current[i]; if (!gr) continue;
      const q = vis[i];
      if (!q) { gr.visible = false; continue; }
      const flicker = q.type === "vanish" && q.timer > 0 && Math.floor(t * 14) % 2 === 0;
      gr.visible = !flicker;
      const shakeX = q.type === "breaking" && q.timer > 0 ? Math.sin(t * 80) * 0.06 : 0;
      gr.position.set(q.x + shakeX, q.y, 0);
      const [box, top, spikes, floorSign] = gr.children as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
      box.scale.x = q.w; top.scale.x = q.w + 0.06;
      box.material = mats.side[q.type]!; top.material = mats.top[q.type]!;
      const sq = q.type === "spring" || q.type === "bouncy" ? 1 + Math.sin(t * 8) * 0.15 : 1;
      top.scale.y = sq;
      spikes.visible = q.type === "spike";
      spikes.position.x = q.side * q.w / 4; spikes.scale.x = q.w / 2;
      floorSign.visible = q.floor > 0 && q.floor % 10 === 0;
    }
    // coins
    const cv = g.coins.filter((c) => !c.taken && Math.abs(c.y - cy) < 16);
    for (let i = 0; i < NC; i++) {
      const gr = coinRefs.current[i]; if (!gr) continue;
      const c = cv[i];
      if (!c) { gr.visible = false; continue; }
      gr.visible = true; gr.position.set(c.x, c.y + Math.sin(t * 3 + c.id) * 0.08, 0.2); gr.rotation.y = t * 3 + c.id;
      const [coin, gem] = gr.children as [THREE.Mesh, THREE.Mesh];
      const isGem = c.kind === "diamond" || c.kind === "crystal" || c.kind === "key";
      coin.visible = !isGem; gem.visible = isGem;
      coin.material = c.kind === "gold" ? mats.gold : mats.silver;
      gem.material = mats[c.kind as "diamond" | "crystal" | "key"] ?? mats.diamond;
    }
    const pv = g.powers.filter((w) => !w.taken && Math.abs(w.y - cy) < 16);
    for (let i = 0; i < NW; i++) {
      const gr = powRefs.current[i]; if (!gr) continue;
      const w = pv[i];
      if (!w) { gr.visible = false; continue; }
      gr.visible = true; gr.position.set(w.x, w.y + Math.sin(t * 2.5 + w.id) * 0.12, 0.2);
      gr.rotation.y = t * 1.5; gr.rotation.x = Math.sin(t) * 0.3;
      const c = POWER_INFO[w.kind].color;
      powMats[i]!.color.set(c); powMats[i]!.emissive.set(c);
    }
    const hv = g.hazards.filter((h) => h.alive);
    for (let i = 0; i < NH; i++) {
      const m = hazRefs.current[i]; if (!m) continue;
      const h = hv[i];
      if (!h) { m.visible = false; continue; }
      m.visible = true; m.position.set(h.x, h.y, 0.2); m.rotation.set(h.rot, h.rot * 0.7, 0);
    }
    // particles
    const pm = parts.current;
    if (pm) {
      for (let i = 0; i < NPART; i++) {
        const l = pdata.life[i]!;
        if (l <= 0) { tmp.scale.setScalar(0); }
        else {
          pdata.life[i] = l - dt;
          pdata.vel[i * 3 + 1] = pdata.vel[i * 3 + 1]! - 9 * dt;
          for (let k = 0; k < 3; k++) pdata.pos[i * 3 + k] = pdata.pos[i * 3 + k]! + pdata.vel[i * 3 + k]! * dt;
          tmp.position.set(pdata.pos[i * 3]!, pdata.pos[i * 3 + 1]!, pdata.pos[i * 3 + 2]!);
          tmp.scale.setScalar(Math.min(1, l * 2) * 0.12);
        }
        tmp.rotation.set(t * 3 + i, t * 2, 0); tmp.updateMatrix(); pm.setMatrixAt(i, tmp.matrix);
      }
      pm.instanceMatrix.needsUpdate = true;
    }
    const wm = weather.current;
    if (wm) {
      const fall = theme.weather === "star" ? 0 : theme.weather === "ember" ? -1.2 : theme.weather === "cloud" ? 0.3 : theme.weather === "sparkle" ? -0.4 : 1.5;
      for (let i = 0; i < NWEATHER; i++) {
        pdata.wy[i] = pdata.wy[i]! - fall * dt;
        pdata.wx[i] = pdata.wx[i]! + (theme.weather === "sand" ? 3 : Math.sin(t + i) * 0.3) * dt;
        let y = ((pdata.wy[i]! - cy) % 30 + 45) % 30 - 15 + cy;
        let x = ((pdata.wx[i]! % 40) + 60) % 40 - 20;
        if (theme.weather === "star") { y = pdata.wy[i]! * 1.5 + cy * 0.9; x = pdata.wx[i]! * 1.5; }
        tmp.position.set(x, y, theme.weather === "star" ? -40 : pdata.wz[i]!);
        const sc = theme.weather === "cloud" ? 0.25 : theme.weather === "star" ? 0.12 + (i % 3) * 0.06 : 0.06;
        tmp.scale.setScalar(theme.weather === "sparkle" ? sc * (1 + Math.sin(t * 4 + i)) : sc);
        tmp.rotation.set(t + i, t * 0.7, 0); tmp.updateMatrix(); wm.setMatrixAt(i, tmp.matrix);
      }
      wm.instanceMatrix.needsUpdate = true;
    }
    animRef.current?.(g, dt, t);
  });

  const sceneryGeo = () => {
    switch (theme.scenery) {
      case "trees": case "ice": case "volcano": return <coneGeometry args={[1, 2.2, theme.scenery === "trees" ? 7 : 5]} />;
      case "dunes": return <sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />;
      case "crystals": return <octahedronGeometry args={[1, 0]} />;
      case "clouds": return <icosahedronGeometry args={[1, 1]} />;
      case "planets": return <sphereGeometry args={[1, 24, 16]} />;
    }
  };
  const wallDecoGeo = () => {
    switch (theme.id) {
      case "frozen": return <coneGeometry args={[0.18, 1.1, 6]} />;
      case "nature": return <icosahedronGeometry args={[0.45, 0]} />;
      case "desert": return <cylinderGeometry args={[0.2, 0.2, 1.2, 8]} />;
      case "magic": return <octahedronGeometry args={[0.35, 0]} />;
      case "sky": return <icosahedronGeometry args={[0.5, 1]} />;
      case "lava": return <boxGeometry args={[0.08, 1.4, 0.08]} />;
      default: return <boxGeometry args={[0.08, 2, 0.08]} />;
    }
  };

  return (
    <>
      <fog attach="fog" args={[theme.fog, 18, 75]} />
      <hemisphereLight args={[theme.ambient, theme.platSide, 0.9]} />
      <directionalLight ref={sun} color={theme.sun} intensity={2.2} castShadow={shadows}
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0005} />
      <Environment resolution={64}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 10, 1]} />
        <Lightformer intensity={1.2} color={theme.accent} position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
        <Lightformer intensity={1} color={theme.sun} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>
      <mesh ref={skyRef} material={mats.sky}><planeGeometry args={[260, 160]} /></mesh>

      <group ref={sceneryRef}>
        {scenery.map((s, i) => (
          <mesh key={i} position={[s.x, s.y, s.z]} scale={theme.scenery === "planets" ? s.s * 0.6 : [s.s, s.s * (theme.scenery === "volcano" ? 1.6 : 1.2), s.s]} material={mats.deco}>{sceneryGeo()}</mesh>
        ))}
      </group>

      <group ref={wallsRef}>
        <mesh material={mats.wall} position={[-HALF - 0.6, 0, 0]} receiveShadow><boxGeometry args={[1.2, 60, 3.4]} /></mesh>
        <mesh material={mats.wall} position={[HALF + 0.6, 0, 0]} receiveShadow><boxGeometry args={[1.2, 60, 3.4]} /></mesh>
        <mesh material={mats.back} position={[0, 0, -1.7]} receiveShadow><planeGeometry args={[HALF * 2, 60]} /></mesh>
        {/* pillars extending into depth */}
        <mesh material={mats.wall} position={[-HALF - 3, 0, -4]}><boxGeometry args={[2, 60, 2]} /></mesh>
        <mesh material={mats.wall} position={[HALF + 3, 0, -4]}><boxGeometry args={[2, 60, 2]} /></mesh>
      </group>
      <group ref={decoRef}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} material={mats.wallDeco!}
            position={[(i % 2 ? 1 : -1) * (HALF - 0.05), -20 + i * 4.4, 1.2]}
            rotation={theme.id === "frozen" ? [Math.PI, 0, 0] : [0, 0, 0]}>{wallDecoGeo()}</mesh>
        ))}
        {/* windows on the back wall */}
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={`w${i}`} position={[(i % 2 ? 2.8 : -2.8), -20 + i * 7.5, -1.65]}>
            <planeGeometry args={[1, 1.5]} />
            <meshStandardMaterial color={theme.back} emissive={theme.accent} emissiveIntensity={0.25} roughness={0.1} metalness={0.4} />
          </mesh>
        ))}
      </group>

      {Array.from({ length: NP }, (_, i) => (
        <group key={i} ref={(r) => { platRefs.current[i] = r; }} visible={false}>
          <mesh castShadow receiveShadow position={[0, -0.28, 0]}><boxGeometry args={[1, 0.5, 2.2]} /></mesh>
          <mesh castShadow receiveShadow position={[0, -0.02, 0]}><boxGeometry args={[1, 0.12, 2.3]} /></mesh>
          <mesh position={[0, 0.04, 0]} geometry={spikeGeometry} material={mats.spike} />
          <mesh position={[0, -0.28, 1.12]}><boxGeometry args={[0.8, 0.3, 0.02]} /><meshStandardMaterial color={theme.accent} emissive={theme.accent} emissiveIntensity={0.8} /></mesh>
        </group>
      ))}
      {Array.from({ length: NC }, (_, i) => (
        <group key={i} ref={(r) => { coinRefs.current[i] = r; }} visible={false}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.07, 20]} /></mesh>
          <mesh><octahedronGeometry args={[0.28, 0]} /></mesh>
        </group>
      ))}
      {Array.from({ length: NW }, (_, i) => (
        <group key={i} ref={(r) => { powRefs.current[i] = r; }} visible={false}>
          <mesh material={powMats[i]!}><icosahedronGeometry args={[0.3, 0]} /></mesh>
          <mesh material={powMats[i]!} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.04, 8, 24]} /></mesh>
        </group>
      ))}
      {Array.from({ length: NH }, (_, i) => (
        <mesh key={i} ref={(r) => { hazRefs.current[i] = r; }} material={mats.rock} castShadow visible={false}><dodecahedronGeometry args={[0.45, 0]} /></mesh>
      ))}
      <instancedMesh ref={parts} args={[undefined, undefined, NPART]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} /><meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={weather} args={[undefined, undefined, NWEATHER]} frustumCulled={false}>
        {theme.weather === "cloud" ? <icosahedronGeometry args={[1, 1]} /> : <octahedronGeometry args={[1, 0]} />}
        <meshBasicMaterial color={theme.weatherColor} transparent opacity={theme.weather === "cloud" ? 0.5 : 0.85} />
      </instancedMesh>
      <Character key={char.id} def={char} animRef={animRef} />
    </>
  );
}
