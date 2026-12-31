import {
  DirectionalLight,
  Euler,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildMark, coinGeometry, coinMaterials, type Keep } from "@/components/scene/scene-kit";
import { spending } from "@/components/scene/spending";

const LOGO = 132,
  PER_COLOR = 3,
  LAP = 2.6;

/** Coins drop into the 3D logo while records load. Runs only as long as the loading screen is shown. */
export function startLoadingScene(canvas: HTMLCanvasElement, onReady: () => void): () => void {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;

  const disposables: { dispose(): void }[] = [],
    keep: Keep = item => {
      disposables.push(item);
      return item;
    };

  const scene = new Scene(),
    pmrem = keep(new PMREMGenerator(renderer)),
    environment = keep(pmrem.fromScene(new RoomEnvironment(), 0.03));

  scene.environment = environment.texture;
  const sun = new DirectionalLight("#fff", 2.2);
  sun.position.set(-160, 300, 420);
  scene.add(new HemisphereLight("#fff", "#8f86b5", 0.9), sun);
  const { mark, openTiles } = buildMark(keep);
  mark.scale.setScalar(LOGO / 80);
  scene.add(mark);
  const shape = keep(coinGeometry());

  const meshes = spending.map(row => {
    const mesh = keep(new InstancedMesh(shape, coinMaterials(keep, "Rp", row.color), PER_COLOR));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  const width = canvas.clientWidth,
    height = canvas.clientHeight,
    camera = new PerspectiveCamera(30, width / height, 10, 3000);

  camera.position.z = height / 2 / Math.tan(MathUtils.degToRad(15));
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);

  const dummy = new Object3D(),
    euler = new Euler(),
    total = spending.length * PER_COLOR,
    begin = performance.now();

  let request = 0,
    pulse = 0,
    last = begin;

  const frame = (now: number) => {
    request = requestAnimationFrame(frame);

    const time = (now - begin) / 1000,
      dt = Math.min(0.05, (now - last) / 1000);

    last = now;
    pulse *= Math.exp(-7 * dt);
    meshes.forEach((mesh, color) => {
      for (let i = 0; i < PER_COLOR; i++) {
        const order = i * spending.length + color,
          lap = (time - (order * LAP) / total) / LAP,
          turn = lap - Math.floor(lap),
          started = lap >= 0;

        const side = ((order * 0.618) % 1) * Math.PI * 2,
          ease = turn * turn,
          away = 1 - ease;

        // Rise from the sides, arc over the top, then fall into the logo.
        dummy.position.set(
          Math.cos(side) * 150 * away,
          -54 + Math.sin(Math.min(1, turn * 1.12) * Math.PI * 0.86) * 184 - ease * 18,
          Math.sin(side) * 70 * away + 34 * ease,
        );
        dummy.quaternion.setFromEuler(
          euler.set(1.2 + turn * 7 + order, turn * 4 + order, Math.sin(turn * 5) * 0.6),
        );
        dummy.scale.setScalar(
          started
            ? 18 * Math.min(1, turn * 7) * Math.max(0.001, 1 - MathUtils.smoothstep(turn, 0.9, 1))
            : 0.001,
        );
        if (started && turn > 0.93) {
          pulse = Math.max(pulse, (turn - 0.93) * 10);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    mark.rotation.set(0.16 + Math.sin(time * 0.9) * 0.06, Math.sin(time * 1.15) * 0.5, 0);
    mark.position.y = -12 + Math.sin(time * 1.6) * 3 - pulse * 3;
    openTiles(1 + pulse * 7);
    renderer.render(scene, camera);
  };

  frame(begin);
  onReady();
  return () => {
    cancelAnimationFrame(request);
    for (const item of disposables) {
      item.dispose();
    }
    renderer.dispose();
  };
}
