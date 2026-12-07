import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** Atmospheric, bottom-up cyan light rays with subtle pointer steering. */
export function RaysField() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(host.clientWidth, host.clientHeight) },
      uPointer: { value: new THREE.Vector2(.5, .5) },
    };
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform vec2 uResolution;
        uniform vec2 uPointer;
        float hash(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 uv=vUv;
          float aspect=uResolution.x/max(uResolution.y,1.0);
          vec2 p=vec2((uv.x-.5)*aspect, uv.y);
          float pointerShift=(uPointer.x-.5)*.22;
          float origin= .5 + pointerShift + sin(uTime*.18)*.025;
          float dx=(uv.x-origin)*aspect;
          float dy=max(uv.y+.02,.025);
          float angle=atan(dx,dy);
          float dist=length(vec2(dx,dy));
          float spread=1.0-smoothstep(.02,1.7,abs(dx));
          float rays=0.0;
          for(int i=0;i<11;i++){
            float fi=float(i);
            float speed=.18+fi*.027;
            float phase=angle*(17.0+fi*2.1) + sin(uTime*speed+fi*3.7)*.8 + fi*4.3;
            float beam=pow(max(0.0,cos(phase)),9.0);
            float width=.52+hash(fi+2.0)*.68;
            rays+=beam*width;
          }
          float shimmer=.76+.24*sin(uTime*1.4+angle*11.0+dy*8.0);
          float distanceFade=exp(-dist*.22)*smoothstep(.005,.08,dy);
          float centerGlow=exp(-abs(dx)*3.8)*.68;
          float intensity=(rays*.31+centerGlow*.72)*spread*distanceFade*shimmer;
          vec3 cyan=vec3(.16,.77,.93);
          vec3 blue=vec3(.08,.34,.82);
          float mixAmt=clamp(abs(dx)*1.9,0.0,1.0);
          vec3 color=mix(cyan,blue,mixAmt);
          color*=1.0+0.12*sin(uTime*.4+dy*6.0);
          gl_FragColor=vec4(color*intensity, clamp(intensity*.82,0.0,.72));
        }
      `,
    });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    let frame = 0;
    const clock = new THREE.Clock();
    const resize = () => {
      const width = host!.clientWidth, height = host!.clientHeight;
      renderer.setSize(width, height);
      uniforms.uResolution.value.set(width * renderer.getPixelRatio(), height * renderer.getPixelRatio());
    };
    const pointer = (event: PointerEvent) => {
      const rect = host!.getBoundingClientRect();
      uniforms.uPointer.value.set((event.clientX - rect.left) / rect.width, 1 - (event.clientY - rect.top) / rect.height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    host.addEventListener('pointermove', pointer, { passive: true });
    const render = () => {
      frame = requestAnimationFrame(render);
      uniforms.uTime.value = clock.getElapsedTime();
      renderer.render(scene, camera);
    };
    render();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      host.removeEventListener('pointermove', pointer);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div className="devzard-rays-field" ref={hostRef} aria-hidden="true" />;
}
