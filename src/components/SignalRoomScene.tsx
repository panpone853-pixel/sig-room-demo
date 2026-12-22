import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameProgress, STATIONS, StationId } from '../types';
import { buildApartment, BuiltApartment } from '../three/buildApartment';
import { createRoomTextures } from '../three/textures';

interface SignalRoomSceneProps {
  activeStation: StationId | null;
  progress: GameProgress;
  jumpTargetId: StationId | null;
  onJumpComplete: () => void;
  onOpenStation: (id: StationId) => void;
  onNearbyStationChange: (id: StationId | null) => void;
  onHoverStationChange: (id: StationId | null) => void;
}

const EYE_HEIGHT = 1.56;
const ROOM_LIMIT_X = 3.9;
const ROOM_LIMIT_Z = 3.1;

// Pre-allocated math helpers (zero GC inside animation loop)
const _vecForward = new THREE.Vector3();
const _vecRight = new THREE.Vector3();
const _vecMove = new THREE.Vector3();
const _vecUp = new THREE.Vector3(0, 1, 0);
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _tempEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _tempQuat = new THREE.Quaternion();
const _tempMat = new THREE.Matrix4();
const _pointerNdc = new THREE.Vector2();
const _colorAmber = new THREE.Color();
const _colorDone = new THREE.Color(0x69c7a4);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function SignalRoomScene({
  activeStation,
  progress,
  jumpTargetId,
  onJumpComplete,
  onOpenStation,
  onNearbyStationChange,
  onHoverStationChange,
}: SignalRoomSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  // Refs to keep React UI state updates decoupled from the WebGL lifecycle
  const activeStationRef = useRef<StationId | null>(activeStation);
  const progressRef = useRef<GameProgress>(progress);
  const onOpenStationRef = useRef(onOpenStation);
  const onNearbyRef = useRef(onNearbyStationChange);
  const onHoverRef = useRef(onHoverStationChange);
  const onJumpCompleteRef = useRef(onJumpComplete);

  const glideRef = useRef<{
    active: boolean;
    camPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }>({
    active: false,
    camPos: new THREE.Vector3(),
    lookAt: new THREE.Vector3(),
  });

  activeStationRef.current = activeStation;
  progressRef.current = progress;
  onOpenStationRef.current = onOpenStation;
  onNearbyRef.current = onNearbyStationChange;
  onHoverRef.current = onHoverStationChange;
  onJumpCompleteRef.current = onJumpComplete;

  useEffect(() => {
    if (!jumpTargetId) return;
    const meta = STATIONS.find((s) => s.id === jumpTargetId);
    if (!meta) return;
    glideRef.current = {
      active: true,
      camPos: new THREE.Vector3(meta.camPos[0], meta.camPos[1], meta.camPos[2]),
      lookAt: new THREE.Vector3(meta.lookAt[0], meta.lookAt[1], meta.lookAt[2]),
    };
  }, [jumpTargetId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const domCanvas = renderer.domElement;
    domCanvas.style.display = 'block';
    domCanvas.style.width = '100%';
    domCanvas.style.height = '100%';
    domCanvas.style.cursor = 'grab';
    container.appendChild(domCanvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    domCanvas.addEventListener('webglcontextlost', onContextLost);
    domCanvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x11151d);
    scene.fog = new THREE.FogExp2(0x141822, 0.042);

    // Zero-dependency procedural studio environment reflections for brushed aluminum & brass
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Warm/cool hemisphere ambient fill
    const hemi = new THREE.HemisphereLight(0x9ab3d8, 0x3f2d21, 0.72);
    scene.add(hemi);

    const camera = new THREE.PerspectiveCamera(
      56,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      40,
    );
    camera.position.set(0.25, EYE_HEIGHT, 2.35);
    let yaw = 0.06;
    let pitch = -0.14;
    _tempEuler.set(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(_tempEuler);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createRoomTextures(maxAniso);
    const apartment: BuiltApartment = buildApartment(textures, isSoftwareGl);
    scene.add(apartment.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const hitMeshes = apartment.stations.map((s) => s.hitMesh);
    const raycaster = new THREE.Raycaster();

    // Input state
    const keys: Record<string, boolean> = {};
    let dragging = false;
    let dragMoved = false;
    let lastX = 0;
    let lastY = 0;
    let lastHoverId: StationId | null = null;
    let lastNearbyId: StationId | null = null;
    let lastRaycastTime = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (activeStationRef.current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      keys[e.code] = true;
      if (e.code === 'KeyE' && lastNearbyId) {
        onOpenStationRef.current(lastNearbyId);
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (glideRef.current.active) {
          glideRef.current.active = false;
          onJumpCompleteRef.current();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (activeStationRef.current) return;
      dragging = true;
      dragMoved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      domCanvas.style.cursor = 'grabbing';
      if (glideRef.current.active) {
        glideRef.current.active = false;
        onJumpCompleteRef.current();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeStationRef.current) return;
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw -= dx * 0.0038;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0032, -0.78, 0.58);
      } else {
        const now = performance.now();
        if (now - lastRaycastTime < 60) return;
        lastRaycastTime = now;
        const rect = domCanvas.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        const nextHover = hits.length > 0 ? (hits[0].object.userData.stationId as StationId) : null;
        if (nextHover !== lastHoverId) {
          lastHoverId = nextHover;
          onHoverRef.current(nextHover);
          domCanvas.style.cursor = nextHover ? 'pointer' : 'grab';
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      domCanvas.style.cursor = lastHoverId ? 'pointer' : 'grab';
      if (!dragMoved && !activeStationRef.current) {
        const rect = domCanvas.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length > 0) {
          const hitId = hits[0].object.userData.stationId as StationId;
          onOpenStationRef.current(hitId);
        }
      }
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);
    domCanvas.addEventListener('pointerdown', onPointerDown);
    domCanvas.addEventListener('pointermove', onPointerMove);

    // Animation loop with software WebGL pacing via GPU fence sync
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function stepAndRender() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      // 1. Camera glide preset OR manual first-person WASD locomotion
      if (glideRef.current.active && !activeStationRef.current) {
        _camTargetPos.copy(glideRef.current.camPos);
        _camTargetLook.copy(glideRef.current.lookAt);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 4.8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 4.8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 4.8, dt);

        _tempMat.lookAt(camera.position, _camTargetLook, _vecUp);
        _tempQuat.setFromRotationMatrix(_tempMat);
        camera.quaternion.slerp(_tempQuat, 1 - Math.exp(-5.4 * dt));
        _tempEuler.setFromQuaternion(camera.quaternion, 'YXZ');
        yaw = _tempEuler.y;
        pitch = _tempEuler.x;

        if (camera.position.distanceTo(_camTargetPos) < 0.06) {
          glideRef.current.active = false;
          onJumpCompleteRef.current();
        }
      } else {
        if (!activeStationRef.current) {
          _vecForward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
          _vecRight.set(Math.cos(yaw), 0, -Math.sin(yaw));
          _vecMove.set(0, 0, 0);
          if (keys['KeyW'] || keys['ArrowUp']) _vecMove.add(_vecForward);
          if (keys['KeyS'] || keys['ArrowDown']) _vecMove.sub(_vecForward);
          if (keys['KeyD'] || keys['ArrowRight']) _vecMove.add(_vecRight);
          if (keys['KeyA'] || keys['ArrowLeft']) _vecMove.sub(_vecRight);

          if (_vecMove.lengthSq() > 0) {
            _vecMove.normalize().multiplyScalar(2.65 * dt);
            const nextX = THREE.MathUtils.clamp(camera.position.x + _vecMove.x, -ROOM_LIMIT_X, ROOM_LIMIT_X);
            const nextZ = THREE.MathUtils.clamp(camera.position.z + _vecMove.z, -ROOM_LIMIT_Z, ROOM_LIMIT_Z);

            // Simple box collision check against desk, console, coffee table, armchair
            let blockedX = false;
            let blockedZ = false;
            for (let i = 0; i < apartment.colliders.length; i++) {
              const box = apartment.colliders[i];
              if (
                nextX > box.min.x &&
                nextX < box.max.x &&
                camera.position.z > box.min.y &&
                camera.position.z < box.max.y
              ) {
                blockedX = true;
              }
              if (
                camera.position.x > box.min.x &&
                camera.position.x < box.max.x &&
                nextZ > box.min.y &&
                nextZ < box.max.y
              ) {
                blockedZ = true;
              }
            }
            if (!blockedX) camera.position.x = nextX;
            if (!blockedZ) camera.position.z = nextZ;
          }
          // Subtle breathing height settle
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            EYE_HEIGHT + Math.sin(elapsed * 1.4) * 0.008,
            6,
            dt,
          );
        }
        _tempEuler.set(pitch, yaw, 0, 'YXZ');
        camera.quaternion.setFromEuler(_tempEuler);
      }

      // 2. Ambient prop motion (reel-to-reel spools, CRT scan sweep, dust motes, probe tip glow)
      for (let i = 0; i < apartment.reels.length; i++) {
        apartment.reels[i].rotation.z -= dt * (0.95 + i * 0.05);
      }
      const scanT = (elapsed * 0.42) % 1;
      apartment.crtScanBar.position.x = -0.275 + scanT * 0.33;
      apartment.probeTipMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 2.6) * 0.45;
      apartment.dustPoints.position.y = Math.sin(elapsed * 0.32) * 0.06;
      apartment.dustPoints.rotation.y = elapsed * 0.015;

      // 3. Proximity detection & grounded ring indicator updates
      let closestId: StationId | null = null;
      let closestDist = 2.6;
      for (let i = 0; i < apartment.stations.length; i++) {
        const st = apartment.stations[i];
        const dist = camera.position.distanceTo(st.anchorWorld);
        if (dist < closestDist) {
          closestDist = dist;
          closestId = st.id;
        }
        const meta = STATIONS.find((m) => m.id === st.id)!;
        const isDone = st.id !== 'report' && progressRef.current[st.id].completed;
        const isFocused = lastHoverId === st.id || closestId === st.id;
        if (isDone) {
          st.ringMat.color.copy(_colorDone);
          st.ringMat.opacity = isFocused ? 0.92 : 0.48;
        } else {
          _colorAmber.set(meta.accentHex);
          st.ringMat.color.copy(_colorAmber);
          st.ringMat.opacity = isFocused ? 0.9 : 0.36;
        }
      }

      if (closestId !== lastNearbyId) {
        lastNearbyId = closestId;
        onNearbyRef.current(closestId);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(stepAndRender);
      } else {
        frameId = requestAnimationFrame(stepAndRender);
      }
    }

    frameId = requestAnimationFrame(stepAndRender);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      domCanvas.removeEventListener('pointerdown', onPointerDown);
      domCanvas.removeEventListener('pointermove', onPointerMove);
      domCanvas.removeEventListener('webglcontextlost', onContextLost);
      domCanvas.removeEventListener('webglcontextrestored', onContextRestored);
      apartment.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (domCanvas.parentNode === container) {
        container.removeChild(domCanvas);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#111318] text-[#eceae4] p-6 text-center">
          <div className="max-w-sm space-y-2">
            <h2 className="font-display text-2xl">Display context paused</h2>
            <p className="text-sm text-[#eceae4]/70">
              Your browser reclaimed the graphics context. Reload the page to restore the 3D apartment room.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
