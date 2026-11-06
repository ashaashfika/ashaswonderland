import { useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { CharDef } from "./content";
import type { Game } from "./sim";

export type Animate = (g: Game, dt: number, t: number) => void;

// Faceless by rule: the head is a plain shape and the cap brim is pulled down over the whole face.
export function Character({ def, animRef }: { def: CharDef; animRef: MutableRefObject<Animate | null> }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const cape = useRef<THREE.Mesh>(null);
  const run = useRef(0);
  const spin = useRef(0);
  const sq = useRef(1);

  animRef.current = (g, dt, t) => {
    const p = g.p;
    if (!root.current || !body.current) return;
    root.current.position.set(p.x, p.y, 0.2);
    const yaw = p.face > 0 ? 0.9 : -0.9;
    root.current.rotation.y = THREE.MathUtils.damp(root.current.rotation.y, yaw, 12, dt);
    root.current.visible = !(p.invuln > 0 && Math.floor(t * 12) % 2 === 0);
    const sp = Math.abs(p.vx);
    run.current += sp * dt * 1.6;
    let la = 0, ra = 0, ll = 0, lr = 0, lean = 0;
    if (p.ground) {
      if (sp > 0.6) { const s = Math.sin(run.current) * Math.min(1, sp / 6); la = s * 1.1; ra = -s * 1.1; ll = -s * 0.9; lr = s * 0.9; lean = 0.15 * Math.min(1, sp / 8); }
      else { la = Math.sin(t * 2) * 0.05; ra = -la; }
    } else if (p.wall > 0) { la = -2.6; ra = -0.6; ll = 0.4; lr = -0.3; lean = -0.3; }
    else if (p.vy > 0) { la = -2.8; ra = -2.8; ll = 0.8; lr = -0.4; }
    else { la = -1.4; ra = -1.6; ll = 0.3; lr = -0.2; }
    if (p.hurtT > 0) { la = -2; ra = -2; lean = -0.4; }
    if (g.won) { la = -3; ra = -3; }
    const d = (r: THREE.Group | null, v: number) => { if (r) r.rotation.x = THREE.MathUtils.damp(r.rotation.x, v, 18, dt); };
    d(armL.current, la); d(armR.current, ra); d(legL.current, ll); d(legR.current, lr);
    body.current.rotation.x = THREE.MathUtils.damp(body.current.rotation.x, lean, 10, dt);
    // Icy-Tower-style flip on high jumps
    if (p.spin > 0 && !p.ground) spin.current += dt * 11 * p.face;
    else spin.current = THREE.MathUtils.damp(spin.current, Math.round(spin.current / (Math.PI * 2)) * Math.PI * 2, 14, dt);
    body.current.rotation.z = -spin.current;
    const target = p.landT > 0 ? 0.78 : !p.ground && p.vy > 8 ? 1.12 : 1;
    sq.current = THREE.MathUtils.damp(sq.current, target, 20, dt);
    body.current.scale.set(1 / Math.sqrt(sq.current), sq.current, 1 / Math.sqrt(sq.current));
    if (cape.current) cape.current.rotation.x = 0.2 + Math.min(1.2, sp * 0.06 + Math.max(0, -p.vy) * 0.04);
  };

  const m = (c: string, r = 0.7, metal = 0) => <meshStandardMaterial color={c} roughness={r} metalness={metal} />;
  const knight = def.id === "knight" || def.id === "space";
  return (
    <group ref={root}>
      <group ref={body} position={[0, 0.75, 0]}>
        <group position={[0, -0.75, 0]}>
          {/* torso */}
          <mesh castShadow position={[0, 0.98, 0]}><boxGeometry args={[0.5, 0.52, 0.3]} />{m(def.shirt, 0.8, knight ? 0.6 : 0)}</mesh>
          <mesh castShadow position={[0, 0.76, 0]}><boxGeometry args={[0.52, 0.1, 0.32]} />{m(def.accent)}</mesh>
          {/* legs */}
          {[[-0.13, legL], [0.13, legR]].map(([x, r], i) => (
            <group key={i} ref={r as MutableRefObject<THREE.Group>} position={[x as number, 0.7, 0]}>
              <mesh castShadow position={[0, -0.3, 0]}><capsuleGeometry args={[0.09, 0.42, 4, 8]} />{m(def.pants)}</mesh>
              <mesh castShadow position={[0, -0.62, 0.06]}><boxGeometry args={[0.17, 0.12, 0.3]} />{m(def.shoes, 0.5)}</mesh>
            </group>
          ))}
          {/* arms */}
          {[[-0.32, armL], [0.32, armR]].map(([x, r], i) => (
            <group key={i} ref={r as MutableRefObject<THREE.Group>} position={[x as number, 1.18, 0]}>
              <mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.075, 0.36, 4, 8]} />{m(def.shirt, 0.8, knight ? 0.6 : 0)}</mesh>
              <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.08, 10, 8]} />{m(def.head === "ninja" ? def.shirt : def.skin)}</mesh>
            </group>
          ))}
          {/* featureless head */}
          <mesh castShadow position={[0, 1.42, 0]}><sphereGeometry args={[0.24, 20, 16]} />{m(def.skin, 0.6)}</mesh>
          <Headwear def={def} />
          {def.extra === "scarf" && (
            <mesh position={[0, 1.24, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.07, 8, 16]} />{m(def.accent, 0.9)}</mesh>
          )}
          {def.extra === "backpack" && (
            <mesh castShadow position={[0, 1.0, -0.24]}><boxGeometry args={[0.38, 0.44, 0.2]} />{m(def.accent, 0.8)}</mesh>
          )}
          {def.extra === "cape" && (
            <mesh ref={cape} position={[0, 1.2, -0.18]}><planeGeometry args={[0.5, 0.8]} /><meshStandardMaterial color={def.accent} side={THREE.DoubleSide} roughness={0.9} /></mesh>
          )}
        </group>
      </group>
    </group>
  );
}

function Headwear({ def }: { def: CharDef }) {
  const hat = <meshStandardMaterial color={def.hat} roughness={0.75} />;
  const brim = <meshStandardMaterial color={def.brim} roughness={0.6} />;
  switch (def.head) {
    case "cap":
      return (
        <group position={[0, 1.42, 0]}>
          {/* dome pulled down to the jaw */}
          <mesh castShadow position={[0, 0.02, 0]} scale={[1.08, 1.05, 1.08]}><sphereGeometry args={[0.25, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />{hat}</mesh>
          {/* long brim tilted down covering the entire face */}
          <mesh castShadow position={[0, -0.08, 0.2]} rotation={[1.05, 0, 0]}><cylinderGeometry args={[0.28, 0.28, 0.04, 24]} />{brim}</mesh>
          <mesh position={[0, 0.27, 0]}><sphereGeometry args={[0.04, 8, 8]} />{brim}</mesh>
        </group>
      );
    case "beanie":
      return (
        <group position={[0, 1.42, 0]}>
          <mesh castShadow scale={[1.1, 1.1, 1.1]}><sphereGeometry args={[0.25, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.75]} />{hat}</mesh>
          <mesh position={[0, -0.05, 0.12]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.5, 0.3, 0.2]} />{brim}</mesh>
          <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.08, 10, 8]} />{brim}</mesh>
        </group>
      );
    case "helmet":
      return (
        <group position={[0, 1.42, 0]}>
          <mesh castShadow><sphereGeometry args={[0.29, 22, 18]} /><meshStandardMaterial color={def.hat} roughness={0.25} metalness={0.7} /></mesh>
          <mesh position={[0, -0.02, 0.06]}><sphereGeometry args={[0.27, 20, 16, -Math.PI * 0.35, Math.PI * 0.7, Math.PI * 0.3, Math.PI * 0.4]} /><meshStandardMaterial color={def.brim} roughness={0.15} metalness={0.9} /></mesh>
        </group>
      );
    case "ninja":
      return (
        <group position={[0, 1.42, 0]}>
          <mesh castShadow><sphereGeometry args={[0.265, 20, 16]} />{hat}</mesh>
          <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.26, 0.03, 6, 20]} /><meshStandardMaterial color={def.accent} /></mesh>
        </group>
      );
    case "crown":
      return (
        <group position={[0, 1.42, 0]}>
          <mesh castShadow scale={[1.08, 1.05, 1.08]}><sphereGeometry args={[0.25, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />{hat}</mesh>
          <mesh position={[0, -0.08, 0.2]} rotation={[1.05, 0, 0]}><cylinderGeometry args={[0.28, 0.28, 0.04, 24]} />{hat}</mesh>
          <mesh position={[0, 0.26, 0]}><cylinderGeometry args={[0.16, 0.18, 0.12, 6, 1, true]} /><meshStandardMaterial color={def.brim} metalness={1} roughness={0.25} side={THREE.DoubleSide} /></mesh>
        </group>
      );
    case "wizard":
    case "hood":
      return (
        <group position={[0, 1.42, 0]}>
          <mesh castShadow scale={[1.1, 1.1, 1.1]}><sphereGeometry args={[0.25, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />{hat}</mesh>
          <mesh position={[0, -0.06, 0.2]} rotation={[1.0, 0, 0]}><cylinderGeometry args={[0.32, 0.32, 0.04, 20]} />{brim}</mesh>
          <mesh castShadow position={[0, 0.38, -0.04]} rotation={[-0.2, 0, 0]}><coneGeometry args={[0.2, 0.5, 16]} />{hat}</mesh>
        </group>
      );
  }
}
