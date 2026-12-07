import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** Lightweight, locally bundled WebGL tubes; cursor movement gently steers the field. */
export function TubeField() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(host.clientHeight, 1), 0.1, 100);
    camera.position.z = 15;
    const field = new THREE.Group();
    scene.add(field);
    const colors = [0x46d9f2, 0x2e9bff, 0x1674be];
    const tubeMeshes: THREE.Mesh[] = [];
    const curves = [
      [[-12, 2.8, -2], [-7, 3.8, 0], [-2, 1.6, 1], [3, -1.6, 0], [8, -2.8, -1], [12, .8, 1]],
      [[-12, -1.2, -1], [-8, -3.6, 1], [-3, -2.3, 0], [1, 2.3, -1], [6, 3.6, 1], [12, 1.2, 0]],
      [[-11, 4.8, -3], [-6, 1.2, -1], [-2, -2.8, 1], [3, -3.8, -2], [8, -.6, 0], [12, 3.2, 1]],
      [[-12, -4.6, 0], [-7, -1.4, -2], [-2, 3.3, 1], [4, 4.2, -1], [8, 1, 0], [12, -2.5, 1]],
    ];
    curves.forEach((points, index) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const geometry = new THREE.TubeGeometry(curve, 140, index % 2 ? .09 : .13, 8, false);
      const material = new THREE.MeshBasicMaterial({ color: colors[index % colors.length], transparent: true, opacity: index === 0 ? .68 : .42 });
      const mesh = new THREE.Mesh(geometry, material);
      field.add(mesh);
      tubeMeshes.push(mesh);
    });

    let targetX = 0, targetY = 0, pointerX = 0, pointerY = 0;
    let frame = 0;
    let width = host.clientWidth, height = host.clientHeight;
    const onPointer = (event: PointerEvent) => {
      const rect = host!.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - .5) * 2;
      targetY = ((event.clientY - rect.top) / rect.height - .5) * 2;
    };
    const onClick = () => {
      const palette = [0x43d9ed, 0x228be6, 0x6ee7ff, 0x3978cf];
      tubeMeshes.forEach((mesh, index) => (mesh.material as THREE.MeshBasicMaterial).color.setHex(palette[(index + Math.floor(Math.random() * 4)) % palette.length]));
    };
    const onResize = () => {
      width = host!.clientWidth;
      height = host!.clientHeight;
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    host.addEventListener('pointermove', onPointer, { passive: true });
    host.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
    const clock = new THREE.Clock();
    const render = () => {
      frame = requestAnimationFrame(render);
      const t = clock.getElapsedTime();
      pointerX += (targetX - pointerX) * .035;
      pointerY += (targetY - pointerY) * .035;
      field.rotation.y = pointerX * .11 + Math.sin(t * .18) * .025;
      field.rotation.x = -pointerY * .07 + Math.sin(t * .22) * .018;
      field.position.x = pointerX * .25;
      if (!reducedMotion) field.position.y = Math.sin(t * .32) * .12;
      renderer.render(scene, camera);
    };
    render();

    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener('pointermove', onPointer);
      host.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
      tubeMeshes.forEach((mesh) => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div className="devzard-tube-field" ref={hostRef} aria-hidden="true" />;
}
