import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface StageContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
}

export interface StageFrameState {
  elapsed: number;
  delta: number;
  pointerX: number;
  pointerY: number;
  hover: number;
  hovered: boolean;
}

export interface MountStageOptions {
  fov?: number;
  cameraZ?: number;
  cameraY?: number;
  exposure?: number;
  build: (ctx: StageContext) => (state: StageFrameState) => void;
}

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function mountThreeStage(
  container: HTMLElement,
  options: MountStageOptions
): () => void {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSoftwareGl = detectSoftwareGl();

  const width = Math.max(container.clientWidth, 120);
  const height = Math.max(container.clientHeight, 120);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return () => {};
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.exposure ?? 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    options.fov ?? 36,
    width / height,
    0.1,
    60
  );
  camera.position.set(0, options.cameraY ?? 0.2, options.cameraZ ?? 6.2);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const updateFrame = options.build({
    scene,
    camera,
    renderer,
    trackGeo: <T extends THREE.BufferGeometry>(g: T): T => {
      geos.push(g);
      return g;
    },
    trackMat: <T extends THREE.Material>(m: T): T => {
      mats.push(m);
      return m;
    },
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const pointer = { x: 0, y: 0, hovered: false };
  const onPointerMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointer.x = THREE.MathUtils.clamp(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -1.4,
      1.4
    );
    pointer.y = THREE.MathUtils.clamp(
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
      -1.4,
      1.4
    );
    pointer.hovered =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
  };
  const onPointerLeave = () => {
    pointer.hovered = false;
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerleave', onPointerLeave, { passive: true });

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const nw = Math.max(Math.floor(entry.contentRect.width), 80);
    const nh = Math.max(Math.floor(entry.contentRect.height), 80);
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  });
  resizeObserver.observe(container);

  let frameId = 0;
  let disposed = false;
  const clock = new THREE.Clock();
  let elapsed = 0;
  let px = 0;
  let py = 0;
  let hover = 0;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync
          ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
          : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function tick() {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), 0.05);
    if (!prefersReduced) elapsed += delta;

    px = THREE.MathUtils.damp(px, pointer.x, 4.5, delta);
    py = THREE.MathUtils.damp(py, pointer.y, 4.5, delta);
    hover = THREE.MathUtils.damp(hover, pointer.hovered ? 1 : 0, 5, delta);

    updateFrame({
      elapsed,
      delta,
      pointerX: px,
      pointerY: py,
      hover,
      hovered: pointer.hovered,
    });

    renderer.render(scene, camera);

    if (prefersReduced && !pointer.hovered) {
      frameId = window.setTimeout(tick, 180);
    } else if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }
  }

  tick();

  return () => {
    disposed = true;
    window.cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    resizeObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerleave', onPointerLeave);
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    envTex.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };
}
