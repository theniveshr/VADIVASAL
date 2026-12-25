import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface Props {
  className?: string;
}

function createLinenCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EFE9DD';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) {
      ctx.fillStyle = i % 8 === 0 ? 'rgba(130, 120, 102, 0.08)' : 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(i, 0, 1, 256);
      ctx.fillRect(0, i, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#DDD5C7';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 6) {
      const alpha = 0.04 + (Math.sin(y * 0.25) + 1) * 0.03;
      ctx.fillStyle = `rgba(98, 88, 74, ${alpha})`;
      ctx.fillRect(0, y, 256, 3);
    }
    for (let i = 0; i < 180; i++) {
      const x = (i * 73) % 256;
      const y = (i * 41) % 256;
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, 4, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
    grad.addColorStop(0, 'rgba(23, 23, 23, 0.42)');
    grad.addColorStop(0.55, 'rgba(23, 23, 23, 0.14)');
    grad.addColorStop(1, 'rgba(23, 23, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export default function FashionShowcase3D({ className = '' }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) {
        setFallback(true);
        return;
      }
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const width = mount.clientWidth || 420;
    const height = mount.clientHeight || 420;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(0, 1.85, 6.2);
    camera.lookAt(0, 1.15, 0);

    // 3-point warm/cool studio lighting
    const hemi = new THREE.HemisphereLight(0xf6f2ea, 0x7c7469, 1.1);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
    key.position.set(4, 6, 4.5);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 16;
    const d = 3.2;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xe87532, 0.9);
    rim.position.set(-4, 3, -3.5);
    scene.add(rim);

    // Procedural materials
    const linenTex = createLinenCanvasTexture();
    const stoneTex = createStoneTexture();
    const shadowTex = createContactShadowTexture();
    linenTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    stoneTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.85,
      metalness: 0.04,
    });
    const charcoalMat = new THREE.MeshStandardMaterial({
      color: 0x1e1d1b,
      roughness: 0.62,
      metalness: 0.18,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc98b55,
      roughness: 0.24,
      metalness: 0.92,
      anisotropy: 0.6,
    });
    const orangeAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe87532,
      roughness: 0.42,
      metalness: 0.22,
    });
    const linenMat = new THREE.MeshStandardMaterial({
      map: linenTex,
      color: 0xf7f2e8,
      roughness: 0.88,
      metalness: 0.02,
    });
    const darkLinenMat = new THREE.MeshStandardMaterial({
      color: 0x26282c,
      roughness: 0.82,
      metalness: 0.05,
    });

    // Root stage group
    const root = new THREE.Group();
    scene.add(root);

    // Soft radial contact shadow plane
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    root.add(shadowPlane);

    // Stepped travertine plinth
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.62, 0.24, 48), stoneMat);
    basePlinth.position.y = 0.12;
    basePlinth.receiveShadow = true;
    root.add(basePlinth);

    const upperPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 0.22, 48), charcoalMat);
    upperPlinth.position.y = 0.35;
    upperPlinth.castShadow = true;
    upperPlinth.receiveShadow = true;
    root.add(upperPlinth);

    const brassTrim = new THREE.Mesh(new THREE.TorusGeometry(1.21, 0.018, 16, 64), brassMat);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.46;
    root.add(brassTrim);

    // Composite bespoke tailor's form (multi-part group: stand, collar, shirt torso, placket, buttons, lapel, shoulder yoke)
    const displaySubject = new THREE.Group();
    displaySubject.position.y = 0.46;
    root.add(displaySubject);

    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.65, 24), brassMat);
    standPole.position.y = 0.32;
    displaySubject.add(standPole);

    // Lathe silhouette of tailored shirt torso
    const torsoPoints = [
      new THREE.Vector2(0.0, 0.55),
      new THREE.Vector2(0.46, 0.55),
      new THREE.Vector2(0.51, 0.88),
      new THREE.Vector2(0.56, 1.25),
      new THREE.Vector2(0.66, 1.62),
      new THREE.Vector2(0.58, 1.84),
      new THREE.Vector2(0.28, 1.94),
      new THREE.Vector2(0.24, 2.04),
      new THREE.Vector2(0.0, 2.04),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPoints, 36);
    torsoGeo.scale(1.0, 1.0, 0.56);
    const torso = new THREE.Mesh(torsoGeo, linenMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    displaySubject.add(torso);

    // Collar ring + crisp stand
    const collarGeo = new THREE.TorusGeometry(0.245, 0.048, 14, 40);
    collarGeo.scale(1.05, 1.0, 0.82);
    const collar = new THREE.Mesh(collarGeo, linenMat);
    collar.rotation.x = Math.PI / 2 - 0.14;
    collar.position.set(0, 1.98, 0.01);
    displaySubject.add(collar);

    // Subtle dark waistcoat / layered jacket drape accent on left & right shoulders
    const drapeGeo = new THREE.CylinderGeometry(0.58, 0.49, 0.72, 24, 1, true, Math.PI * 0.25, Math.PI * 0.5);
    drapeGeo.scale(1.03, 1, 0.6);
    const drapeLeft = new THREE.Mesh(drapeGeo, darkLinenMat);
    drapeLeft.position.set(-0.08, 1.48, 0.02);
    drapeLeft.rotation.y = Math.PI * 0.45;
    displaySubject.add(drapeLeft);

    // Center placket strip & buttons
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.32, 0.04), linenMat);
    placket.position.set(0, 1.24, 0.31);
    placket.rotation.x = -0.05;
    displaySubject.add(placket);

    const buttonGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.018, 16);
    buttonGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const btn = new THREE.Mesh(buttonGeo, orangeAccentMat);
      btn.position.set(0, 1.72 - i * 0.24, 0.335 - i * 0.012);
      displaySubject.add(btn);
    }

    // Subtle breast pocket
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.24, 0.03), linenMat);
    pocket.position.set(0.24, 1.46, 0.285);
    pocket.rotation.y = 0.26;
    displaySubject.add(pocket);

    // Pocket welt burnt-orange stitch line
    const welt = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.022, 0.036), orangeAccentMat);
    welt.position.set(0.24, 1.565, 0.292);
    welt.rotation.y = 0.26;
    displaySubject.add(welt);

    // Brass finial on neck cap
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 16), brassMat);
    finial.scale.set(1, 0.72, 1);
    finial.position.y = 2.09;
    displaySubject.add(finial);

    // Sleek orbiting architectural ring (motif propagation)
    const orbitRing = new THREE.Group();
    orbitRing.position.y = 1.42;
    orbitRing.rotation.z = 0.34;
    orbitRing.rotation.x = 0.22;
    root.add(orbitRing);

    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.014, 16, 80), brassMat);
    orbitRing.add(ringMesh);

    // Small burnt-orange price-tag medallion riding on the ring
    const tagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.028), orangeAccentMat);
    tagMesh.position.set(1.38, 0, 0);
    tagMesh.rotation.y = Math.PI / 2;
    orbitRing.add(tagMesh);

    // Drag interaction (gentle horizontal orbit)
    let targetYaw = -0.35;
    let currentYaw = -0.35;
    let dragging = false;
    let lastX = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      targetYaw += dx * 0.008;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 10);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 10);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (!prefersReduced && !dragging) {
        targetYaw += dt * 0.24;
      }
      currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 5, dt);
      displaySubject.rotation.y = currentYaw;
      orbitRing.rotation.y = -elapsed * (prefersReduced ? 0 : 0.22);
      displaySubject.position.y = 0.46 + (prefersReduced ? 0 : Math.sin(elapsed * 1.1) * 0.025);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (prefersReduced) {
      displaySubject.rotation.y = -0.35;
      renderer.render(scene, camera);
    } else {
      tick();
    }

    const onResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || 420;
      const h = mount.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      linenTex.dispose();
      stoneTex.dispose();
      shadowTex.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className={`flex flex-col items-center justify-center rounded-sm bg-[#EFECE6] p-8 text-center ${className}`}>
        <div className="font-display text-3xl text-[#171717]">Tailored Craft</div>
        <p className="mt-2 max-w-xs text-sm text-[#66635E]">
          Breathable linens, cotton checks, and structured everyday essentials.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative select-none ${className}`}>
      <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D tailored garment display" />
      <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs text-[#66635E]">
        Drag to rotate · Interactive atelier preview
      </p>
    </div>
  );
}
