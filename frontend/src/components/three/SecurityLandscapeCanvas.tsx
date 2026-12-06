"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * THE SECURITY INTELLIGENCE LANDSCAPE — original 3D hero environment.
 * Layered hex platforms, networked nodes, travelling scan waves,
 * threat pips and data particles. Raw three.js (no R3F) to match
 * the existing hero-canvas pattern; static fallback for reduced
 * motion / no WebGL / low-power devices.
 */

const COL = {
  cyan: 0x38d9f5,
  emerald: 0x38d9a9,
  amber: 0xf2b66d,
  violet: 0xa78bfa,
  rose: 0xf47c91,
  silver: 0xd8dee8,
};

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function SecurityLandscapeCanvas({ scanActive = false }: { scanActive?: boolean }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const scanRef = useRef(scanActive);
  scanRef.current = scanActive;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowPower =
      (navigator.hardwareConcurrency ?? 8) <= 4 ||
      window.innerWidth < 768 ||
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory !== undefined &&
        ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = document.createElement("canvas").getContext("webgl");
    } catch { /* noop */ }
    if (reduced || !gl) {
      setFallback(true);
      return;
    }

    const W = container.clientWidth || window.innerWidth;
    const H = container.clientHeight || window.innerHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, alpha: true, powerPreference: lowPower ? "low-power" : "high-performance" });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
    renderer.setSize(W, H);
    renderer.setClearColor(0x050505, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050505, 0.045);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
    camera.position.set(0, 4.2, 15);

    scene.add(new THREE.AmbientLight(0xffffff, 0.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.0); key.position.set(6, 10, 8); scene.add(key);
    const rim = new THREE.DirectionalLight(0xd8dee8, 0.5); rim.position.set(-8, 4, -6); scene.add(rim);
    const cyan = new THREE.DirectionalLight(COL.cyan, 0.5); cyan.position.set(-6, 2, 6); scene.add(cyan);
    const violet = new THREE.DirectionalLight(COL.violet, 0.35); violet.position.set(7, -2, -8); scene.add(violet);
    const amber = new THREE.PointLight(COL.amber, 5, 20); amber.position.set(4, -3, 5); scene.add(amber);

    const world = new THREE.Group();
    scene.add(world);
    const rand = rng(1337);
    const nodeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.85, roughness: 0.3 });
    const edgeMat = new THREE.LineBasicMaterial({ color: COL.cyan, transparent: true, opacity: 0.28 });

    // --- layered hex platforms ---
    const platforms: { mesh: THREE.Mesh; nodes: THREE.Vector3[] }[] = [];
    const platformDefs = [
      { y: -2.4, r: 6.2, count: 7 },
      { y: -0.6, r: 4.4, count: 6 },
      { y: 1.4, r: 2.6, count: 5 },
    ];
    for (const p of platformDefs) {
      const plat = new THREE.Mesh(
        new THREE.CylinderGeometry(p.r, p.r * 1.06, 0.18, 6),
        new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.9, roughness: 0.35 })
      );
      plat.position.y = p.y;
      plat.rotation.y = Math.PI / 6;
      world.add(plat);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.r * 1.02, 0.015, 8, 72),
        new THREE.MeshBasicMaterial({ color: COL.cyan, transparent: true, opacity: 0.35 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = p.y + 0.1;
      world.add(ring);
      platforms.push({ mesh: plat, nodes: [] });
    }

    // --- networked hex nodes on platforms ---
    const nodePositions: THREE.Vector3[] = [];
    platformDefs.forEach((p, pi) => {
      for (let i = 0; i < p.count; i++) {
        const a = (i / p.count) * Math.PI * 2 + pi * 0.7;
        const rr = p.r * (0.35 + rand() * 0.55);
        const pos = new THREE.Vector3(Math.cos(a) * rr, p.y + 0.35 + rand() * 0.5, Math.sin(a) * rr);
        const node = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 6), nodeMat);
        node.position.copy(pos);
        node.rotation.y = rand() * Math.PI;
        world.add(node);
        nodePositions.push(pos);
        platforms[pi].nodes.push(pos);
      }
    });

    // --- connection lines between nearby nodes ---
    const linePts: number[] = [];
    for (let i = 0; i < nodePositions.length; i++) {
      for (let j = i + 1; j < nodePositions.length; j++) {
        const d = nodePositions[i].distanceTo(nodePositions[j]);
        if (d < 4.5 && rand() > 0.35) {
          linePts.push(nodePositions[i].x, nodePositions[i].y, nodePositions[i].z, nodePositions[j].x, nodePositions[j].y, nodePositions[j].z);
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(linePts, 3));
    world.add(new THREE.LineSegments(lineGeo, edgeMat));

    // --- data pulses travelling along a few connections ---
    const pulses: { mesh: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; t: number; speed: number }[] = [];
    const pulseGeo = new THREE.SphereGeometry(0.05, 8, 8);
    const pulseMat = new THREE.MeshBasicMaterial({ color: COL.cyan });
    const pulseCount = lowPower ? 6 : 12;
    for (let i = 0; i < pulseCount; i++) {
      const a = nodePositions[Math.floor(rand() * nodePositions.length)];
      let best = nodePositions[0]; let bd = 1e9;
      for (const n of nodePositions) { const d = a.distanceTo(n); if (d > 0.5 && d < bd) { bd = d; best = n; } }
      const mesh = new THREE.Mesh(pulseGeo, pulseMat);
      mesh.position.copy(a);
      world.add(mesh);
      pulses.push({ mesh, a, b: best, t: rand(), speed: 0.12 + rand() * 0.15 });
    }

    // --- central scanning lens ---
    const lens = new THREE.Group();
    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.05, 12, 96),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.95, roughness: 0.2, emissive: COL.cyan, emissiveIntensity: 0.25 })
    );
    const lensInner = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.85, 1),
      new THREE.MeshStandardMaterial({ color: 0x0d0d0d, metalness: 0.9, roughness: 0.25, wireframe: true, emissive: COL.cyan, emissiveIntensity: 0.4 })
    );
    lens.add(lensRing, lensInner);
    lens.position.y = 3.1;
    world.add(lens);

    // --- travelling scan waves (expanding rings) ---
    const waves: { mesh: THREE.Mesh; t: number }[] = [];
    const waveMat = new THREE.MeshBasicMaterial({ color: COL.cyan, transparent: true, opacity: 0, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), waveMat.clone());
      w.rotation.x = -Math.PI / 2;
      w.position.y = -2.4;
      world.add(w);
      waves.push({ mesh: w, t: i / 4 });
    }

    // --- threat indicator pips ---
    const threats: { mesh: THREE.Mesh; base: THREE.Vector3; phase: number; color: number }[] = [];
    const threatSpots = [nodePositions[2], nodePositions[9], nodePositions[15]].filter(Boolean);
    threatSpots.forEach((pos, i) => {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16),
        new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: i === 1 ? COL.amber : COL.rose, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 })
      );
      m.position.copy(pos).add(new THREE.Vector3(0, 0.55, 0));
      world.add(m);
      threats.push({ mesh: m, base: m.position.clone(), phase: i * 2.1, color: i === 1 ? COL.amber : COL.rose });
    });

    // --- ambient data particles ---
    const pCount = lowPower ? 250 : 600;
    const pGeo = new THREE.BufferGeometry();
    const pArr = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pArr[i * 3] = (rand() - 0.5) * 22;
      pArr[i * 3 + 1] = rand() * 9 - 2.5;
      pArr[i * 3 + 2] = (rand() - 0.5) * 22;
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
    const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: COL.silver, size: 0.035, transparent: true, opacity: 0.5 }));
    world.add(points);

    // --- pointer parallax + slow drift ---
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const clock = new THREE.Clock();
    let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      camera.position.x = pointer.x * 1.1;
      camera.position.y = 4.2 - pointer.y * 0.7 + Math.sin(t * 0.12) * 0.3;
      camera.lookAt(0, 0.6, 0);

      const boost = scanRef.current ? 3.2 : 1;
      world.rotation.y = t * 0.045 * (scanRef.current ? 1.6 : 1);
      platforms.forEach((p, i) => { p.mesh.rotation.y = t * 0.02 * (i % 2 ? -1 : 1) * boost; });
      lens.rotation.y = t * (scanRef.current ? 1.4 : 0.3);
      lensInner.rotation.y = -t * (scanRef.current ? 1.8 : 0.4);
      lensInner.rotation.x = t * 0.15;
      const lensMat = lensRing.material as THREE.MeshStandardMaterial;
      lensMat.emissiveIntensity = scanRef.current ? 1.4 : 0.25;

      pulses.forEach((p) => {
        p.t = (p.t + p.speed * 0.016 * boost) % 1;
        p.mesh.position.lerpVectors(p.a, p.b, p.t);
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(scanRef.current ? COL.emerald : COL.cyan);
      });

      waves.forEach((wv) => {
        wv.t = (wv.t + 0.004 * boost) % 1;
        const s = 0.3 + wv.t * 7;
        wv.mesh.scale.set(s, s, s);
        (wv.mesh.material as THREE.MeshBasicMaterial).opacity = (scanRef.current ? 0.65 : 0.4) * (1 - wv.t);
      });

      threats.forEach((th) => {
        const pulse = 0.5 + Math.sin(t * (scanRef.current ? 6 : 2.4) + th.phase) * 0.5;
        th.mesh.position.y = th.base.y + Math.sin(t * 1.4 + th.phase) * 0.12;
        th.mesh.rotation.y = t * 0.8 + th.phase;
        (th.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = scanRef.current ? 1.4 + pulse : 0.5 + pulse * 0.8;
      });

      points.rotation.y = t * 0.015;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  if (fallback) {
    return (
      <div className="absolute inset-0 bg-[#080A0C] overflow-hidden">
        <div className="absolute inset-0 opacity-40" style={{ background: "radial-gradient(50% 45% at 50% 55%, rgba(56,221,245,0.10), transparent 65%), radial-gradient(35% 35% at 50% 55%, rgba(167,139,250,0.06), transparent 70%)" }} />
        <div className="absolute inset-0 hex-grid-bg opacity-50" />
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0" aria-hidden="true" />;
}
