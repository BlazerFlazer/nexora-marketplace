"use client";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox, useGLTF, useProgress, useTexture, Html, Center } from "@react-three/drei";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export type EnvPreset = "studio" | "sunset" | "night";

const ENV: Record<EnvPreset, { bg: string; lights: { color: string; intensity: number; position: [number, number, number] }[] }> = {
  studio: { bg: "#15161f", lights: [{ color: "#ffffff", intensity: 3, position: [0, 5, -3] }, { color: "#ffffff", intensity: 1.5, position: [-5, 1, 2] }, { color: "#ffffff", intensity: 1.5, position: [5, 1, 2] }] },
  sunset: { bg: "#1f1410", lights: [{ color: "#ffb36b", intensity: 3, position: [-4, 2, 3] }, { color: "#ff6b8b", intensity: 2, position: [5, 1, -2] }, { color: "#fff1d6", intensity: 1, position: [0, 6, 0] }] },
  night: { bg: "#0a0c18", lights: [{ color: "#528BFF", intensity: 2.5, position: [-4, 2, 3] }, { color: "#8B5CF6", intensity: 2.5, position: [4, 2, -3] }, { color: "#A3FF78", intensity: 1, position: [0, -3, 2] }] },
};

function Loader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="flex w-40 flex-col items-center gap-2 text-ink" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-mint transition-[width]" style={{ width: `${progress}%` }} />
        </div>
        <span className="font-mono text-[11px]">{Math.round(progress)}%</span>
      </div>
    </Html>
  );
}

/** GLB/GLTF model — only used when the product has an explicitly configured model URL. */
function Model({ url }: { url: string }) {
  const gltf = useGLTF(url);
  return (
    <Center>
      <primitive object={gltf.scene} />
    </Center>
  );
}

/**
 * Conceptual presentation: the product photograph mounted on a lit display panel.
 * It is labelled as conceptual — it does not claim to be the product's real geometry.
 */
function ConceptPanel({ image }: { image: string }) {
  const tex = useTexture(`/_next/image?url=${encodeURIComponent(image)}&w=1080&q=75`, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
  });
  const aspect = tex.image ? (tex.image as HTMLImageElement).width / (tex.image as HTMLImageElement).height : 1;
  const w = aspect >= 1 ? 2.2 : 2.2 * aspect;
  const h = aspect >= 1 ? 2.2 / aspect : 2.2;
  return (
    <group>
      <RoundedBox args={[w + 0.24, h + 0.24, 0.12]} radius={0.06} position={[0, 0, -0.07]}>
        <meshPhysicalMaterial color="#1e2130" roughness={0.25} clearcoat={1} />
      </RoundedBox>
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} transparent roughness={0.6} />
      </mesh>
      <mesh position={[0, -h / 2 - 0.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.2, 1.3, 0.12, 64]} />
        <meshStandardMaterial color="#2a2d3d" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

export function ProductViewer({ image, modelUrl, authentic, title }: { image: string; modelUrl?: string | null; authentic?: boolean; title: string }) {
  const [env, setEnv] = useState<EnvPreset>("studio");
  const [full, setFull] = useState(false);
  const controls = useRef<React.ComponentRef<typeof OrbitControls> | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const zoom = (f: number) => {
    const c = controls.current;
    if (!c) return;
    const cam = c.object as THREE.PerspectiveCamera;
    cam.position.sub(c.target).multiplyScalar(f).add(c.target);
    c.update();
  };
  const reset = () => controls.current?.reset();
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.());

  return (
    <div ref={box} className={cn("relative overflow-hidden rounded-[28px] border border-line", full ? "h-screen" : "aspect-square")} style={{ background: ENV[env].bg }}>
      <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0.3, 4.4], fov: 40 }} shadows gl={{ antialias: true }}>
        <ambientLight intensity={0.4} />
        <Suspense fallback={<Loader />}>
          {modelUrl ? <Model url={modelUrl} /> : <ConceptPanel image={image} />}
          <Environment resolution={128}>
            {ENV[env].lights.map((l, i) => (
              <Lightformer key={i} form="rect" intensity={l.intensity} color={l.color} position={l.position} scale={[5, 2, 1]} target={[0, 0, 0]} />
            ))}
          </Environment>
        </Suspense>
        <ContactShadows position={[0, -1.9, 0]} opacity={0.5} blur={2.4} scale={8} far={3} />
        <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={2.2} maxDistance={8} autoRotate autoRotateSpeed={0.7} />
      </Canvas>

      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-bg/80 px-3 py-1.5 text-[11px] font-bold backdrop-blur">
        <Info className="h-3.5 w-3.5 text-mint" />
        {modelUrl && authentic ? "Manufacturer 3D model" : "Conceptual 3D presentation — not the product's real shape"}
      </div>
      <div className="absolute bottom-3 left-3 flex gap-1 rounded-full bg-bg/80 p-1 backdrop-blur" role="radiogroup" aria-label="Lighting">
        {(Object.keys(ENV) as EnvPreset[]).map((k) => (
          <button key={k} role="radio" aria-checked={env === k} onClick={() => setEnv(k)} className={cn("rounded-full px-3 py-1 text-[11px] font-bold capitalize", env === k ? "bg-ink text-bg" : "text-ink-2 hover:text-ink")}>
            {k}
          </button>
        ))}
      </div>
      <div className="absolute bottom-3 right-3 flex gap-1 rounded-full bg-bg/80 p-1 backdrop-blur">
        <ViewerBtn label="Zoom in" onClick={() => zoom(0.8)}><ZoomIn className="h-4 w-4" /></ViewerBtn>
        <ViewerBtn label="Zoom out" onClick={() => zoom(1.25)}><ZoomOut className="h-4 w-4" /></ViewerBtn>
        <ViewerBtn label="Reset camera" onClick={reset}><RotateCcw className="h-4 w-4" /></ViewerBtn>
        <ViewerBtn label={full ? "Exit fullscreen" : "Fullscreen"} onClick={toggleFull}>{full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</ViewerBtn>
      </div>
      <span className="sr-only">Interactive 3D view of {title}. Drag to rotate.</span>
    </div>
  );
}

function ViewerBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className="flex h-8 w-8 items-center justify-center rounded-full text-ink hover:bg-surface-2">
      {children}
    </button>
  );
}

export default ProductViewer;
