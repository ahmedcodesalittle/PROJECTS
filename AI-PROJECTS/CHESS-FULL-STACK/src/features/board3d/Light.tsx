import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Mode } from '@/features/settings/look';

const SHADOWS = { 'shadow-mapSize': [2048, 2048] as [number, number], 'shadow-bias': -0.0004, 'shadow-normalBias': 0.02 };

/** Something for polished surfaces to reflect. A plain room with soft windows, made once and never shown. */
function useRoom() {
  const get = useThree((state) => state.get);
  useEffect(() => {
    const { gl, scene, invalidate } = get();
    const maker = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const reflections = maker.fromScene(room, 0.04);
    scene.environment = reflections.texture;
    scene.environmentIntensity = 0.3;
    invalidate();
    return () => {
      scene.environment = null;
      reflections.dispose();
      room.dispose();
      maker.dispose();
    };
  }, [get]);
}

/** Daylight from a window, or one warm lamp at night. It stays on the viewer's left whichever side they sit. */
export function Light({ mode, turned }: { mode: Mode; turned: boolean }) {
  useRoom();
  return (
    <group rotation-y={turned ? Math.PI : 0}>
      {mode === 'dark' ? (
        <>
          <spotLight
            position={[-4.5, 9, 5]}
            color="#ffd6a6"
            intensity={2.8}
            decay={0}
            angle={0.6}
            penumbra={0.9}
            castShadow
            {...SHADOWS}
          />
          <directionalLight position={[3, 5, -7]} color="#c6ccd8" intensity={0.9} />
          <directionalLight position={[1, 2, 9]} color="#ffe2bf" intensity={0.5} />
        </>
      ) : (
        <>
          <directionalLight position={[-4.5, 8, 4.5]} color="#fff4e2" intensity={2.25} castShadow {...SHADOWS}>
            <orthographicCamera attach="shadow-camera" args={[-7, 7, 7, -7, 1, 24]} />
          </directionalLight>
          <directionalLight position={[4, 4, -7]} color="#f2f4fa" intensity={0.35} />
          <hemisphereLight args={['#ffffff', '#a8977f', 0.18]} />
        </>
      )}
    </group>
  );
}
