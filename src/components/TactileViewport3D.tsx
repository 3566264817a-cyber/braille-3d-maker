import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Eye,
  Layers,
  Maximize2,
  RotateCcw,
  ScanSearch,
  Sparkles,
} from 'lucide-react';
import type { CompiledTactileModel, TriangleMesh } from '../types';
import { MARBURG_MEDIUM } from '../types';
import type { I18nStrings, Locale, ViewportMode } from './i18n';

interface TactileViewport3DProps {
  model: CompiledTactileModel;
  mode: ViewportMode;
  onModeChange: (mode: ViewportMode) => void;
  highContrast: boolean;
  locale: Locale;
  t: I18nStrings;
}

type CameraViewPreset = 'iso' | 'top' | 'reset';

function createBufferGeometryFromTriangleMesh(mesh: TriangleMesh): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  if (mesh.normals && mesh.normals.length === mesh.positions.length) {
    geo.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  }
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  if (!mesh.normals || mesh.normals.length !== mesh.positions.length) {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    const withGeo = obj as { geometry?: THREE.BufferGeometry };
    if (withGeo.geometry) {
      geometries.add(withGeo.geometry);
    }
    const withMat = obj as { material?: THREE.Material | THREE.Material[] };
    if (Array.isArray(withMat.material)) {
      withMat.material.forEach((m) => materials.add(m));
    } else if (withMat.material) {
      materials.add(withMat.material);
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

function buildRulerGroup(widthMm: number, depthMm: number, highContrast: boolean): THREE.Group {
  const group = new THREE.Group();
  const halfW = widthMm / 2;
  const halfD = depthMm / 2;
  const offset = 5.5;
  const lineColor = highContrast ? 0xffe600 : 0x94a3b8;
  const accentColor = highContrast ? 0x00e5ff : 0xf59e0b;

  const positions: number[] = [];
  const accentPositions: number[] = [];

  // Front X-axis millimeter ruler (World +Z side)
  const zRuler = halfD + offset;
  positions.push(-halfW, 0.1, zRuler, halfW, 0.1, zRuler);
  accentPositions.push(-halfW, 0.1, zRuler - 2.2, -halfW, 0.1, zRuler + 2.2);
  accentPositions.push(halfW, 0.1, zRuler - 2.2, halfW, 0.1, zRuler + 2.2);
  for (let mm = 0; mm <= widthMm + 0.001; mm += 10) {
    const x = -halfW + mm;
    const tick = mm % 50 === 0 ? 2.6 : 1.4;
    positions.push(x, 0.1, zRuler, x, 0.1, zRuler + tick);
  }

  // Right Y-axis (depth) millimeter ruler (World +X side)
  const xRuler = halfW + offset;
  positions.push(xRuler, 0.1, -halfD, xRuler, 0.1, halfD);
  accentPositions.push(xRuler - 2.2, 0.1, -halfD, xRuler + 2.2, 0.1, -halfD);
  accentPositions.push(xRuler - 2.2, 0.1, halfD, xRuler + 2.2, 0.1, halfD);
  for (let mm = 0; mm <= depthMm + 0.001; mm += 10) {
    const z = halfD - mm;
    const tick = mm % 50 === 0 ? 2.6 : 1.4;
    positions.push(xRuler, 0.1, z, xRuler + tick, 0.1, z);
  }

  const mainGeo = new THREE.BufferGeometry();
  mainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mainMat = new THREE.LineBasicMaterial({
    color: lineColor,
    transparent: true,
    opacity: highContrast ? 0.92 : 0.62,
  });
  group.add(new THREE.LineSegments(mainGeo, mainMat));

  const accentGeo = new THREE.BufferGeometry();
  accentGeo.setAttribute('position', new THREE.Float32BufferAttribute(accentPositions, 3));
  const accentMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.95,
  });
  group.add(new THREE.LineSegments(accentGeo, accentMat));

  return group;
}

export function TactileViewport3D({
  model,
  mode,
  onModeChange,
  highContrast,
  locale,
  t,
}: TactileViewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const pulseTargetsRef = useRef<
    Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; baseScale: number }>
  >([]);
  const boundsRef = useRef(model.bounds);
  const lastSpanRef = useRef<number>(0);
  boundsRef.current = model.bounds;

  const setCameraPreset = (preset: CameraViewPreset) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const { widthMm, depthMm, heightMm } = boundsRef.current;
    const span = Math.max(widthMm, depthMm * 1.18, 95);

    if (preset === 'top') {
      cam.position.set(0, span * 1.44, 0.01);
      ctrl.target.set(0, heightMm * 0.35, span * 0.04);
    } else {
      // Sculptural 3/4 craft angle leaving clean breathing room above bottom HUD badges
      cam.position.set(span * 0.14, span * 0.94, span * 0.92);
      ctrl.target.set(0, heightMm * 0.35, span * 0.05);
    }
    ctrl.update();
  };

  // Keyboard accessible camera orbit when 3D viewport is focused
  const handleViewportKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    const offset = cam.position.clone().sub(ctrl.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    const stepAngle = 0.12;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      spherical.theta -= stepAngle;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      spherical.theta += stepAngle;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      spherical.phi = Math.max(0.12, spherical.phi - stepAngle);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      spherical.phi = Math.min(Math.PI * 0.48, spherical.phi + stepAngle);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      spherical.radius = Math.max(45, spherical.radius * 0.9);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      spherical.radius = Math.min(440, spherical.radius * 1.1);
    } else {
      return;
    }

    offset.setFromSpherical(spherical);
    cam.position.copy(ctrl.target).add(offset);
    ctrl.update();
  };

  // Initialize Three.js WebGL studio once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Warm tactile RoomEnvironment via PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.74;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 640) / (container.clientHeight || 420),
      0.5,
      2000,
    );
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 42;
    controls.maxDistance = 460;
    controlsRef.current = controls;

    // Studio 3-point raking light (low angle raking key light sculpts 0.6mm braille domes)
    const hemiLight = new THREE.HemisphereLight(0xfef9ef, 0x1e293b, 0.46);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.9);
    keyLight.position.set(112, 138, 92);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 480;
    const d = 145;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.04;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
    rimLight.position.set(-125, 62, -108);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfde68a, 0.36);
    fillLight.position.set(-42, 48, 125);
    scene.add(fillLight);

    // Architectural tactile workbench mat (replaces raw developer GridHelper)
    const matGeo = new THREE.CylinderGeometry(185, 190, 1.2, 64);
    const matMaterial = new THREE.MeshStandardMaterial({
      color: 0x1d2330,
      roughness: 0.88,
      metalness: 0.06,
    });
    const workbenchMat = new THREE.Mesh(matGeo, matMaterial);
    workbenchMat.position.y = -0.66;
    workbenchMat.receiveShadow = true;
    scene.add(workbenchMat);

    const ringBorderGeo = new THREE.RingGeometry(183.5, 185, 64);
    const ringBorderMat = new THREE.MeshBasicMaterial({
      color: 0x3b465c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const ringBorder = new THREE.Mesh(ringBorderGeo, ringBorderMat);
    ringBorder.rotation.x = -Math.PI / 2;
    ringBorder.position.y = -0.02;
    scene.add(ringBorder);

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);
    contentGroupRef.current = contentGroup;

    const span = Math.max(
      boundsRef.current.widthMm,
      boundsRef.current.depthMm * 1.18,
      110,
    );
    lastSpanRef.current = span;
    camera.position.set(span * 0.14, span * 0.94, span * 0.92);
    controls.target.set(0, boundsRef.current.heightMm * 0.35, span * 0.05);
    controls.update();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      controls.update();

      const elapsed = clock.getElapsedTime();
      const targets = pulseTargetsRef.current;
      if (targets.length > 0) {
        const pulse = prefersReducedMotion ? 1.0 : 0.88 + 0.24 * Math.sin(elapsed * 5.2);
        const opacityPulse = prefersReducedMotion
          ? 0.85
          : 0.55 + 0.42 * (0.5 + 0.5 * Math.sin(elapsed * 5.2));
        for (const item of targets) {
          item.mesh.scale.setScalar(item.baseScale * pulse);
          const m = item.mesh.material as THREE.MeshStandardMaterial;
          m.emissiveIntensity = prefersReducedMotion ? 1.2 : 0.7 + 1.1 * opacityPulse;
          const rMat = item.ring.material as THREE.MeshBasicMaterial;
          rMat.opacity = opacityPulse;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();

      if (contentGroupRef.current) {
        disposeObject3D(contentGroupRef.current);
        scene.remove(contentGroupRef.current);
        contentGroupRef.current = null;
      }

      matGeo.dispose();
      matMaterial.dispose();
      ringBorderGeo.dispose();
      ringBorderMat.dispose();

      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      pulseTargetsRef.current = [];
    };
  }, []);

  // Rebuild 3D meshes cleanly whenever compiled model or viewport inspection mode changes
  useEffect(() => {
    const contentGroup = contentGroupRef.current;
    if (!contentGroup || webglFailed) return;

    disposeObject3D(contentGroup);
    contentGroup.clear();
    pulseTargetsRef.current = [];

    const { minX, maxX, minY, maxY, widthMm, depthMm, heightMm } = model.bounds;
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const swapZ = model.config.baseThicknessMm;

    // Gently re-fit camera if plate dimensions changed significantly
    const newSpan = Math.max(widthMm, depthMm * 1.18, 95);
    if (
      cameraRef.current &&
      controlsRef.current &&
      lastSpanRef.current > 0 &&
      Math.abs(newSpan - lastSpanRef.current) > 22
    ) {
      lastSpanRef.current = newSpan;
      cameraRef.current.position.set(newSpan * 0.14, newSpan * 0.94, newSpan * 0.92);
      controlsRef.current.target.set(0, heightMm * 0.35, newSpan * 0.05);
      controlsRef.current.update();
    }

    // Plate orientation group: Plate +X -> World +X, Plate +Y -> World -Z, Plate +Z -> World +Y
    const plateOrientation = new THREE.Group();
    plateOrientation.rotation.x = -Math.PI / 2;

    const platePivot = new THREE.Group();
    platePivot.position.set(-centerX, -centerY, 0);
    plateOrientation.add(platePivot);
    contentGroup.add(plateOrientation);

    const baseMaterial =
      mode === 'mono'
        ? new THREE.MeshStandardMaterial({
            color: 0xe9e1d2,
            roughness: 0.56,
            metalness: 0.04,
          })
        : mode === 'dual-color'
          ? new THREE.MeshStandardMaterial({
              color: 0x1a1e26,
              roughness: 0.68,
              metalness: 0.09,
            })
          : new THREE.MeshPhysicalMaterial({
              color: 0x1e293b,
              roughness: 0.4,
              metalness: 0.05,
              transparent: true,
              opacity: 0.36,
              depthWrite: false,
            });

    const tactilePrimaryMaterial =
      mode === 'mono'
        ? new THREE.MeshStandardMaterial({
            color: 0xede5d7,
            roughness: 0.44,
            metalness: 0.04,
          })
        : mode === 'dual-color'
          ? new THREE.MeshStandardMaterial({
              color: 0xf8f3e8,
              roughness: 0.3,
              metalness: 0.04,
            })
          : new THREE.MeshStandardMaterial({
              color: model.audit.passed ? 0x34d399 : 0x38bdf8,
              emissive: model.audit.passed ? 0x065f46 : 0x0c4a6e,
              emissiveIntensity: 0.48,
              roughness: 0.28,
              metalness: 0.1,
            });

    const brailleDomeMaterial =
      mode === 'mono'
        ? new THREE.MeshStandardMaterial({
            color: 0xf0e9dc,
            roughness: 0.36,
            metalness: 0.05,
          })
        : mode === 'dual-color'
          ? new THREE.MeshStandardMaterial({
              color: 0xfffaf0,
              roughness: 0.24,
              metalness: 0.05,
            })
          : new THREE.MeshStandardMaterial({
              color: 0xfde047,
              emissive: 0x854d0e,
              emissiveIntensity: 0.45,
              roughness: 0.25,
              metalness: 0.08,
            });

    const axisSecondaryMaterial =
      mode === 'mono'
        ? new THREE.MeshStandardMaterial({
            color: 0xe6dece,
            roughness: 0.5,
            metalness: 0.04,
          })
        : mode === 'dual-color'
          ? new THREE.MeshStandardMaterial({
              color: 0xdfd8ca,
              roughness: 0.42,
              metalness: 0.05,
            })
          : new THREE.MeshStandardMaterial({
              color: 0x94a3b8,
              roughness: 0.38,
              metalness: 0.08,
            });

    const usedMaterials = new Set<THREE.Material>();

    for (const part of model.parts) {
      if (part.mesh.triangleCount === 0) continue;
      const geo = createBufferGeometryFromTriangleMesh(part.mesh);
      let mat: THREE.Material;
      if (part.colorSlot === 'base' || part.layer === 'baseplate') {
        mat = baseMaterial;
      } else if (part.layer === 'braille_dot') {
        mat = brailleDomeMaterial;
      } else if (part.layer === 'axis' || part.layer === 'grid_tick') {
        mat = axisSecondaryMaterial;
      } else {
        mat = tactilePrimaryMaterial;
      }
      usedMaterials.add(mat);
      const meshObj = new THREE.Mesh(geo, mat);
      meshObj.castShadow = mode !== 'xray-audit' || part.colorSlot === 'tactile';
      meshObj.receiveShadow = true;
      platePivot.add(meshObj);
    }

    // Dispose any unused material instances cleanly so nothing leaks
    [baseMaterial, tactilePrimaryMaterial, brailleDomeMaterial, axisSecondaryMaterial].forEach(
      (mat) => {
        if (!usedMaterials.has(mat)) {
          mat.dispose();
        }
      },
    );

    // Dual-color mode: Filament Swap Pause Plane halo at Z = baseThicknessMm (2.0mm)
    if (mode === 'dual-color') {
      const haloW = widthMm + 4.5;
      const haloD = depthMm + 4.5;
      const framePts = [
        new THREE.Vector3(minX - 2.25, minY - 2.25, swapZ),
        new THREE.Vector3(maxX + 2.25, minY - 2.25, swapZ),
        new THREE.Vector3(maxX + 2.25, maxY + 2.25, swapZ),
        new THREE.Vector3(minX - 2.25, maxY + 2.25, swapZ),
      ];
      const frameGeo = new THREE.BufferGeometry().setFromPoints(framePts);
      const frameMat = new THREE.LineBasicMaterial({
        color: highContrast ? 0xffe600 : 0xf59e0b,
        transparent: true,
        opacity: 0.94,
      });
      const swapLoop = new THREE.LineLoop(frameGeo, frameMat);
      platePivot.add(swapLoop);

      const planeGeo = new THREE.PlaneGeometry(haloW, haloD);
      const planeMat = new THREE.MeshBasicMaterial({
        color: highContrast ? 0xffe600 : 0xf59e0b,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const swapPlane = new THREE.Mesh(planeGeo, planeMat);
      swapPlane.position.set(centerX, centerY, swapZ + 0.02);
      platePivot.add(swapPlane);
    }

    // X-ray ergonomics audit mode: pulsing red collision markers + Ø8mm fingertip rings
    if (mode === 'xray-audit') {
      const fingertipRadius = MARBURG_MEDIUM.fingertipPadMm / 2; // 4.0 mm -> Ø 8.0 mm

      if (model.audit.issues.length > 0) {
        const targets: Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; baseScale: number }> = [];
        for (const issue of model.audit.issues) {
          const markerRadius = Math.max(1.3, Math.min(issue.radiusMm || 2.1, 4.5));
          const sphereGeo = new THREE.SphereGeometry(markerRadius, 20, 14);
          const sphereMat = new THREE.MeshStandardMaterial({
            color: 0xff2a2a,
            emissive: 0xdc2626,
            emissiveIntensity: 1.4,
            roughness: 0.2,
            transparent: true,
            opacity: 0.88,
          });
          const sphere = new THREE.Mesh(sphereGeo, sphereMat);
          sphere.position.set(
            issue.position.x,
            issue.position.y,
            Math.max(issue.position.z, swapZ + 1.2),
          );
          platePivot.add(sphere);

          const ringGeo = new THREE.RingGeometry(fingertipRadius - 0.45, fingertipRadius, 36);
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xff4d4d,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.88,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.position.set(issue.position.x, issue.position.y, swapZ + 2.7);
          platePivot.add(ring);

          targets.push({ mesh: sphere, ring, baseScale: 1.0 });
        }
        pulseTargetsRef.current = targets;
      } else {
        const ringGeo = new THREE.RingGeometry(fingertipRadius - 0.4, fingertipRadius, 40);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x34d399,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        });
        const passRing = new THREE.Mesh(ringGeo, ringMat);
        passRing.position.set(centerX, centerY, swapZ + 2.6);
        platePivot.add(passRing);

        const dotGeo = new THREE.CircleGeometry(1.25, 24);
        const dotMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        });
        const caliperDot = new THREE.Mesh(dotGeo, dotMat);
        caliperDot.position.set(centerX, centerY, swapZ + 2.58);
        platePivot.add(caliperDot);
      }
    }

    const rulerGroup = buildRulerGroup(widthMm, depthMm, highContrast);
    contentGroup.add(rulerGroup);
  }, [model, mode, highContrast, webglFailed]);

  const { bounds, printEstimate, audit } = model;

  const modes: Array<{ id: ViewportMode; label: string; desc: string; icon: typeof Layers }> = [
    { id: 'mono', label: t.modeMono, desc: t.modeMonoDesc, icon: Eye },
    { id: 'dual-color', label: t.modeDual, desc: t.modeDualDesc, icon: Layers },
    { id: 'xray-audit', label: t.modeXray, desc: t.modeXrayDesc, icon: ScanSearch },
  ];

  return (
    <section
      aria-label={t.viewportHeading}
      className="surface-card rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Top Viewport Mode Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-elevated)',
        }}
      >
        <div
          role="radiogroup"
          aria-label={t.viewportModesLabel}
          className="flex flex-wrap items-center gap-1.5"
        >
          {modes.map((m, idx) => {
            const Icon = m.icon;
            const active = mode === m.id;
            const isAlertMode = m.id === 'xray-audit' && !audit.passed;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`${m.label} (${idx + 1}): ${m.desc}`}
                title={m.desc}
                onClick={() => onModeChange(m.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active
                    ? isAlertMode
                      ? 'var(--accent-danger)'
                      : 'var(--accent-primary)'
                    : 'var(--bg-surface)',
                  color: active
                    ? isAlertMode
                      ? '#ffffff'
                      : 'var(--accent-primary-text)'
                    : 'var(--text-primary)',
                  border: `1.5px solid ${
                    active
                      ? isAlertMode
                        ? 'var(--accent-danger)'
                        : 'var(--accent-primary)'
                      : 'var(--border-subtle)'
                  }`,
                }}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{m.label}</span>
                {m.id === 'xray-audit' && !audit.passed && (
                  <span
                    className="ml-1 px-1.5 py-0.5 text-xs rounded-full font-bold"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--accent-danger-bg)',
                      color: active ? '#ffffff' : 'var(--accent-danger)',
                    }}
                  >
                    {audit.issueCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Camera angle shortcuts */}
        <div
          className="flex items-center gap-1.5"
          role="group"
          aria-label={locale === 'zh' ? '3D 机位快捷切换' : '3D camera view presets'}
        >
          <button
            type="button"
            onClick={() => setCameraPreset('iso')}
            aria-label={t.isoView}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1.5px solid var(--border-subtle)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.isoView}</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('top')}
            aria-label={t.topView}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1.5px solid var(--border-subtle)',
            }}
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.topView}</span>
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('reset')}
            aria-label={t.resetCamera}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1.5px solid var(--border-subtle)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.resetCamera}</span>
          </button>
        </div>
      </div>

      {/* Main 3D Stage (Keyboard focusable for arrow-key rotation) */}
      <div
        tabIndex={0}
        onKeyDown={handleViewportKeyDown}
        role="region"
        aria-label={
          locale === 'zh'
            ? `3D 触觉教具预览舞台：${model.config.titleZh}，尺寸 ${bounds.widthMm.toFixed(1)} 乘 ${bounds.depthMm.toFixed(1)} 乘 ${bounds.heightMm.toFixed(1)} 毫米。可用方向键旋转，加减键缩放。`
            : `3D tactile plate preview stage for ${model.config.titleEn}, ${bounds.widthMm.toFixed(1)} by ${bounds.depthMm.toFixed(1)} by ${bounds.heightMm.toFixed(1)} millimeters. Use arrow keys to orbit and plus/minus to zoom.`
        }
        className="relative studio-viewport w-full h-[380px] sm:h-[440px] lg:h-[470px]"
      >
        {!webglFailed ? (
          <div ref={containerRef} className="w-full h-full" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="max-w-md rounded-xl p-5 bg-slate-900/90 border border-slate-600">
              <p className="text-base font-bold mb-2">{t.webglFallbackTitle}</p>
              <p className="text-sm text-slate-200 mb-4">{t.webglFallbackBody}</p>
              <svg
                viewBox={`0 0 ${bounds.widthMm} ${bounds.depthMm}`}
                className="w-full max-h-44 rounded-lg border border-slate-500 bg-slate-950 p-2"
                role="img"
                aria-label={model.config.titleZh}
              >
                <rect
                  x={1}
                  y={1}
                  width={Math.max(1, bounds.widthMm - 2)}
                  height={Math.max(1, bounds.depthMm - 2)}
                  rx={4}
                  fill="#181c24"
                  stroke="#f59e0b"
                  strokeWidth={0.8}
                />
                {model.brailleTitle.dots.map((dot, i) => (
                  <circle
                    key={i}
                    cx={10 + dot.xMm}
                    cy={10 + dot.yMm}
                    r={0.85}
                    fill="#f8f3e8"
                  />
                ))}
              </svg>
            </div>
          </div>
        )}

        {/* Top-left floating studio badge: Mode + Swap Layer indicator */}
        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5 max-w-[82%]">
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold shadow-md backdrop-blur-md"
            style={{
              backgroundColor: highContrast ? '#000000' : 'rgba(15, 20, 29, 0.86)',
              color: highContrast ? '#ffe600' : '#f8fafc',
              border: `1.5px solid ${highContrast ? '#ffe600' : 'rgba(248, 250, 252, 0.22)'}`,
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  mode === 'xray-audit'
                    ? audit.passed
                      ? '#34d399'
                      : '#ff4d4d'
                    : mode === 'dual-color'
                      ? '#f59e0b'
                      : '#e7dfd0',
              }}
              aria-hidden="true"
            />
            <span>
              {mode === 'dual-color'
                ? t.pauseLayerBadge(printEstimate.colorSwapHeightMm)
                : mode === 'xray-audit'
                  ? audit.passed
                    ? t.auditPassTitle
                    : t.auditWarnTitle(audit.issueCount)
                  : t.modeMonoDesc}
            </span>
          </div>
        </div>

        {/* Bottom physical ruler & PLA cost badges */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-end justify-between gap-2">
          <div
            className="px-3 py-2 rounded-xl text-xs font-semibold backdrop-blur-md shadow-md"
            style={{
              backgroundColor: highContrast ? '#000000' : 'rgba(15, 20, 29, 0.88)',
              color: '#ffffff',
              border: `1.5px solid ${highContrast ? '#ffffff' : 'rgba(255,255,255,0.2)'}`,
            }}
          >
            <div className="text-[11px] uppercase tracking-wider opacity-80">
              {t.dimensionsLabel}
            </div>
            <div className="text-sm font-bold font-mono tracking-tight">
              {bounds.widthMm.toFixed(1)} × {bounds.depthMm.toFixed(1)} × {bounds.heightMm.toFixed(1)} mm
            </div>
          </div>

          <div
            className="px-3 py-2 rounded-xl text-xs font-semibold backdrop-blur-md shadow-md"
            style={{
              backgroundColor: highContrast ? '#000000' : 'rgba(15, 20, 29, 0.88)',
              color: highContrast ? '#ffe600' : '#fef3c7',
              border: `1.5px solid ${highContrast ? '#ffe600' : 'rgba(245, 158, 11, 0.45)'}`,
            }}
          >
            <div className="text-[11px] opacity-85" style={{ color: '#e2e8f0' }}>
              {t.materialEstimateLabel}
            </div>
            <div className="text-sm font-bold">
              {t.materialEstimateValue(
                printEstimate.filamentGrams,
                printEstimate.estimatedCostRmb,
                printEstimate.estimatedCostUsd,
                printEstimate.estimatedPrintMinutes,
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Marburg Medium Specification Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs border-t"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-elevated)',
          color: 'var(--text-secondary)',
        }}
      >
        <div
          className="flex items-center gap-2 font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{
              backgroundColor: audit.marburgCompliant
                ? 'var(--accent-safe)'
                : 'var(--accent-danger)',
            }}
            aria-hidden="true"
          />
          <span>{t.marburgBadge}</span>
        </div>
        <span>{t.marburgDetail}</span>
      </div>
    </section>
  );
}
