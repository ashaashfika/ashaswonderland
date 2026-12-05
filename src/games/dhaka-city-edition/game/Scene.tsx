import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import { memo, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import avatarAsset from "@/assets/models/dhaka-avatar.glb.asset.json";
import buildingAsset from "@/assets/models/dhaka-lowrise.glb.asset.json";
import motorcycleAsset from "@/assets/models/dhaka-motorcycle.glb.asset.json";
import {
  CITY_BUILDINGS,
  DISTRICTS,
  FIXED_DT,
  MANHOLES,
  stepCityGame,
  type CityGame,
  type InputState,
  type VehicleKind,
} from "./sim";

export type GraphicsQuality = "low" | "medium" | "high" | "ultra";

interface SceneProps {
  gameRef: MutableRefObject<CityGame>;
  inputRef: MutableRefObject<InputState>;
  running: boolean;
  quality: GraphicsQuality;
  vehicleKind: VehicleKind | null;
}

const QUALITY_DPR: Record<GraphicsQuality, number> = { low: 1, medium: 1.25, high: 1.6, ultra: 2 };

export const DhakaScene = memo(function DhakaScene(props: SceneProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  return (
    <div className="dhaka-canvas-wrap" ref={wrapper} data-scene-ready="0">
      <Canvas
        shadows={props.quality === "high" || props.quality === "ultra"}
        dpr={[1, QUALITY_DPR[props.quality]]}
        camera={{ fov: 56, near: 0.1, far: 850, position: [0, 9, 18] }}
        gl={{ antialias: props.quality !== "low", powerPreference: "high-performance", alpha: false }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <color attach="background" args={["#a7c7c4"]} />
        <fog attach="fog" args={["#b1c8c0", 165, 470]} />
        <hemisphereLight args={["#e6f4ea", "#35433d", 1.25]} />
        <directionalLight
          position={[80, 120, 45]}
          color="#ffe7bc"
          intensity={2.2}
          castShadow={props.quality === "high" || props.quality === "ultra"}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-120}
          shadow-camera-right={120}
          shadow-camera-top={120}
          shadow-camera-bottom={-120}
          shadow-bias={-0.0004}
        />
        <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[460, 460]} />
          <meshStandardMaterial color="#535a52" roughness={0.94} />
        </mesh>
        <Suspense fallback={null}>
          <CityContent {...props} ready={() => {
            if (wrapper.current) wrapper.current.dataset.sceneReady = "1";
          }} />
        </Suspense>
      </Canvas>
    </div>
  );
});

function normalizedClone(source: THREE.Object3D, targetHeight: number): THREE.Group {
  const clone = source.clone(true) as THREE.Group;
  const bounds = new THREE.Box3().setFromObject(clone);
  const dimensions = bounds.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(dimensions.y, 0.001);
  clone.scale.multiplyScalar(scale);
  const normalizedBounds = new THREE.Box3().setFromObject(clone);
  const center = normalizedBounds.getCenter(new THREE.Vector3());
  clone.position.x -= center.x;
  clone.position.z -= center.z;
  clone.position.y -= normalizedBounds.min.y;
  clone.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return clone;
}

function textureFromCanvas(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.CanvasTexture(canvas);
  context.fillStyle = "#47504d";
  context.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139) % 256;
    context.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.06)" : "rgba(16,24,24,0.1)";
    context.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
  }
  context.strokeStyle = "rgba(20,27,26,0.27)";
  context.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    context.beginPath();
    context.moveTo((i * 47) % 256, (i * 31) % 256);
    context.lineTo((i * 47 + 28) % 256, (i * 31 + 34) % 256);
    context.lineTo((i * 47 + 41) % 256, (i * 31 + 52) % 256);
    context.stroke();
  }
  const texture = textureFromCanvas(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(28, 28);
  return texture;
}

function makeSignTexture(label: string, roman: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#0b433e";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#f3d87c";
    context.fillRect(12, 12, canvas.width - 24, canvas.height - 24);
    context.fillStyle = "#123c3b";
    context.fillRect(18, 18, canvas.width - 36, canvas.height - 36);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#f7e3a8";
    context.font = "700 60px 'Noto Sans Bengali', sans-serif";
    context.fillText(label, canvas.width / 2, 66, 460);
    context.font = "700 19px sans-serif";
    context.fillStyle = "#d2e7d8";
    context.fillText(roman.toUpperCase(), canvas.width / 2, 119, 460);
  }
  return textureFromCanvas(canvas);
}

function CityContent({ gameRef, inputRef, running, quality, vehicleKind, ready }: SceneProps & { ready: () => void }) {
  const avatarAssetScene = useGLTF(avatarAsset.url).scene;
  const buildingAssetScene = useGLTF(buildingAsset.url).scene;
  const motorcycleAssetScene = useGLTF(motorcycleAsset.url).scene;
  const avatar = useMemo(() => normalizedClone(avatarAssetScene, 1.75), [avatarAssetScene]);
  const building = useMemo(() => normalizedClone(buildingAssetScene, 18), [buildingAssetScene]);
  const motorcycle = useMemo(() => normalizedClone(motorcycleAssetScene, 1.25), [motorcycleAssetScene]);
  const { camera, gl, scene } = useThree();
  const playerRef = useRef<THREE.Group>(null);
  const playerBikeRef = useRef<THREE.Group>(null);
  const trafficBodyRef = useRef<THREE.InstancedMesh>(null);
  const trafficCabRef = useRef<THREE.InstancedMesh>(null);
  const trafficWheelRef = useRef<THREE.InstancedMesh>(null);
  const pedBodyRef = useRef<THREE.InstancedMesh>(null);
  const pedHeadRef = useRef<THREE.InstancedMesh>(null);
  const pedLegRef = useRef<THREE.InstancedMesh>(null);
  const cashRef = useRef<THREE.InstancedMesh>(null);
  const manholeRef = useRef<THREE.InstancedMesh>(null);
  const holeCenterRef = useRef<THREE.InstancedMesh>(null);
  const puddleRef = useRef<THREE.InstancedMesh>(null);
  const rainRef = useRef<THREE.Points>(null);
  const rainPositions = useMemo(() => {
    const positions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      positions[i * 3] = ((i * 37) % 40) - 20;
      positions[i * 3 + 1] = ((i * 53) % 26) + 2;
      positions[i * 3 + 2] = ((i * 71) % 40) - 20;
    }
    return positions;
  }, []);
  const matrix = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const accumulator = useRef(0);
  const readiness = useRef(false);
  const qualitySampler = useRef({ frames: 0, elapsed: 0, scale: 1 });
  const lastPlayerSpeed = useRef(0);
  const asphaltTexture = useMemo(makeAsphaltTexture, []);
  const signTextures = useMemo(() => DISTRICTS.map((district) => makeSignTexture(district.bangla, district.name)), []);
  const trafficCount = gameRef.current.traffic.length + 1;

  useEffect(() => {
    signTextures.forEach((texture) => texture.dispose());
    return () => {
      asphaltTexture.dispose();
      signTextures.forEach((texture) => texture.dispose());
      avatar.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      building.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      motorcycle.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    };
  }, [asphaltTexture, avatar, building, motorcycle, signTextures]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const debugApi = {
      get state() {
        const game = gameRef.current;
        return {
          x: game.player.x, z: game.player.z, yaw: game.player.yaw, speed: game.player.vehicle?.speed ?? 0,
          vehicle: game.player.vehicle?.kind ?? null, health: game.player.health, money: game.money,
          wanted: game.wanted, district: game.currentDistrict,
          mission: game.activeMission ? { ...game.activeMission } : null,
        };
      },
      sim(seconds: number) {
        const steps = Math.max(0, Math.ceil(seconds / FIXED_DT));
        const input = { ...inputRef.current };
        for (let i = 0; i < steps; i++) stepCityGame(gameRef.current, FIXED_DT, input);
      },
    };
    Object.assign(window, { __dhakaGame: debugApi });
    return () => { Reflect.deleteProperty(window, "__dhakaGame"); };
  }, [gameRef, inputRef]);

  useLayoutEffect(() => {
    const blocks = new THREE.Object3D();
    const windows = new THREE.Object3D();
    const colors = ["#c89f6d", "#70a99a", "#d2c19a", "#a87263", "#7b9d93", "#bfa37a"];
    const blockMesh = cityBlocksRef.current;
    const windowMesh = windowGridRef.current;
    if (blockMesh) {
      CITY_BUILDINGS.forEach((plot, index) => {
        blocks.position.set(plot.x, plot.height / 2, plot.z);
        blocks.scale.set(plot.width, plot.height, plot.depth);
        blocks.updateMatrix();
        blockMesh.setMatrixAt(index, blocks.matrix);
        blockMesh.setColorAt(index, color.set(colors[index % colors.length]!));
      });
      blockMesh.instanceMatrix.needsUpdate = true;
      if (blockMesh.instanceColor) blockMesh.instanceColor.needsUpdate = true;
    }
    if (windowMesh) {
      let index = 0;
      for (const plot of CITY_BUILDINGS) {
        const floors = Math.max(2, Math.floor(plot.height / 3.4));
        for (let floor = 0; floor < floors; floor++) {
          for (let column = 0; column < 3; column++) {
            windows.position.set(plot.x - plot.width * 0.3 + column * plot.width * 0.3, 2.1 + floor * 3.1, plot.z + plot.depth / 2 + 0.06);
            windows.scale.set(1.7, 1.15, 0.08);
            windows.updateMatrix();
            windowMesh.setMatrixAt(index, windows.matrix);
            windowMesh.setColorAt(index, color.set(floor % 3 === 0 ? "#9bbab0" : "#d6bd82"));
            index++;
          }
        }
      }
      windowMesh.instanceMatrix.needsUpdate = true;
      if (windowMesh.instanceColor) windowMesh.instanceColor.needsUpdate = true;
    }
    const holes = new THREE.Object3D();
    const rings = manholeRef.current;
    const centers = holeCenterRef.current;
    MANHOLES.forEach(([x, z], index) => {
      holes.position.set(x, 0.02, z);
      holes.scale.setScalar(1);
      holes.updateMatrix();
      rings?.setMatrixAt(index, holes.matrix);
      centers?.setMatrixAt(index, holes.matrix);
    });
    if (rings) rings.instanceMatrix.needsUpdate = true;
    if (centers) centers.instanceMatrix.needsUpdate = true;
    const puddleMatrix = new THREE.Object3D();
    for (let index = 0; index < 14; index++) {
      const x = ((index * 47) % 360) - 180;
      const z = ((index * 71) % 340) - 160;
      puddleMatrix.position.set(x, 0.025, z);
      puddleMatrix.rotation.set(-Math.PI / 2, 0, index * 0.41);
      puddleMatrix.scale.set(2.2 + (index % 3), 1 + (index % 2), 1);
      puddleMatrix.updateMatrix();
      puddleRef.current?.setMatrixAt(index, puddleMatrix.matrix);
    }
    if (puddleRef.current) puddleRef.current.instanceMatrix.needsUpdate = true;
  }, [color]);

  useFrame((frame, rawDt) => {
    const game = gameRef.current;
    const dt = Math.min(rawDt, 0.05);
    if (!document.hidden && rawDt < 0.5) {
      const sample = qualitySampler.current;
      sample.frames++;
      sample.elapsed += rawDt;
      if (sample.frames >= 120) {
        const average = sample.elapsed / sample.frames;
        if (average > 1 / 36) sample.scale = Math.max(0.72, sample.scale - 0.12);
        else if (average < 1 / 56) sample.scale = Math.min(1, sample.scale + 0.08);
        gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY_DPR[quality]) * sample.scale);
        if (import.meta.env.DEV) {
          Object.assign(window, { __dhakaPerformance: {
            fps: Math.round(1 / average), calls: gl.info.render.calls,
            triangles: gl.info.render.triangles, pixelRatio: gl.getPixelRatio(),
          } });
        }
        sample.frames = 0;
        sample.elapsed = 0;
      }
    }

    if (running) {
      accumulator.current += dt;
      while (accumulator.current >= FIXED_DT) {
        stepCityGame(game, FIXED_DT, inputRef.current);
        inputRef.current.lookX = 0;
        inputRef.current.lookY = 0;
        inputRef.current.jumpPressed = false;
        inputRef.current.enterPressed = false;
        inputRef.current.interactPressed = false;
        inputRef.current.attackPressed = false;
        inputRef.current.hornPressed = false;
        accumulator.current -= FIXED_DT;
      }
    }

    const player = game.player;
    const vehicle = player.vehicle;
    const heading = (vehicle?.yaw ?? player.yaw) + game.cameraYaw;
    const targetX = player.x;
    const targetZ = player.z;
    const chaseDistance = vehicle ? 13 : 9;
    const desired = new THREE.Vector3(
      targetX - Math.sin(heading) * chaseDistance,
      4.8 + game.cameraPitch * 6 + (vehicle ? 0.8 : 0),
      targetZ - Math.cos(heading) * chaseDistance,
    );
    camera.position.lerp(desired, 1 - Math.exp(-4.5 * dt));
    camera.lookAt(targetX, player.y + (vehicle ? 1.2 : 1), targetZ);
    const daylight = 0.28 + 0.72 * Math.max(0, Math.sin(((game.dayTime - 6) / 12) * Math.PI));
    scene.background = new THREE.Color().setRGB(0.43 + daylight * 0.22, 0.52 + daylight * 0.2, 0.48 + daylight * 0.22);
    if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(scene.background as THREE.Color);

    if (playerRef.current) {
      playerRef.current.visible = !vehicle;
      playerRef.current.position.set(player.x, player.y, player.z);
      playerRef.current.rotation.y = player.yaw;
      playerRef.current.scale.setScalar(player.crouched ? 0.82 : 1);
      const speed = Math.hypot(player.vx, player.vz);
      const legSwing = Math.sin(frame.clock.elapsedTime * (speed > 6 ? 14 : 9)) * Math.min(0.55, speed * 0.08);
      avatar.getObjectByName("leg-left")?.rotation.set(legSwing, 0, 0);
      avatar.getObjectByName("leg-right")?.rotation.set(-legSwing, 0, 0);
    }

    updateTrafficFleet(game, trafficBodyRef.current, trafficCabRef.current, trafficWheelRef.current, matrix, color);
    updatePedestrianCrowd(game, pedBodyRef.current, pedHeadRef.current, pedLegRef.current, matrix, color, frame.clock.elapsedTime);
    updateCash(game, cashRef.current, matrix, frame.clock.elapsedTime);
    if (playerBikeRef.current) {
      playerBikeRef.current.visible = vehicle?.kind === "motorcycle";
      if (vehicle?.kind === "motorcycle") {
        playerBikeRef.current.position.set(vehicle.x, 0.16, vehicle.z);
        playerBikeRef.current.rotation.y = vehicle.yaw;
      }
    }
    if (rainRef.current) {
      rainRef.current.visible = game.rain;
      if (game.rain) {
        const position = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < 240; i++) {
          const x = ((rainPositions[i * 3]! + targetX + 20) % 40 + 40) % 40 - 20;
          const z = ((rainPositions[i * 3 + 2]! + targetZ + 20) % 40 + 40) % 40 - 20;
          const y = ((rainPositions[i * 3 + 1]! - frame.clock.elapsedTime * 18) % 28 + 28) % 28;
          position.setXYZ(i, targetX + x, y, targetZ + z);
        }
        position.needsUpdate = true;
      }
    }
    if (!readiness.current) {
      readiness.current = true;
      ready();
    }
    const speed = vehicle?.speed ?? 0;
    lastPlayerSpeed.current = speed;
  });

  const buildingClones = useMemo(() => DISTRICTS.map((_, index) => ({
    object: building.clone(true),
    position: [DISTRICTS[index]!.x + (index % 2 ? 18 : -18), 0, DISTRICTS[index]!.z + (index % 3 ? 16 : -16)] as [number, number, number],
  })), [building]);
  const motorcycleIndices = gameRef.current.traffic.filter((vehicle) => vehicle.kind === "motorcycle").map((vehicle) => vehicle.id);
  const [districtSigns] = useMemo(() => [DISTRICTS.map((district, index) => ({ district, texture: signTextures[index]! }))], [signTextures]);
  const vehicleModel = vehicleKind ?? "cng";
  const cityBlockGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const cityBlockMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.82, vertexColors: true }), []);
  const windowGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 0.08), []);
  const windowMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.15, vertexColors: true, emissive: "#20302f", emissiveIntensity: 0.28 }), []);
  const roadGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const roadMaterial = useMemo(() => new THREE.MeshStandardMaterial({ map: asphaltTexture, color: "#464d49", roughness: 0.95 }), [asphaltTexture]);

  return (
    <>
      <Environment resolution={64}>
        <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[18, 7, 1]} />
        <Lightformer intensity={1} color="#a6d9cd" position={[-20, 4, -10]} rotation-y={Math.PI / 2} scale={[24, 2, 1]} />
      </Environment>
      <CityRoads geometry={roadGeometry} material={roadMaterial} />
      <instancedMesh ref={cityBlocksRef} args={[cityBlockGeometry, cityBlockMaterial, CITY_BUILDINGS.length]} castShadow receiveShadow>
        <primitive object={cityBlockGeometry} attach="geometry" />
        <primitive object={cityBlockMaterial} attach="material" />
      </instancedMesh>
      <instancedMesh ref={windowGridRef} args={[windowGeometry, windowMaterial, 1250]}>
        <primitive object={windowGeometry} attach="geometry" />
        <primitive object={windowMaterial} attach="material" />
      </instancedMesh>
      {buildingClones.map((item, index) => (
        <primitive key={`landmark-${index}`} object={item.object} position={item.position} />
      ))}
      {districtSigns.map(({ district, texture }) => (
        <group key={district.id} position={[district.x, 0, district.z]}>
          <mesh position={[0, 5.2, 0]}><boxGeometry args={[4.2, 1.4, 0.18]} /><meshStandardMaterial color="#183f3b" /></mesh>
          <mesh position={[0, 5.2, 0.11]}><planeGeometry args={[4, 1.2]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
        </group>
      ))}
      <Riverfront />
      <MarketStalls />
      <instancedMesh ref={puddleRef} args={[new THREE.CircleGeometry(1, 18), new THREE.MeshStandardMaterial({ color: "#668e91", roughness: 0.12, metalness: 0.16, transparent: true, opacity: 0.5 }), 14]} />
      <instancedMesh ref={manholeRef} args={[new THREE.TorusGeometry(0.8, 0.14, 8, 20), new THREE.MeshStandardMaterial({ color: "#a7a28d", metalness: 0.55, roughness: 0.48 }), MANHOLES.length]} />
      <instancedMesh ref={holeCenterRef} args={[new THREE.CircleGeometry(0.63, 16), new THREE.MeshBasicMaterial({ color: "#111718" }), MANHOLES.length]} />
      <TrafficFleet bodyRef={trafficBodyRef} cabRef={trafficCabRef} wheelRef={trafficWheelRef} count={trafficCount} />
      <PedestrianCrowd bodyRef={pedBodyRef} headRef={pedHeadRef} legRef={pedLegRef} count={gameRef.current.pedestrians.length} />
      {motorcycleIndices.map((id) => (
        <MotorcycleGroup key={id} id={id} model={motorcycle} gameRef={gameRef} />
      ))}
      <group ref={playerRef}>
        <primitive object={avatar} />
      </group>
      <group ref={playerBikeRef}>
        <primitive object={motorcycle.clone(true)} />
      </group>
      <PlayerVehicle kind={vehicleModel} />
      <CashCollectibles ref={cashRef} count={gameRef.current.pickups.length} />
      <MissionBeacon gameRef={gameRef} />
      <RainEffect ref={rainRef} positions={rainPositions} />
    </>
  );
}

const cityBlocksRef = { current: null as THREE.InstancedMesh | null };
const windowGridRef = { current: null as THREE.InstancedMesh | null };

function CityRoads({ geometry, material }: { geometry: THREE.BoxGeometry; material: THREE.MeshStandardMaterial }) {
  const mainRef = useRef<THREE.InstancedMesh>(null);
  const curbRef = useRef<THREE.InstancedMesh>(null);
  const markRef = useRef<THREE.InstancedMesh>(null);
  const curbGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const curbMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#938d7b", roughness: 0.92 }), []);
  const markGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const markMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e7d9a8", roughness: 0.8 }), []);
  useLayoutEffect(() => {
    const transform = new THREE.Object3D();
    const main = mainRef.current;
    const curb = curbRef.current;
    const marks = markRef.current;
    for (let line = -4; line <= 4; line++) {
      const coordinate = line * 50;
      if (main) {
        transform.position.set(coordinate, 0.04, 0); transform.scale.set(14, 0.18, 440); transform.updateMatrix(); main.setMatrixAt((line + 4) * 2, transform.matrix);
        transform.position.set(0, 0.04, coordinate); transform.scale.set(440, 0.18, 14); transform.updateMatrix(); main.setMatrixAt((line + 4) * 2 + 1, transform.matrix);
      }
      if (curb) {
        for (let side = -1; side <= 1; side += 2) {
          transform.position.set(coordinate + side * 8.7, 0.12, 0); transform.scale.set(2.6, 0.24, 440); transform.updateMatrix(); curb.setMatrixAt((line + 4) * 4 + (side < 0 ? 0 : 1), transform.matrix);
          transform.position.set(0, 0.12, coordinate + side * 8.7); transform.scale.set(440, 0.24, 2.6); transform.updateMatrix(); curb.setMatrixAt(36 + (line + 4) * 4 + (side < 0 ? 0 : 1), transform.matrix);
        }
      }
    }
    if (marks) {
      let index = 0;
      for (let line = -4; line <= 4; line++) {
        for (let offset = -200; offset <= 200; offset += 20) {
          transform.position.set(line * 50, 0.145, offset); transform.scale.set(0.28, 0.025, 3.2); transform.updateMatrix(); marks.setMatrixAt(index++, transform.matrix);
          transform.position.set(offset, 0.145, line * 50); transform.scale.set(3.2, 0.025, 0.28); transform.updateMatrix(); marks.setMatrixAt(index++, transform.matrix);
        }
      }
      marks.instanceMatrix.needsUpdate = true;
    }
    if (main) main.instanceMatrix.needsUpdate = true;
    if (curb) curb.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <>
      <instancedMesh ref={mainRef} args={[geometry, material, 18]} receiveShadow />
      <instancedMesh ref={curbRef} args={[curbGeometry, curbMaterial, 72]} receiveShadow />
      <instancedMesh ref={markRef} args={[markGeometry, markMaterial, 378]} />
    </>
  );
}

const VEHICLE_COLORS: Record<VehicleKind, string> = {
  cng: "#51a87c", leguna: "#d6ab49", rickshaw: "#e05b4f", motorcycle: "#2e5362",
  bus: "#dfb547", car: "#87a0a0", police: "#e6e9e3",
};

function vehicleDimensions(kind: VehicleKind): { body: [number, number, number]; cab: [number, number, number]; y: number } {
  switch (kind) {
    case "bus": return { body: [2.4, 2.2, 5.8], cab: [2.28, 0.45, 1.4], y: 1.85 };
    case "leguna": return { body: [1.8, 1.25, 3.5], cab: [1.7, 0.42, 1.45], y: 1.3 };
    case "rickshaw": return { body: [1.35, 0.68, 1.8], cab: [1.5, 0.6, 1.25], y: 1.15 };
    case "motorcycle": return { body: [0.62, 0.75, 1.6], cab: [0.5, 0.35, 0.5], y: 0.95 };
    case "car": return { body: [1.9, 0.95, 4.1], cab: [1.55, 0.6, 1.75], y: 1.15 };
    case "police": return { body: [2, 1.05, 4.2], cab: [1.6, 0.62, 1.65], y: 1.22 };
    default: return { body: [1.45, 0.72, 2.45], cab: [1.24, 0.68, 1.45], y: 1.18 };
  }
}

function updateTrafficFleet(
  game: CityGame,
  bodyMesh: THREE.InstancedMesh | null,
  cabMesh: THREE.InstancedMesh | null,
  wheelMesh: THREE.InstancedMesh | null,
  transform: THREE.Object3D,
  color: THREE.Color,
) {
  if (!bodyMesh || !cabMesh || !wheelMesh) return;
  const allVehicles = [...game.traffic, ...(game.player.vehicle ? [game.player.vehicle] : [])];
  const wheel = new THREE.Object3D();
  let wheelIndex = 0;
  allVehicles.forEach((vehicle, index) => {
    const active = vehicle.active || (game.player.vehicle?.id === vehicle.id && game.player.vehicle !== null);
    if (active && game.player.vehicle?.id !== vehicle.id) {
      transform.scale.setScalar(0);
      transform.updateMatrix();
      bodyMesh.setMatrixAt(index, transform.matrix);
      cabMesh.setMatrixAt(index, transform.matrix);
      bodyMesh.setColorAt(index, color.set(VEHICLE_COLORS[vehicle.kind]));
      return;
    }
    const state = game.player.vehicle?.id === vehicle.id ? game.player.vehicle : vehicle;
    if (!state || vehicle.kind === "motorcycle") {
      transform.scale.setScalar(0);
      transform.updateMatrix();
      bodyMesh.setMatrixAt(index, transform.matrix);
      cabMesh.setMatrixAt(index, transform.matrix);
      bodyMesh.setColorAt(index, color.set(VEHICLE_COLORS[vehicle.kind]));
      return;
    }
    const dims = vehicleDimensions(vehicle.kind);
    transform.position.set(state.x, dims.body[1] / 2 + 0.15, state.z);
    transform.rotation.set(0, state.yaw, 0);
    transform.scale.set(...dims.body);
    transform.updateMatrix();
    bodyMesh.setMatrixAt(index, transform.matrix);
    bodyMesh.setColorAt(index, color.set(VEHICLE_COLORS[vehicle.kind]));
    transform.position.set(state.x, dims.y, state.z - Math.cos(state.yaw) * 0.1);
    transform.scale.set(...dims.cab);
    transform.updateMatrix();
    cabMesh.setMatrixAt(index, transform.matrix);
    cabMesh.setColorAt(index, color.set(vehicle.kind === "cng" ? "#d6dfc2" : vehicle.kind === "bus" ? "#e8d486" : vehicle.kind === "police" ? "#d8e2dd" : "#e0c58d"));
    const wheelPositions = [[-0.65, -0.8], [0.65, -0.8], [-0.65, 0.8], [0.65, 0.8]] as const;
    for (const [offsetX, offsetZ] of wheelPositions) {
      wheel.position.set(state.x + Math.cos(state.yaw) * offsetX + Math.sin(state.yaw) * offsetZ, 0.36, state.z - Math.sin(state.yaw) * offsetX + Math.cos(state.yaw) * offsetZ);
      wheel.rotation.set(0, state.yaw, Math.PI / 2);
      wheel.scale.set(0.22, 0.22, 0.22);
      wheel.updateMatrix();
      wheelMesh.setMatrixAt(wheelIndex++, wheel.matrix);
      wheelMesh.setColorAt(wheelIndex - 1, color.set("#242b2a"));
    }
  });
  bodyMesh.count = allVehicles.length;
  cabMesh.count = allVehicles.length;
  wheelMesh.count = wheelIndex;
  bodyMesh.instanceMatrix.needsUpdate = true;
  cabMesh.instanceMatrix.needsUpdate = true;
  wheelMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  if (cabMesh.instanceColor) cabMesh.instanceColor.needsUpdate = true;
  if (wheelMesh.instanceColor) wheelMesh.instanceColor.needsUpdate = true;
}

function TrafficFleet({ bodyRef, cabRef, wheelRef, count }: {
  bodyRef: MutableRefObject<THREE.InstancedMesh | null>;
  cabRef: MutableRefObject<THREE.InstancedMesh | null>;
  wheelRef: MutableRefObject<THREE.InstancedMesh | null>;
  count: number;
}) {
  const bodyGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const bodyMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.08, vertexColors: true }), []);
  const wheelGeometry = useMemo(() => new THREE.CylinderGeometry(0.43, 0.43, 0.24, 10), []);
  const wheelMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#242b2a", roughness: 0.9, vertexColors: true }), []);
  return (
    <>
      <instancedMesh ref={bodyRef} args={[bodyGeometry, bodyMaterial, count]} castShadow receiveShadow />
      <instancedMesh ref={cabRef} args={[bodyGeometry, bodyMaterial, count]} castShadow receiveShadow />
      <instancedMesh ref={wheelRef} args={[wheelGeometry, wheelMaterial, count * 4]} castShadow />
    </>
  );
}

function updatePedestrianCrowd(
  game: CityGame,
  bodyMesh: THREE.InstancedMesh | null,
  headMesh: THREE.InstancedMesh | null,
  legMesh: THREE.InstancedMesh | null,
  transform: THREE.Object3D,
  color: THREE.Color,
  elapsed: number,
) {
  if (!bodyMesh || !headMesh || !legMesh) return;
  const limb = new THREE.Object3D();
  game.pedestrians.forEach((person, index) => {
    transform.position.set(person.x, 0.92, person.z);
    transform.rotation.set(0, person.yaw, 0);
    transform.scale.set(0.47, 0.92, 0.34);
    transform.updateMatrix();
    bodyMesh.setMatrixAt(index, transform.matrix);
    bodyMesh.setColorAt(index, color.set(["#d85c47", "#559281", "#e0b84c", "#577b94"][index % 4]!));
    transform.position.set(person.x, 1.7, person.z);
    transform.scale.set(0.31, 0.36, 0.31);
    transform.updateMatrix();
    headMesh.setMatrixAt(index, transform.matrix);
    headMesh.setColorAt(index, color.set("#9b795a"));
    const swing = Math.sin(elapsed * (person.fear > 0 ? 14 : 8) + person.id) * 0.13;
    for (const side of [-1, 1]) {
      limb.position.set(person.x + Math.cos(person.yaw) * 0.16 * side, 0.25, person.z - Math.sin(person.yaw) * 0.16 * side);
      limb.rotation.set(swing * side, person.yaw, 0);
      limb.scale.set(0.17, 0.58, 0.17);
      limb.updateMatrix();
      legMesh.setMatrixAt(index * 2 + (side === 1 ? 1 : 0), limb.matrix);
      legMesh.setColorAt(index * 2 + (side === 1 ? 1 : 0), color.set("#293d3d"));
    }
  });
  bodyMesh.instanceMatrix.needsUpdate = true;
  headMesh.instanceMatrix.needsUpdate = true;
  legMesh.instanceMatrix.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  if (legMesh.instanceColor) legMesh.instanceColor.needsUpdate = true;
}

function PedestrianCrowd({ bodyRef, headRef, legRef, count }: {
  bodyRef: MutableRefObject<THREE.InstancedMesh | null>;
  headRef: MutableRefObject<THREE.InstancedMesh | null>;
  legRef: MutableRefObject<THREE.InstancedMesh | null>;
  count: number;
}) {
  const bodyGeometry = useMemo(() => new THREE.CapsuleGeometry(0.28, 0.62, 3, 6), []);
  const headGeometry = useMemo(() => new THREE.SphereGeometry(0.33, 8, 6), []);
  const legGeometry = useMemo(() => new THREE.CylinderGeometry(0.1, 0.1, 1, 6), []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.86, vertexColors: true }), []);
  return (
    <>
      <instancedMesh ref={bodyRef} args={[bodyGeometry, material, count]} castShadow />
      <instancedMesh ref={headRef} args={[headGeometry, material, count]} castShadow />
      <instancedMesh ref={legRef} args={[legGeometry, material, count * 2]} castShadow />
    </>
  );
}

function updateCash(game: CityGame, mesh: THREE.InstancedMesh | null, transform: THREE.Object3D, elapsed: number) {
  if (!mesh) return;
  let visible = 0;
  for (const pickup of game.pickups) {
    if (pickup.taken) continue;
    transform.position.set(pickup.x, 0.8 + Math.sin(elapsed * 2.5 + pickup.id) * 0.12, pickup.z);
    transform.rotation.set(Math.PI / 2, elapsed * 1.8 + pickup.id, 0);
    transform.scale.setScalar(0.72);
    transform.updateMatrix();
    mesh.setMatrixAt(visible++, transform.matrix);
  }
  for (let index = visible; index < game.pickups.length; index++) {
    transform.scale.setScalar(0);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  }
  mesh.count = game.pickups.length;
  mesh.instanceMatrix.needsUpdate = true;
}

const CashCollectibles = memo(function CashCollectibles({ count }: { count: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!ref.current) return;
    Object.assign(ref.current, { userData: { ready: true } });
  }, []);
  return <instancedMesh ref={ref} args={[new THREE.TorusGeometry(0.38, 0.1, 6, 16), new THREE.MeshStandardMaterial({ color: "#f2d578", metalness: 0.72, roughness: 0.28, emissive: "#8d681c", emissiveIntensity: 0.3 }), count]} />;
});

const PlayerVehicle = memo(function PlayerVehicle({ kind }: { kind: VehicleKind }) {
  const dims = vehicleDimensions(kind);
  return (
    <group visible={false}>
      <mesh position={[0, dims.body[1] / 2 + 0.15, 0]} castShadow><boxGeometry args={dims.body} /><meshStandardMaterial color={VEHICLE_COLORS[kind]} metalness={0.14} roughness={0.56} /></mesh>
      <mesh position={[0, dims.y, 0]} castShadow><boxGeometry args={dims.cab} /><meshStandardMaterial color={kind === "cng" ? "#d6dfc2" : "#d7c991"} metalness={0.1} roughness={0.4} /></mesh>
      <mesh position={[0, dims.y, dims.cab[2] * 0.5 + 0.02]}><boxGeometry args={[dims.cab[0] * 0.78, dims.cab[1] * 0.68, 0.04]} /><meshStandardMaterial color="#304a4d" roughness={0.18} metalness={0.15} transparent opacity={0.72} /></mesh>
      {([[-0.65, -0.8], [0.65, -0.8], [-0.65, 0.8], [0.65, 0.8]] as const).map(([x, z], index) => (
        <mesh key={index} position={[x, 0.36, z]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.32, 0.32, 0.22, 10]} /><meshStandardMaterial color="#202827" roughness={0.88} /></mesh>
      ))}
    </group>
  );
});

const cityBlocksRef = { current: null as THREE.InstancedMesh | null };
const windowGridRef = { current: null as THREE.InstancedMesh | null };

function MotorcycleGroup({ id, model, gameRef }: { id: string; model: THREE.Group; gameRef: MutableRefObject<CityGame> }) {
  const ref = useRef<THREE.Group>(null);
  const clone = useMemo(() => model.clone(true), [model]);
  useFrame(() => {
    const vehicle = gameRef.current.traffic.find((item) => item.id === id);
    if (!vehicle || !ref.current) return;
    ref.current.visible = !vehicle.active;
    ref.current.position.set(vehicle.x, 0.18, vehicle.z);
    ref.current.rotation.y = vehicle.yaw;
  });
  return <group ref={ref}><primitive object={clone} /></group>;
}

const MissionBeacon = memo(function MissionBeacon({ gameRef }: { gameRef: MutableRefObject<CityGame> }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((frame) => {
    const run = gameRef.current.activeMission;
    if (!ref.current) return;
    const definition = run ? gameRef.current.activeMission && gameRef.current.activeMission.status === "active"
      ? gameRef.current.activeMission.id : null : null;
    const target = definition ? (awaitMissionTarget(definition)) : null;
    ref.current.visible = Boolean(target);
    if (target) {
      ref.current.position.set(target[0], 0, target[1]);
      ref.current.rotation.y = frame.clock.elapsedTime * 0.8;
    }
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.8, 3.4, 32]} /><meshBasicMaterial color="#f0d26c" side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 3.2, 0]}><cylinderGeometry args={[0.08, 0.08, 6.4, 8]} /><meshBasicMaterial color="#e7ca68" transparent opacity={0.48} /></mesh>
      <mesh position={[0, 6.4, 0]}><octahedronGeometry args={[0.7, 0]} /><meshStandardMaterial color="#f4d36a" emissive="#d39b27" emissiveIntensity={0.65} /></mesh>
    </group>
  );
});

function awaitMissionTarget(id: string): [number, number] | null {
  const mission = MISSIONS_FOR_SCENE.find((item) => item.id === id);
  return mission?.target ?? null;
}

import { MISSIONS as MISSIONS_FOR_SCENE } from "./sim";

const Riverfront = memo(function Riverfront() {
  return (
    <group>
      <mesh position={[-5, -0.02, -211]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[430, 42]} /><meshStandardMaterial color="#4a8587" roughness={0.22} metalness={0.26} />
      </mesh>
      <mesh position={[-5, 0.18, -191]}><boxGeometry args={[430, 0.36, 1.8]} /><meshStandardMaterial color="#9f9580" roughness={0.9} /></mesh>
      {[-155, -105, -55, -5, 45].map((x, index) => (
        <group key={x} position={[x, 0.2, -200]} rotation={[0, index % 2 ? 0.2 : -0.2, 0]}>
          <mesh position={[0, 0.42, 0]}><boxGeometry args={[8, 0.28, 2.4]} /><meshStandardMaterial color={index % 2 ? "#c98c5d" : "#6e997d"} /></mesh>
          <mesh position={[0, 1.4, -0.25]}><boxGeometry args={[2.4, 1.9, 0.16]} /><meshStandardMaterial color="#d2b778" /></mesh>
        </group>
      ))}
    </group>
  );
});

const MarketStalls = memo(function MarketStalls() {
  const stalls = [[12, 58], [-8, 52], [132, -112], [107, -130], [-140, 144], [135, 142]] as const;
  return <group>{stalls.map(([x, z], index) => (
    <group key={index} position={[x, 0, z]}>
      <mesh position={[0, 0.7, 0]}><boxGeometry args={[2.4, 1.3, 1.4]} /><meshStandardMaterial color="#a67550" roughness={0.86} /></mesh>
      <mesh position={[0, 1.65, 0]}><boxGeometry args={[2.8, 0.22, 1.8]} /><meshStandardMaterial color={index % 2 ? "#d05241" : "#21765f"} roughness={0.7} /></mesh>
      <mesh position={[0, 0.76, 0.74]}><boxGeometry args={[1.8, 0.48, 0.05]} /><meshStandardMaterial color="#e1c17d" roughness={0.8} /></mesh>
    </group>
  ))}</group>;
});

const RainEffect = memo(function RainEffect({ positions }: { positions: Float32Array }, ref: React.ForwardedRef<THREE.Points>) {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
    return geo;
  }, [positions]);
  return <points ref={ref} geometry={geometry}><pointsMaterial color="#b8d5d0" size={0.11} sizeAttenuation transparent opacity={0.65} depthWrite={false} /></points>;
});

function updateCityBuildings(mesh: THREE.InstancedMesh | null) {
  if (!mesh) return;
  const transform = new THREE.Object3D();
  const colors = ["#c89f6d", "#70a99a", "#d2c19a", "#a87263", "#7b9d93", "#bfa37a"];
  CITY_BUILDINGS.forEach((plot, index) => {
    transform.position.set(plot.x, plot.height / 2, plot.z);
    transform.scale.set(plot.width, plot.height, plot.depth);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, new THREE.Color(colors[index % colors.length]!));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function updateWindows(mesh: THREE.InstancedMesh | null) {
  if (!mesh) return;
  const transform = new THREE.Object3D();
  let index = 0;
  CITY_BUILDINGS.forEach((plot) => {
    const floors = Math.max(2, Math.floor(plot.height / 3.4));
    for (let floor = 0; floor < floors; floor++) {
      for (let column = 0; column < 3; column++) {
        transform.position.set(plot.x - plot.width * 0.3 + column * plot.width * 0.3, 2.1 + floor * 3.1, plot.z + plot.depth / 2 + 0.06);
        transform.scale.set(1.7, 1.15, 0.08);
        transform.updateMatrix();
        mesh.setMatrixAt(index++, transform.matrix);
        mesh.setColorAt(index - 1, new THREE.Color(floor % 3 === 0 ? "#9bbab0" : "#d6bd82"));
      }
    }
  });
  mesh.count = index;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

void updateCityBuildings;
void updateWindows;