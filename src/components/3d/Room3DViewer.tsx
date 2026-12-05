'use client';

import React, { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || 'WebGL initialization error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center text-xs text-amber-300 bg-slate-950/90">
          <p className="font-bold">3D WebGL View Unavailable in This Browser</p>
          <p className="text-slate-400 mt-1">{this.state.errorMessage}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
import { ParametricWardrobe } from '@/components/3d/ParametricWardrobe';
import { computeAutoShelvesCount } from '@/components/3d/wardrobe-math';

export type Room3DCameraPreset = 'OUTSIDE_ROOM' | 'INSIDE_ROOM' | 'INSIDE_CABINET';
export type Room3DLightingMode = 'DAYLIGHT_4000K' | 'WARM_2700K' | 'BRONZE_ACCENT';
export type WallCladdingMode = 'NONE' | 'ARTIFICIAL_MARBLE' | 'BACKLIT_ONYX' | 'FLUTED_MDF';

export interface Room3DViewerProps {
  roomWidthM: number;
  roomLengthM: number;
  ceilingHeightM: number;
  roomType: string;
  cabinetWidthMm: number;
  cabinetHeightMm: number;
  cabinetDepthMm: number;
  doorsCount: number;
  drawersCount: number;
  carcassColor: string;
  shutterColor: string;
  openDoors: boolean;
  showDoors: boolean;
  hasIsland: boolean;
  hasTvUnit?: boolean;
  wallCladdingMode?: WallCladdingMode;
  lightingMode: Room3DLightingMode;
  isAr?: boolean;
  onToggleDoorOpen: () => void;
  onToggleShowDoors: () => void;
}

interface CameraRigProps {
  preset: Room3DCameraPreset;
  presetTick: number;
  roomW: number;
  roomL: number;
  roomH: number;
  cabinetH: number;
  cabinetD: number;
}

function CameraRig({
  preset,
  presetTick,
  roomW,
  roomL,
  roomH,
  cabinetH,
  cabinetD,
}: CameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);

  useEffect(() => {
    const backWallZ = -roomL / 2;
    const cabinetFrontZ = backWallZ + cabinetD + 0.06;

    let camPos: [number, number, number] = [roomW * 0.78, Math.min(4.2, roomH * 0.95), roomL * 0.95];
    let targetPos: [number, number, number] = [0, cabinetH * 0.45, backWallZ * 0.35];

    if (preset === 'INSIDE_ROOM') {
      camPos = [0, 1.48, Math.max(0.9, roomL * 0.36)];
      targetPos = [0, Math.min(1.4, cabinetH * 0.52), backWallZ + 0.2];
    } else if (preset === 'INSIDE_CABINET') {
      camPos = [0.15, Math.min(1.45, cabinetH * 0.54), cabinetFrontZ + 1.05];
      targetPos = [0, Math.min(1.35, cabinetH * 0.5), backWallZ + cabinetD * 0.5];
    }

    camera.position.set(...camPos);
    if (controlsRef.current) {
      controlsRef.current.target.set(...targetPos);
      controlsRef.current.update();
    } else {
      camera.lookAt(new THREE.Vector3(...targetPos));
    }
  }, [preset, presetTick, camera, roomW, roomL, roomH, cabinetH, cabinetD]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      enablePan
      enableZoom
      minDistance={0.55}
      maxDistance={12}
      maxPolarAngle={Math.PI / 1.92}
    />
  );
}

/**
 * Interactive 3D Room & Parametric Furniture Studio Canvas.
 * Supports full 360 orbit, inside/outside zoom & pan, interactive door opening,
 * center island, media unit, and real-time Three.js lighting simulation.
 */
export function Room3DViewer({
  roomWidthM,
  roomLengthM,
  ceilingHeightM,
  roomType,
  cabinetWidthMm,
  cabinetHeightMm,
  cabinetDepthMm,
  doorsCount,
  drawersCount,
  carcassColor,
  shutterColor,
  openDoors,
  showDoors,
  hasIsland,
  hasTvUnit,
  wallCladdingMode = 'NONE',
  lightingMode,
  isAr = false,
  onToggleDoorOpen,
  onToggleShowDoors,
}: Room3DViewerProps) {
  const [cameraPreset, setCameraPreset] = useState<Room3DCameraPreset>('OUTSIDE_ROOM');
  const [presetTick, setPresetTick] = useState(0);

  const safeRoomW = Math.min(12, Math.max(2.4, roomWidthM || 4));
  const safeRoomL = Math.min(12, Math.max(2.6, roomLengthM || 5));
  const safeRoomH = Math.min(5, Math.max(2.4, ceilingHeightM || 3));

  const cabW = Math.min(safeRoomW - 0.15, cabinetWidthMm / 1000);
  const cabH = Math.min(safeRoomH - 0.05, cabinetHeightMm / 1000);
  const cabD = cabinetDepthMm / 1000;
  const effectiveCabinetWidthMm = Math.round(cabW * 1000);
  const effectiveCabinetHeightMm = Math.round(cabH * 1000);
  const effectiveShelves = computeAutoShelvesCount(effectiveCabinetHeightMm);

  const backWallZ = -safeRoomL / 2;
  const wallThickness = 0.08;
  const isMediaRoom = Boolean(hasTvUnit || roomType === 'LIVING_ROOM' || roomType === 'MAJLIS');

  // Dynamic Three.js light calibration matching Lighting Mode buttons
  const lightTheme =
    lightingMode === 'WARM_2700K'
      ? {
          ambient: 0.48,
          mainColor: '#ffd9a0',
          mainIntensity: 1.05,
          ledColor: '#ffb347',
          bg: 'from-[#1a130b] via-[#0f172a] to-[#090d16]',
        }
      : lightingMode === 'BRONZE_ACCENT'
        ? {
            ambient: 0.45,
            mainColor: '#f5b971',
            mainIntensity: 0.95,
            ledColor: '#f59e0b',
            bg: 'from-[#1c1008] via-[#111827] to-[#080c15]',
          }
        : {
            ambient: 0.72,
            mainColor: '#f8fafc',
            mainIntensity: 1.2,
            ledColor: '#bae6fd',
            bg: 'from-[#0f172a] via-[#131c31] to-[#0B1120]',
          };

  const triggerPreset = (next: Room3DCameraPreset) => {
    setCameraPreset(next);
    setPresetTick((n) => n + 1);
  };

  return (
    <div
      className={`relative h-[430px] md:h-[490px] w-full overflow-hidden rounded-2xl border border-sky-500/35 bg-gradient-to-b ${lightTheme.bg} shadow-inner`}
    >
      {/* Top Left Telemetry Pill */}
      <div className="pointer-events-none absolute start-3 top-3 z-10 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-slate-950/85 border border-sky-500/40 px-2.5 py-1 text-[10px] font-bold text-sky-300 backdrop-blur">
          {safeRoomW.toFixed(1)}m × {safeRoomL.toFixed(1)}m × {safeRoomH.toFixed(1)}m {isAr ? 'غرفة' : 'Room'}
        </span>
        <span className="rounded-full bg-slate-950/85 border border-amber-400/40 px-2.5 py-1 text-[10px] font-mono font-bold text-amber-300 backdrop-blur">
          {effectiveCabinetWidthMm}×{effectiveCabinetHeightMm}×{cabinetDepthMm}mm · {doorsCount} {isAr ? 'أبواب' : 'Doors'}
        </span>
      </div>

      {/* Top Right Interactive Door Controls */}
      <div className="absolute end-3 top-3 z-10 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onToggleDoorOpen}
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition backdrop-blur ${
            openDoors
              ? 'bg-amber-500 text-slate-950 border-amber-300'
              : 'bg-slate-950/85 text-white border-slate-700 hover:border-amber-400'
          }`}
        >
          {openDoors
            ? isAr
              ? '🔓 إغلاق الأبواب'
              : '🔓 Close Doors'
            : isAr
              ? '🚪 فتح الأبواب (شاهد الداخل)'
              : '🚪 Open Doors (See Inside)'}
        </button>

        <button
          type="button"
          onClick={onToggleShowDoors}
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition backdrop-blur ${
            !showDoors
              ? 'bg-sky-500 text-slate-950 border-sky-300'
              : 'bg-slate-950/85 text-slate-200 border-slate-700 hover:border-sky-400'
          }`}
        >
          {showDoors
            ? isAr
              ? '👁️ إخفاء الأبواب'
              : '👁️ Hide Doors'
            : isAr
              ? '👁️ إظهار الأبواب'
              : '👁️ Show Doors'}
        </button>
      </div>

      {/* Bottom Camera Presets HUD */}
      <div className="absolute bottom-3 inset-x-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap gap-1.5 bg-slate-950/80 border border-slate-800 p-1 rounded-xl backdrop-blur">
          <button
            type="button"
            onClick={() => triggerPreset('OUTSIDE_ROOM')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
              cameraPreset === 'OUTSIDE_ROOM'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {isAr ? '🏠 خارج الغرفة' : '🏠 Outside View'}
          </button>
          <button
            type="button"
            onClick={() => triggerPreset('INSIDE_ROOM')}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
              cameraPreset === 'INSIDE_ROOM'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {isAr ? '🚶 داخل الغرفة' : '🚶 Walk Inside'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!openDoors) onToggleDoorOpen();
              triggerPreset('INSIDE_CABINET');
            }}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
              cameraPreset === 'INSIDE_CABINET'
                ? 'bg-amber-400 text-slate-950'
                : 'text-amber-300 hover:text-amber-200'
            }`}
          >
            {isAr ? '🔍 داخل الخزانة' : '🔍 Inside Wardrobe'}
          </button>
        </div>

        <span className="hidden sm:inline-block rounded-lg bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-400 border border-slate-800/80 backdrop-blur">
          {isAr
            ? 'اسحب للتدوير · عجلة الماوس للتكبير والتصغير · كليك يمين للتحريك'
            : 'Drag: Rotate 360° · Scroll: Zoom In/Out · Right-drag: Move'}
        </span>
      </div>

      <WebGLErrorBoundary>
      <Canvas shadows camera={{ position: [3.2, 2.6, 4.5], fov: 44 }}>
        <ambientLight intensity={lightTheme.ambient} color={lightTheme.mainColor} />
        <directionalLight
          position={[3.5, safeRoomH + 2, 4.5]}
          intensity={lightTheme.mainIntensity}
          color={lightTheme.mainColor}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-3, 2.2, 2]} intensity={0.45} color={lightTheme.mainColor} />
        <pointLight
          position={[0, safeRoomH - 0.15, backWallZ + safeRoomL * 0.4]}
          intensity={1.1}
          color={lightTheme.ledColor}
          distance={9}
        />

        <Suspense fallback={null}>
          {/* 1. Architectural Floor */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
            <planeGeometry args={[safeRoomW, safeRoomL]} />
            <meshStandardMaterial color="#2a231c" roughness={0.55} />
          </mesh>
          <gridHelper
            args={[Math.max(safeRoomW, safeRoomL), 10, '#38bdf8', '#334155']}
            position={[0, 0.003, 0]}
          />

          {/* 2. Back Architectural Wall */}
          <mesh
            position={[0, safeRoomH / 2, backWallZ - wallThickness / 2]}
            receiveShadow
          >
            <boxGeometry args={[safeRoomW + wallThickness * 2, safeRoomH, wallThickness]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>

          {/* 2B. Optional Architectural Wall-Cladding (Artificial Marble / Backlit Onyx / Fluted MDF) */}
          {wallCladdingMode === 'ARTIFICIAL_MARBLE' && (
            <mesh position={[0, safeRoomH / 2, backWallZ + 0.008]} receiveShadow>
              <boxGeometry args={[safeRoomW - 0.12, safeRoomH - 0.12, 0.014]} />
              <meshStandardMaterial color="#eae7e0" roughness={0.18} metalness={0.08} />
            </mesh>
          )}
          {wallCladdingMode === 'BACKLIT_ONYX' && (
            <mesh position={[0, safeRoomH / 2, backWallZ + 0.008]}>
              <boxGeometry args={[safeRoomW - 0.12, safeRoomH - 0.12, 0.016]} />
              <meshStandardMaterial
                color="#d99b52"
                emissive="#f59e0b"
                emissiveIntensity={0.42}
                roughness={0.25}
              />
            </mesh>
          )}
          {wallCladdingMode === 'FLUTED_MDF' &&
            Array.from({ length: Math.min(28, Math.floor(safeRoomW / 0.16)) }).map((_, sIdx, arr) => {
              const step = (safeRoomW - 0.2) / Math.max(1, arr.length);
              const x = -safeRoomW / 2 + 0.1 + step * (sIdx + 0.5);
              return (
                <mesh key={`slat-${sIdx}`} position={[x, safeRoomH / 2, backWallZ + 0.01]} receiveShadow>
                  <boxGeometry args={[0.045, safeRoomH - 0.08, 0.018]} />
                  <meshStandardMaterial color="#6e4e3d" roughness={0.55} />
                </mesh>
              );
            })}

          {/* 3. Left Cutaway Wall (Open on right/front for unobstructed 360 orbit) */}
          <mesh
            position={[-safeRoomW / 2 - wallThickness / 2, safeRoomH / 2, 0]}
            receiveShadow
          >
            <boxGeometry args={[wallThickness, safeRoomH, safeRoomL]} />
            <meshStandardMaterial color="#172033" roughness={0.85} />
          </mesh>

          {/* 4. Recessed Architectural Ceiling LED Strip along Back Wall */}
          <mesh position={[0, safeRoomH - 0.04, backWallZ + 0.18]}>
            <boxGeometry args={[safeRoomW - 0.3, 0.03, 0.04]} />
            <meshStandardMaterial
              color={lightTheme.ledColor}
              emissive={lightTheme.ledColor}
              emissiveIntensity={1.6}
            />
          </mesh>

          {/* 5. Main Parametric Bespoke Cabinetry (Flush on floor Y=0, flush against back wall) */}
          <group position={[0, cabH / 2, backWallZ + cabD / 2 + 0.02]}>
            <ParametricWardrobe
              widthMm={effectiveCabinetWidthMm}
              heightMm={effectiveCabinetHeightMm}
              depthMm={cabinetDepthMm}
              doorsCount={doorsCount}
              drawersCount={drawersCount}
              shelvesCount={effectiveShelves}
              carcassColor={carcassColor}
              shutterColor={shutterColor}
              openDoors={openDoors}
              showDoors={showDoors}
              onToggleDoorOpen={onToggleDoorOpen}
            />
          </group>

          {/* Under-cabinet ambient LED floor wash */}
          <mesh position={[0, 0.015, backWallZ + cabD + 0.05]}>
            <boxGeometry args={[cabW, 0.018, 0.02]} />
            <meshStandardMaterial
              color={lightTheme.ledColor}
              emissive={lightTheme.ledColor}
              emissiveIntensity={1.8}
            />
          </mesh>

          {/* 6. Optional 3D Luxury Center Island with Tempered Bronze Glass Top */}
          {hasIsland && safeRoomL >= 3.2 && (
            <group position={[0, 0, backWallZ + cabD + 1.35]}>
              {/* Island Body */}
              <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
                <boxGeometry args={[Math.min(1.5, safeRoomW * 0.45), 0.84, 0.72]} />
                <meshStandardMaterial color={carcassColor} roughness={0.42} />
              </mesh>
              {/* Bronze Glass Display Top */}
              <mesh position={[0, 0.86, 0]} castShadow>
                <boxGeometry args={[Math.min(1.54, safeRoomW * 0.46), 0.03, 0.76]} />
                <meshStandardMaterial
                  color="#926239"
                  roughness={0.15}
                  metalness={0.4}
                  transparent
                  opacity={0.78}
                />
              </mesh>
              {/* Island Plinth */}
              <mesh position={[0, 0.04, 0]}>
                <boxGeometry args={[Math.min(1.42, safeRoomW * 0.42), 0.08, 0.66]} />
                <meshStandardMaterial color="#18181b" roughness={0.7} />
              </mesh>
            </group>
          )}

          {/* 7. Optional Floating TV Panel on Left Side Wall for Living / Majlis */}
          {isMediaRoom && (
            <group position={[-safeRoomW / 2 + 0.06, 1.35, 0.35]} rotation={[0, Math.PI / 2, 0]}>
              <mesh castShadow>
                <boxGeometry args={[1.65, 0.95, 0.04]} />
                <meshStandardMaterial color="#09090b" roughness={0.2} metalness={0.5} />
              </mesh>
              <mesh position={[0, -0.72, 0.14]} castShadow receiveShadow>
                <boxGeometry args={[2.1, 0.34, 0.34]} />
                <meshStandardMaterial color={shutterColor} roughness={0.38} />
              </mesh>
            </group>
          )}

          <ContactShadows position={[0, 0.004, 0]} opacity={0.45} scale={10} blur={2.1} />
        </Suspense>

        <CameraRig
          preset={cameraPreset}
          presetTick={presetTick}
          roomW={safeRoomW}
          roomL={safeRoomL}
          roomH={safeRoomH}
          cabinetH={cabH}
          cabinetD={cabD}
        />
      </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
