import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { mountThreeStage } from './threeStage';

function createRoundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export default function VaultLock3D({ className = '' }: { className?: string }) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    return mountThreeStage(el, {
      fov: 32,
      cameraZ: 6.4,
      cameraY: 0.1,
      exposure: 1.15,
      build: ({ scene, trackGeo, trackMat }) => {
        scene.add(new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 1.25));
        const key = new THREE.DirectionalLight(0xffffff, 2.3);
        key.position.set(4, 6, 5);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0x93c5fd, 1.8);
        rim.position.set(-4, 1, -4);
        scene.add(rim);

        const root = new THREE.Group();
        scene.add(root);

        // Minimal frosted royal-blue padlock body
        const bodyGeo = trackGeo(
          new THREE.ExtrudeGeometry(createRoundedRect(1.9, 1.55, 0.34), {
            depth: 0.44,
            bevelEnabled: true,
            bevelThickness: 0.12,
            bevelSize: 0.1,
            bevelSegments: 5,
          })
        );
        bodyGeo.center();
        const bodyMat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x2563eb,
            roughness: 0.24,
            metalness: 0.14,
            clearcoat: 0.85,
          })
        );
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = -0.38;
        root.add(body);

        // Brushed silver U-shackle arch
        const shackle = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.62, 0.14, 16, 48, Math.PI)),
          trackMat(
            new THREE.MeshStandardMaterial({
              color: 0xe2e8f0,
              metalness: 0.9,
              roughness: 0.18,
            })
          )
        );
        shackle.position.y = 0.48;
        root.add(shackle);

        // Subtle recessed matte-white keyhole
        const whiteMat = trackMat(
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 })
        );
        const dot = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.16, 24)), whiteMat);
        dot.position.set(0, -0.26, 0.35);
        const slot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.32, 0.04)), whiteMat);
        slot.position.set(0, -0.48, 0.34);
        root.add(dot, slot);

        return ({ elapsed, delta, pointerX, pointerY, hover }) => {
          root.rotation.y = THREE.MathUtils.damp(
            root.rotation.y,
            Math.sin(elapsed * 0.45) * 0.22 + pointerX * 0.34,
            3.5,
            delta
          );
          root.rotation.x = THREE.MathUtils.damp(root.rotation.x, -pointerY * 0.18, 3.5, delta);
          root.position.y = Math.sin(elapsed * 0.9) * 0.08;
          root.scale.setScalar(1 + hover * 0.04);
        };
      },
    });
  }, []);

  return <div ref={mountRef} className={`select-none ${className}`} aria-hidden="true" />;
}
