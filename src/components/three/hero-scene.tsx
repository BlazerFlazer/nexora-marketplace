"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer, RoundedBox, Sparkles, PerformanceMonitor } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/**
 * The NEXORA hero: a glass shopping bag at the centre of a deliberate orbit of commerce
 * objects (parcel, price disc, product tile, gem, ring). Reflections come from procedural
 * Lightformers, so no HDR is downloaded. DPR adapts to measured FPS.
 */

function Bag() {
  const group = useRef<THREE.Group>(null);
  const handle = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 0, 0),
      new THREE.Vector3(-0.38, 0.42, 0),
      new THREE.Vector3(0, 0.62, 0),
      new THREE.Vector3(0.38, 0.42, 0),
      new THREE.Vector3(0.42, 0, 0),
    ]);
    return new THREE.TubeGeometry(curve, 48, 0.035, 12, false);
  }, []);
  useFrame((s) => {
    if (!group.current) return;
    group.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.35) * 0.35 + s.pointer.x * 0.25;
  });
  return (
    <group ref={group} position={[0, -0.05, 0]} scale={0.82}>
      <RoundedBox args={[1.6, 1.85, 0.72]} radius={0.08} smoothness={4} castShadow>
        <meshPhysicalMaterial color="#8B5CF6" roughness={0.18} metalness={0.05} transmission={0.55} thickness={0.8} ior={1.4} clearcoat={1} clearcoatRoughness={0.1} iridescence={0.6} iridescenceIOR={1.3} />
      </RoundedBox>
      <mesh geometry={handle} position={[0, 0.92, 0.18]}>
        <meshStandardMaterial color="#F5F5F7" metalness={0.9} roughness={0.15} />
      </mesh>
      <mesh geometry={handle} position={[0, 0.92, -0.18]}>
        <meshStandardMaterial color="#F5F5F7" metalness={0.9} roughness={0.15} />
      </mesh>
      {/* brand plate */}
      <mesh position={[0, 0.05, 0.365]}>
        <planeGeometry args={[0.9, 0.22]} />
        <meshStandardMaterial color="#A3FF78" emissive="#A3FF78" emissiveIntensity={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Orbiters() {
  const ring = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ring.current) ring.current.rotation.y += dt * 0.12;
  });
  // Six objects on an inclined ellipse, each with a role: parcel, price, card, gem, ring, sphere.
  const items = [
    { a: 0, el: <RoundedBox args={[0.55, 0.42, 0.42]} radius={0.04}><meshStandardMaterial color="#D6A26B" roughness={0.65} /></RoundedBox> },
    { a: 1, el: <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.32, 0.32, 0.07, 48]} /><meshStandardMaterial color="#F5F5F7" metalness={1} roughness={0.12} /></mesh> },
    { a: 2, el: <RoundedBox args={[0.5, 0.68, 0.04]} radius={0.03}><meshPhysicalMaterial color="#528BFF" roughness={0.1} transmission={0.6} thickness={0.3} /></RoundedBox> },
    { a: 3, el: <mesh><octahedronGeometry args={[0.32]} /><meshPhysicalMaterial color="#A3FF78" roughness={0} transmission={0.9} thickness={0.6} ior={2} /></mesh> },
    { a: 4, el: <mesh><torusGeometry args={[0.26, 0.08, 24, 64]} /><meshStandardMaterial color="#8B5CF6" metalness={0.8} roughness={0.2} /></mesh> },
    { a: 5, el: <mesh><sphereGeometry args={[0.2, 48, 48]} /><meshStandardMaterial color="#ffffff" metalness={1} roughness={0.05} /></mesh> },
  ];
  return (
    <group ref={ring} rotation={[0.28, 0, -0.12]}>
      {items.map(({ a, el }) => {
        const ang = (a / items.length) * Math.PI * 2;
        return (
          <Float key={a} speed={1.4 + a * 0.15} rotationIntensity={1.1} floatIntensity={0.9}>
            <group position={[Math.cos(ang) * 2.55, Math.sin(a * 1.7) * 0.45, Math.sin(ang) * 1.9]} scale={0.85}>{el}</group>
          </Float>
        );
      })}
    </group>
  );
}

function Rig() {
  const { camera } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((s, dt) => {
    // Cursor-responsive camera with depth parallax; scroll pushes the camera back slightly.
    const scroll = Math.min(window.scrollY / window.innerHeight, 1);
    // Portrait screens: back the camera off so the whole orbit stays in frame.
    const fit = Math.max(1, 1.25 / s.viewport.aspect);
    target.set(s.pointer.x * 0.9, 0.35 + s.pointer.y * 0.45, 6.2 * fit + scroll * 1.6);
    camera.position.lerp(target, 1 - Math.pow(0.0015, dt));
    camera.lookAt(0, 0.05, 0);
  });
  return null;
}

export default function HeroScene({ onReady }: { onReady?: () => void }) {
  const [dpr, setDpr] = useState(1.5);
  const [visible, setVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        shadows
        dpr={dpr}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0.4, 6.2], fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={() => onReady?.()}
      >
        <PerformanceMonitor onIncline={() => setDpr(Math.min(window.devicePixelRatio, 1.75))} onDecline={() => setDpr(1)} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <pointLight position={[-3, 1, 2]} intensity={14} color="#8B5CF6" />
        <pointLight position={[3, -1, 2]} intensity={10} color="#A3FF78" />
        <Bag />
        <Orbiters />
        <Sparkles count={70} scale={[9, 5, 5]} size={2.2} speed={0.35} color="#A3FF78" opacity={0.55} />
        <ContactShadows position={[0, -1.25, 0]} opacity={0.55} scale={9} blur={2.6} far={3} resolution={512} />
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={3} position={[0, 4, -4]} scale={[8, 2, 1]} color="#ffffff" />
          <Lightformer form="rect" intensity={2} position={[-5, 1, 0]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color="#8B5CF6" />
          <Lightformer form="rect" intensity={2} position={[5, 1, 0]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} color="#528BFF" />
          <Lightformer form="ring" intensity={1.5} position={[0, 0, 5]} scale={3} color="#A3FF78" />
        </Environment>
        <Rig />
      </Canvas>
    </div>
  );
}
