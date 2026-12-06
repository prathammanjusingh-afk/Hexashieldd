"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

interface HexaShieldHeroCanvasProps {
  reducedMotionOverride?: boolean;
  onReady?: () => void;
  /** Center the shield core instead of the right-weighted editorial pose. */
  centered?: boolean;
}

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

export function HexaShieldHeroCanvas({
  reducedMotionOverride = false,
  onReady,
  centered = false,
}: HexaShieldHeroCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      reducedMotionOverride ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || !isWebGLAvailable()) {
      setFallbackMode(true);
      onReady?.();
      return;
    }

    const isLowPerf =
      (typeof navigator !== "undefined" &&
        navigator.hardwareConcurrency !== undefined &&
        navigator.hardwareConcurrency <= 4) ||
      window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isLowPerf,
        alpha: true,
        powerPreference: isLowPerf ? "low-power" : "high-performance",
      });
    } catch {
      setFallbackMode(true);
      onReady?.();
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPerf ? 1.25 : 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x050505, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050505, 0.035);

    // Image-based lighting for realistic chrome reflections (no external assets)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 0.8, 13);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Restrained studio lighting — environment does most of the work
    scene.add(new THREE.AmbientLight(0xffffff, 0.12));
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(5, 8, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xd0d0d0, 0.55);
    rimLight.position.set(-6, 3, -8);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0x8a8a8a, 0.25);
    fillLight.position.set(0, -5, 5);
    scene.add(fillLight);
    // Restrained cyan technology accent — picks up on the chrome edges
    const cyanLight = new THREE.DirectionalLight(0x36ddf5, 0.4);
    cyanLight.position.set(-7, 2, 7);
    scene.add(cyanLight);
    // Violet rim — aurora edge light on the shield silhouette
    const violetLight = new THREE.DirectionalLight(0x8b7cff, 0.38);
    violetLight.position.set(6, -3, -9);
    scene.add(violetLight);
    // Deep blue fill — keeps shadows navy rather than neutral gray
    const blueFill = new THREE.DirectionalLight(0x244d91, 0.3);
    blueFill.position.set(4, 6, -6);
    scene.add(blueFill);
    // Emerald glint — rare cool accent on the lower chrome
    const emeraldLight = new THREE.DirectionalLight(0x38d9a9, 0.22);
    emeraldLight.position.set(-4, -6, 8);
    scene.add(emeraldLight);
    // Occasional warm amber kiss from below-front
    const amberLight = new THREE.PointLight(0xf2b66d, 6, 22);
    amberLight.position.set(5, -3, 6);
    scene.add(amberLight);

    // Subtle technical floor grid
    const gridHelper = new THREE.GridHelper(44, 36, 0x2e2e2e, 0x141414);
    gridHelper.position.y = -4.8;
    const gridMaterials = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMaterials.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.14;
    });
    scene.add(gridHelper);

    // ---- Shield-core assembly ----
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(centered ? 0 : 3.1, 0.35, centered ? 0.5 : 0);
    if (!centered && window.innerWidth < 1024) {
      shieldGroup.position.set(0, 1.4, -1.5);
    }
    if (centered) shieldGroup.scale.setScalar(1.18);
    rootGroup.add(shieldGroup);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];
    const track = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
      disposableGeos.push(g);
      (Array.isArray(m) ? m : [m]).forEach((mm) => disposableMats.push(mm));
    };

    // 1. Faceted chrome shell — icosahedron with flat shading reads as cut metal
    const shellGeo = new THREE.IcosahedronGeometry(2.05, isLowPerf ? 1 : 2);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xb8bcc2,
      metalness: 1.0,
      roughness: 0.22,
      flatShading: true,
      envMapIntensity: 1.15,
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    track(shellGeo, shellMat);
    shieldGroup.add(shell);

    // 2. Dark inner core visible through facet gaps
    const coreGeo = new THREE.IcosahedronGeometry(1.55, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d10,
      metalness: 0.9,
      roughness: 0.35,
      flatShading: true,
      envMapIntensity: 0.7,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    track(coreGeo, coreMat);
    shieldGroup.add(core);

    // 3. Hexagonal cage — three tilted chrome rings
    const ringConfigs = [
      { radius: 2.75, tube: 0.012, tiltX: 0.32, tiltY: 0.12, opacity: 0.5 },
      { radius: 3.35, tube: 0.009, tiltX: -0.42, tiltY: 0.38, opacity: 0.32 },
      { radius: 4.0, tube: 0.007, tiltX: 0.62, tiltY: -0.28, opacity: 0.2 },
    ];
    const rings: THREE.Mesh[] = [];
    ringConfigs.forEach((cfg) => {
      const rGeo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 10, isLowPerf ? 56 : 80);
      const rMat = new THREE.MeshStandardMaterial({
        color: 0x9a9ea6,
        metalness: 1.0,
        roughness: 0.3,
        transparent: true,
        opacity: cfg.opacity,
        envMapIntensity: 1.0,
      });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.set(cfg.tiltX, cfg.tiltY, 0);
      shieldGroup.add(ring);
      rings.push(ring);
      track(rGeo, rMat);
    });

    // 4. Equatorial scan arc — traveling electric-blue highlight ring
    const scanGeo = new THREE.TorusGeometry(2.42, 0.014, 8, 90, Math.PI * 0.85);
    const scanMat = new THREE.MeshBasicMaterial({
      color: 0xd0d0d0,
      transparent: true,
      opacity: 0.85,
    });
    const scanArc = new THREE.Mesh(scanGeo, scanMat);
    scanArc.rotation.x = Math.PI / 2.15;
    shieldGroup.add(scanArc);
    track(scanGeo, scanMat);

    // Faint full guide ring beneath the scan arc
    const guideGeo = new THREE.TorusGeometry(2.42, 0.004, 6, 90);
    const guideMat = new THREE.MeshBasicMaterial({
      color: 0x9a9a9a,
      transparent: true,
      opacity: 0.14,
    });
    const guideRing = new THREE.Mesh(guideGeo, guideMat);
    guideRing.rotation.x = Math.PI / 2.15;
    shieldGroup.add(guideRing);
    track(guideGeo, guideMat);

    // 5. Inner wireframe lattice for technical depth
    const latticeGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.05, 1));
    const latticeMat = new THREE.LineBasicMaterial({
      color: 0x555b63,
      transparent: true,
      opacity: 0.16,
    });
    const lattice = new THREE.LineSegments(latticeGeo, latticeMat);
    shieldGroup.add(lattice);
    track(latticeGeo, latticeMat);

    // 6. Orbiting data satellites on the outer ring
    const satCount = isLowPerf ? 3 : 5;
    const satGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const satMat = new THREE.MeshBasicMaterial({ color: 0xcfcfcf });
    const sats: THREE.Mesh[] = [];
    for (let i = 0; i < satCount; i++) {
      const sat = new THREE.Mesh(satGeo, satMat);
      const angle = (i / satCount) * Math.PI * 2;
      sat.userData.angle = angle;
      sat.userData.radius = 3.35;
      sats.push(sat);
      shieldGroup.add(sat);
    }
    track(satGeo, satMat);

    // 7. Minimal ambient particles
    const particleCount = isLowPerf ? 60 : 130;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 22;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 13;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(particlePositions, 3)
    );
    const particleMat = new THREE.PointsMaterial({
      color: 0x6a6a6a,
      size: 0.028,
      transparent: true,
      opacity: 0.5,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);
    track(particleGeo, particleMat);

    // Interaction state (pointer parallax & scroll-reactive)
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let scrollProgress = 0;
    let isVisible = true;

    const handlePointerMove = (e: PointerEvent) => {
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    const handleScroll = () => {
      const maxHero = Math.max(window.innerHeight, 600);
      scrollProgress = Math.min(1.5, window.scrollY / maxHero);
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (centered) {
        shieldGroup.position.set(0, 0.35, 0.5);
        shieldGroup.scale.setScalar(1.18);
      } else if (w < 1024) {
        shieldGroup.position.set(0, 1.4, -1.5);
      } else {
        shieldGroup.position.set(3.1, 0.35, 0);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const t = clock.getElapsedTime();

      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      camera.position.x = pointer.x * 0.7;
      camera.position.y = 0.8 + pointer.y * 0.4 - scrollProgress * 1.4;
      camera.position.z = 13 - scrollProgress * 2.4;
      camera.lookAt(0, -scrollProgress * 0.6, 0);

      // Core motion — slow counter-rotation for mechanical depth
      shell.rotation.y = t * 0.1;
      shell.rotation.x = Math.sin(t * 0.18) * 0.06;
      core.rotation.y = -t * 0.16;
      core.rotation.z = t * 0.07;
      lattice.rotation.y = t * 0.06;

      // Cage rings drift at different rates
      rings[0].rotation.z = t * 0.1;
      rings[1].rotation.z = -t * 0.07;
      rings[1].rotation.x = -0.42 + scrollProgress * 0.25;
      rings[2].rotation.y = t * 0.05;

      // Scan arc sweeps the equator
      scanArc.rotation.z = -t * 0.55;
      guideRing.rotation.z = t * 0.12;

      // Satellites ride the outer cage ring
      for (const sat of sats) {
        const a = sat.userData.angle + t * 0.28;
        sat.position.set(
          Math.cos(a) * sat.userData.radius,
          0,
          Math.sin(a) * sat.userData.radius
        );
      }

      particles.rotation.y = t * 0.02;
      particles.position.y = -scrollProgress * 1.1;

      renderer.render(scene, camera);
    };

    animate();
    onReady?.();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);

      scene.environment = null;
      envTex.dispose();
      pmrem.dispose();
      gridMaterials.forEach((m) => m.dispose());
      gridHelper.geometry.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [reducedMotionOverride, onReady]);

  if (fallbackMode) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#080A0C] overflow-hidden"
      >
        <div className="hex-grid-bg absolute inset-0 opacity-60" />
        <div
          className="absolute right-[-8%] top-[12%] w-[560px] h-[560px] rounded-full border border-[#333A44]/40 flex items-center justify-center opacity-60"
        >
          <div className="w-[410px] h-[410px] rounded-full border border-[#3E4650]/30 flex items-center justify-center">
            <div className="w-[240px] h-[240px] rounded-full border border-[#4A5260]/25 bg-[#0D1115]/70" />
          </div>
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#080A0C]/30 to-[#080A0C]" />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}
