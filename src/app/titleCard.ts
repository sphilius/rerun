import * as THREE from 'three';

/**
 * The opening titles' backdrop: the show's logo on a slowly drifting colour
 * field, five bars for the five colours (R0's title card, R3.3's opening).
 */
export function startTitleCard(root: HTMLElement, withLogo = true): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(root.clientWidth, root.clientHeight);
  root.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07070c');
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
  camera.position.z = 1;

  // Five colour bars, one per cast member, behind the logo.
  const colours = ['#e63946', '#2f6fde', '#f4c430', '#2fa84f', '#ee6fb0'];
  const bars = colours.map((hex, i) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 2.4),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.55 }),
    );
    mesh.position.x = -0.8 + i * 0.4;
    mesh.rotation.z = 0.25;
    scene.add(mesh);
    return mesh;
  });

  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.4),
    new THREE.MeshBasicMaterial({ map: makeLogoTexture(), transparent: true }),
  );
  if (withLogo) scene.add(logo);

  const resize = () => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    renderer.setSize(w, h);
    const aspect = w / Math.max(h, 1);
    camera.left = -aspect;
    camera.right = aspect;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  let frame = 0;
  const tick = (t: number) => {
    bars.forEach((bar, i) => {
      bar.position.y = Math.sin(t / 1400 + i) * 0.08;
    });
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    renderer.dispose();
    renderer.domElement.remove();
  };
}

function makeLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f4f1ea';
    ctx.font = 'bold 180px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RERUN', 512, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
