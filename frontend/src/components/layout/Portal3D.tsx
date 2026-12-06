"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Real 3D metallic portal for the cinematic route transition.
 * Raw three.js (no R3F) — same pattern as HexaShieldHeroCanvas.
 * Mounted only on "high" tier devices; the SVG portal remains the
 * guaranteed fallback if WebGL is unavailable or the chunk fails.
 *
 * The canvas lives inside `.hc-portal`, so it inherits the exact same
 * 3.6s scale/opacity/rotate timeline as the SVG version.
 */
export function Portal3D({
  onReady,
  onFail,
}: {
  onReady?: () => void;
  onFail?: () => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({ onReady, onFail });
  callbacksRef.current = { onReady, onFail };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      callbacksRef.current.onFail?.();
      return;
    }

    const size = Math.max(
      220,
      Math.min(container.clientWidth || 420, container.clientHeight || 420, 560)
    );
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(size, size, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
    camera.position.set(0, 0, 4.4);

    // Restrained studio lighting — environment map does most of the work
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(-2.5, 3.5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xc0c0c0, 0.6);
    rim.position.set(3.2, -2.2, 2.6);
    scene.add(rim);

    const chrome = new THREE.MeshStandardMaterial({
      color: 0xd8d8d8,
      metalness: 1,
      roughness: 0.22,
    });
    const titanium = new THREE.MeshStandardMaterial({
      color: 0x9a9a9a,
      metalness: 1,
      roughness: 0.45,
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: 0x4f4f4f,
      metalness: 1,
      roughness: 0.32,
    });

    interface Ring {
      mesh: THREE.Mesh;
      axis: THREE.Vector3;
      speed: number;
    }
    const rings: Ring[] = [];
    const ringDefs = [
      // radius, tube, material, tiltX, tiltY, world-axis tilt, speed
      { r: 1.58, t: 0.016, mat: chrome, rx: Math.PI / 2, ry: 0.12, ax: 0.15, ay: 1, az: 0.1, sp: 0.3 },
      { r: 1.3, t: 0.05, mat: titanium, rx: Math.PI / 2.4, ry: -0.5, ax: -0.4, ay: 0.8, az: 0.6, sp: -0.2 },
      { r: 1.04, t: 0.012, mat: darkSteel, rx: Math.PI / 2, ry: 0.9, ax: 0.5, ay: 0.7, az: -0.5, sp: 0.48 },
      { r: 0.8, t: 0.022, mat: chrome, rx: Math.PI / 1.8, ry: -0.9, ax: -0.6, ay: 0.5, az: 0.8, sp: -0.36 },
      { r: 0.56, t: 0.032, mat: titanium, rx: Math.PI / 2.6, ry: 0.4, ax: 0.9, ay: -0.4, az: 0.3, sp: 0.6 },
    ];

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [chrome, titanium, darkSteel];

    ringDefs.forEach((d) => {
      const geo = new THREE.TorusGeometry(d.r, d.t, 24, 128);
      geometries.push(geo);
      const mesh = new THREE.Mesh(geo, d.mat);
      mesh.rotation.set(d.rx, d.ry, 0);
      scene.add(mesh);
      rings.push({
        mesh,
        axis: new THREE.Vector3(d.ax, d.ay, d.az).normalize(),
        speed: d.sp,
      });
    });

    // Polished core orb
    const coreGeo = new THREE.SphereGeometry(0.3, 48, 48);
    geometries.push(coreGeo);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf2f2f2,
      metalness: 1,
      roughness: 0.14,
    });
    materials.push(coreMat);
    const core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    // Faint precision cage — barely-there wireframe icosahedron
    const wireGeo = new THREE.IcosahedronGeometry(1.92, 1);
    geometries.push(wireGeo);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.045,
    });
    materials.push(wireMat);
    const wire = new THREE.Mesh(wireGeo, wireMat);
    scene.add(wire);

    let raf = 0;
    let last = performance.now();
    let notified = false;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;

      for (const rg of rings) {
        rg.mesh.rotateOnWorldAxis(rg.axis, rg.speed * dt);
      }
      core.rotation.y = t * 0.35;
      core.position.y = Math.sin(t * 0.9) * 0.06;
      wire.rotation.y = t * 0.06;
      wire.rotation.x = Math.sin(t * 0.12) * 0.08;

      renderer.render(scene, camera);
      if (!notified) {
        notified = true;
        callbacksRef.current.onReady?.();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0" aria-hidden="true" />;
}
