import {
  DirectionalLight,
  Euler,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShadowMaterial,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  buildMark,
  coinGeometry,
  coinMaterials,
  type Keep,
  roundedRect,
} from "@/components/scene/scene-kit";
import { COIN_MINOR, spending } from "@/components/scene/spending";
import { money } from "@/lib/ledger";

// One unit is one CSS pixel at z = 0, so every object can be placed from the position of a page element.
const { clamp, lerp, smoothstep } = MathUtils;

const ease = (x: number) => x * x * (3 - 2 * x);

const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

const random = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const FOV = 32;

const STACKED = 0.62;

type SceneOptions = {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  still: boolean;
  onReady: () => void;
};

export function startScene({ root, canvas, still, onReady }: SceneOptions): () => void {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });

  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene(),
    camera = new PerspectiveCamera(FOV, 1, 50, 9000);

  const pmrem = new PMREMGenerator(renderer),
    environment = pmrem.fromScene(new RoomEnvironment(), 0.03);

  scene.environment = environment.texture;

  const sky = new HemisphereLight("#fff", "#8f86b5", 0.9),
    sun = new DirectionalLight("#fff", 2.3);

  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 7;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 2;
  Object.assign(sun.shadow.camera, {
    left: -760,
    right: 760,
    top: 760,
    bottom: -760,
    near: 100,
    far: 3200,
  });
  scene.add(sky, sun, sun.target);

  const anchor = (name: string) => root.querySelector<HTMLElement>(`[data-scene="${name}"]`)!;

  const heroBox = anchor("hero"),
    storyBox = anchor("story"),
    stage = anchor("stage"),
    closeBox = anchor("close");

  const labels = spending.map((_, i) => stage.querySelector<HTMLElement>(`[data-column="${i}"]`)!);
  const amounts = labels.map(label => label.querySelector<HTMLElement>("[data-amount]")!);
  const disposables: { dispose(): void }[] = [environment, pmrem];

  const keep: Keep = item => {
    disposables.push(item);
    return item;
  };

  const { mark, openTiles } = buildMark(keep);
  scene.add(mark);

  // Coins: one instanced mesh per spending category, plus a set in other currencies.
  const shape = keep(coinGeometry());

  type Coin = {
    column: number;
    level: number;
    mesh: InstancedMesh;
    index: number;
    seed: number;
    start: number;
    drop: number;
    push: Vector3;
    speed: Vector3;
    spin: number;
  };

  const coins: Coin[] = [],
    meshes: InstancedMesh[] = [];

  const addCoins = (column: number, count: number, symbol: string, color: string) => {
    const mesh = new InstancedMesh(shape, coinMaterials(keep, symbol, color), count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    meshes.push(mesh);
    for (let i = 0; i < count; i++) {
      const seed = coins.length + 1;
      coins.push({
        column,
        level: i,
        mesh,
        index: i,
        seed,
        start: 0.06 + 0.44 * (i / count) + random(seed) * 0.035,
        drop: 0,
        push: new Vector3(),
        speed: new Vector3(),
        spin: 0,
      });
    }
  };

  spending.forEach((row, column) => addCoins(column, row.coins, "Rp", row.color));
  ["$", "€", "¥", "£", "₩"].forEach((symbol, i) =>
    addCoins(-1, 3, symbol, ["#639aee", "#4b9970", "#bd7055", "#8a6cc0", "#cf8a2f"][i]),
  );

  // The app screen that rises behind the finished stacks.
  const screen = new Group(),
    screenShape = roundedRect(1.6, 1, 0.035);

  const face = keep(new ShapeGeometry(screenShape, 10)),
    uv = face.attributes.uv,
    at = face.attributes.position;

  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, at.getX(i) / 1.6 + 0.5, at.getY(i) + 0.5);
  }
  const picture = keep(new MeshBasicMaterial({ toneMapped: false, transparent: true }));
  const frameMaterial = keep(new MeshPhysicalMaterial({ roughness: 0.45, metalness: 0.3 }));

  const edge = new Mesh(
    keep(
      new ExtrudeGeometry(screenShape, {
        depth: 0.02,
        bevelEnabled: true,
        bevelSize: 0.008,
        bevelThickness: 0.006,
        bevelSegments: 3,
      }),
    ),
    frameMaterial,
  );

  edge.position.z = -0.03;
  screen.add(new Mesh(face, picture), edge);
  scene.add(screen);

  const floor = new Mesh(
    keep(new PlaneGeometry(2600, 1500).rotateX(-Math.PI / 2)),
    keep(new ShadowMaterial({ opacity: 0.2 })),
  );

  floor.receiveShadow = true;
  scene.add(floor);

  const scheme = matchMedia("(prefers-color-scheme: dark)"),
    loader = new TextureLoader();

  let screenMap: Texture | undefined,
    stopped = false;

  const paint = () => {
    frameMaterial.color.set(scheme.matches ? "#2a3148" : "#c9cfe0");
    frameMaterial.envMapIntensity = scheme.matches ? 0.35 : 1;
    sky.intensity = scheme.matches ? 0.65 : 1;
    (floor.material as ShadowMaterial).opacity = scheme.matches ? 0.42 : 0.19;
    loader.load(`/landing/overview-${scheme.matches ? "dark" : "light"}-1680.webp`, texture => {
      if (stopped) {
        return texture.dispose();
      }
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 8;
      screenMap?.dispose();
      screenMap = texture;
      picture.map = texture;
      picture.needsUpdate = true;
      // Draw the hidden parts once now, so their first appearance does not stutter mid-scroll.
      renderer.initTexture(texture);

      const shown = [screen.visible, floor.visible],
        culled = screen.children.map(child => child.frustumCulled);

      screen.visible = floor.visible = true;
      screen.children.forEach(child => {
        child.frustumCulled = false;
      });
      renderer.render(scene, camera);
      [screen.visible, floor.visible] = shown;
      screen.children.forEach((child, i) => {
        child.frustumCulled = culled[i];
      });
      if (still) {
        queue();
      }
    });
  };

  let width = 1,
    height = 1;

  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = height / 2 / Math.tan(MathUtils.degToRad(FOV / 2));
    camera.updateProjectionMatrix();
    if (still) {
      queue();
    }
  };

  const pointer = new Vector2(-9999, -9999),
    smooth = new Vector2(),
    aim = new Vector2(),
    hover = spending.map(() => 0);

  let burst = 0;

  const place = (box: DOMRect) =>
    new Vector3(box.left + box.width / 2 - width / 2, height / 2 - box.top - box.height / 2, 0);

  const dummy = new Object3D(),
    tilt = new Quaternion(),
    local = new Quaternion(),
    euler = new Euler(),
    a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();

  const landed = spending.map(() => -1);

  function frame(now: number, dt: number) {
    const time = still ? 0 : now / 1000;

    const hero = heroBox.getBoundingClientRect(),
      story = storyBox.getBoundingClientRect(),
      stageRect = stage.getBoundingClientRect(),
      close = closeBox.getBoundingClientRect();

    const progress = still
      ? STACKED + 0.02
      : clamp(-story.top / Math.max(1, story.height - height), 0, 1);

    const travel = still
      ? story.top < height * 0.6
        ? 1
        : 0
      : ease(clamp((height * 1.05 - story.top) / (height * 1.05), 0, 1));

    const closing = close.top < height * 1.15 && story.bottom < 0;
    aim.set(
      pointer.x < -999 ? 0 : (pointer.x / width) * 2 - 1,
      pointer.x < -999 ? 0 : (pointer.y / height) * 2 - 1,
    );
    smooth.lerp(aim, follow(4, dt));
    burst *= Math.exp(-1.6 * dt);

    // Logo: hero, then above the stacks, then the closing section.
    const heroAt = place(hero),
      stageAt = place(stageRect),
      closeAt = place(close);

    const heroSize = Math.min(hero.width, hero.height) * 0.5,
      storySize = Math.min(stageRect.width * 0.17, stageRect.height * 0.19),
      closeSize = Math.min(close.width, close.height) * 0.56;

    const finale = ease(smoothstep(progress, 0.66, 0.9));
    const top = stageAt.y + stageRect.height * 0.39;

    const markAt = closing
      ? closeAt.clone()
      : heroAt.clone().lerp(a.set(stageAt.x, top + finale * stageRect.height * 0.4, 60), travel);

    const size = closing ? closeSize : lerp(heroSize, storySize * (1 - finale), travel);

    const pouring = closing
      ? 0
      : travel * smoothstep(progress, 0.02, 0.1) * (1 - smoothstep(progress, 0.5, 0.62));

    mark.visible = size > 1;
    mark.scale.setScalar(size / 80);
    mark.position.copy(markAt);
    mark.position.y += Math.sin(time * 1.1) * size * 0.035;
    mark.rotation.set(
      smooth.y * 0.42 + 0.12 + Math.sin(time * 0.7) * 0.05,
      smooth.x * 0.6 -
        0.38 * (1 - travel) +
        Math.sin(time * 0.5) * 0.08 +
        (closing ? 0 : travel * Math.sin(progress * 11) * 0.5),
      Math.sin(time * 5) * 0.07 * pouring,
    );
    const open = 0.5 + 0.5 * Math.sin(time * 1.3) + pouring * 5 + burst * 16;
    openTiles(open);

    // Stacks: seen from slightly above.
    const lean = 0.3;
    tilt.setFromEuler(euler.set(lean, 0, 0));

    const cos = Math.cos(lean),
      sin = Math.sin(lean);

    const narrow = stageRect.width < 520,
      gap = Math.min(stageRect.width / 5.15, 138),
      radius = gap * 0.39;

    const tallest = Math.max(...spending.map(row => row.coins)),
      thick = Math.min(radius * 0.2, (stageRect.height * (narrow ? 0.4 : 0.47)) / tallest);

    const shrink = 1 - finale * (narrow ? 0.04 : 0.27),
      ground = -stageRect.height * (narrow ? 0.3 : 0.34);

    const columnX = (column: number) => (column - 2) * gap * shrink;
    const front = finale * stageRect.height * 0.16;
    const inStage = pointer.y > stageRect.top && pointer.y < stageRect.bottom;
    spending.forEach((_, i) => {
      const near =
        !still &&
        inStage &&
        travel > 0.9 &&
        Math.abs(pointer.x - width / 2 - stageAt.x - columnX(i)) < (gap * shrink) / 2;

      hover[i] = lerp(hover[i], near ? 1 : 0, follow(7, dt));
      labels[i].toggleAttribute("data-hover", near);
    });
    const counts = spending.map(() => 0);

    for (const coin of coins) {
      const { seed, column } = coin,
        foreign = column < 0,
        r1 = random(seed),
        r2 = random(seed + 50),
        r3 = random(seed + 90);

      const target =
        foreign || closing
          ? 0
          : clamp((progress - coin.start) / 0.1, 0, 1) * (travel > 0.5 ? 1 : 0);

      coin.drop = still ? target : lerp(coin.drop, target, follow(7, dt));
      if (coin.drop > 0.97 && !foreign) {
        counts[column]++;
      }
      // Orbit around the logo.
      const shown = foreign ? 1 : r3 < 0.5 ? 1 : 0;

      const orbit = r1 * Math.PI * 2 + time * (0.16 + r2 * 0.2),
        ring =
          size * (0.82 + r2 * 0.62) * (1 + burst * (0.5 + r3)) * (closing ? 1 : 1 - pouring * 0.45);

      a.set(
        Math.cos(orbit) * ring,
        Math.sin(orbit + r3 * 6) * ring * 0.26 - Math.sin(orbit) * ring * 0.5,
        Math.sin(orbit) * ring * 0.85,
      ).add(markAt);
      // Keep loose coins off the headline and the closing text.
      if (!closing && travel < 0.5) {
        const edge = hero.left - width / 2 + 30;
        if (a.x < edge) {
          a.x = edge + (edge - a.x) * 0.55;
        }
      }
      if (closing) {
        const line = height / 2 - close.bottom + 26;
        if (a.y < line) {
          a.y = line + (line - a.y) * 0.7;
        }
      }

      const orbitScale =
        (closing ? closeSize : lerp(heroSize, storySize, travel)) *
        (0.085 + r3 * 0.06) *
        shown *
        (foreign ? 1 - finale * (closing ? 0 : 1) : 1);

      const e = ease(coin.drop);
      if (!foreign && e > 0) {
        const wave = hover[column],
          lift = (wave * 46 * coin.level) / spending[column].coins;

        const lx =
            columnX(column) +
            Math.sin(coin.level * 0.42 + time * 3.2) * 9 * wave +
            (r1 - 0.5) * radius * 0.07,
          ly = ground + (coin.level + 0.5) * thick * shrink + lift,
          lz = front;

        b.set(lx, ly * cos - lz * sin, ly * sin + lz * cos).add(stageAt);
        // Fall from the logo in an arc, not a straight line.
        c.copy(markAt).lerp(b, e);
        c.y += Math.sin(e * Math.PI) * stageRect.height * 0.1;
        c.x += Math.sin(e * Math.PI) * (r2 - 0.5) * gap;
        c.z += Math.sin(e * Math.PI) * 90;
        if (e < 0.02) {
          c.copy(a).lerp(markAt, e * 50);
        }
        dummy.position.copy(c);
        local.setFromEuler(
          euler.set(
            (1 - e) * (4 + r1 * 5),
            r2 * 6 + wave * coin.level * 0.12,
            (1 - e) * (r3 - 0.5) * 6,
          ),
        );
        dummy.quaternion.copy(tilt).multiply(local);
        const s = lerp(Math.max(orbitScale, radius * 0.5), radius * shrink, e);
        dummy.scale.set(s, lerp(s, thick * 5 * shrink, e), s);
      } else {
        dummy.position.copy(a);
        dummy.quaternion.setFromEuler(
          euler.set(
            Math.PI / 2 + Math.sin(time * (0.5 + r1) + seed) * 0.75,
            time * (0.25 + r2 * 0.5) + seed + coin.spin,
            Math.cos(time * (0.4 + r3) + seed) * 0.75,
          ),
        );
        dummy.scale.setScalar(Math.max(orbitScale, 0.0001));
      }
      if (!still) {
        // Loose coins move out of the cursor's way, then settle back.
        const dx = dummy.position.x - (pointer.x - width / 2),
          dy = dummy.position.y - (height / 2 - pointer.y),
          distance = Math.hypot(dx, dy),
          reach = 150;

        if (distance < reach && e < 0.5) {
          const force = (1 - distance / reach) ** 2 * 2600 * dt;
          coin.speed.x += (dx / (distance + 1)) * force;
          coin.speed.y += (dy / (distance + 1)) * force;
          coin.speed.z += force * 0.7;
          coin.spin += force * 0.012;
        }
        coin.speed.addScaledVector(coin.push, -38 * dt).multiplyScalar(Math.exp(-4.4 * dt));
        coin.push.addScaledVector(coin.speed, dt);
        dummy.position.add(coin.push);
      }
      dummy.updateMatrix();
      coin.mesh.setMatrixAt(coin.index, dummy.matrix);
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    counts.forEach((count, i) => {
      if (landed[i] !== count) {
        landed[i] = count;
        amounts[i].textContent = money(
          count >= spending[i].coins ? spending[i].minor : count * COIN_MINOR,
          "IDR",
        );
      }

      const ly = ground - 10,
        x = columnX(i) + stageRect.width / 2,
        y = stageRect.height / 2 - (ly * cos - (front + radius * shrink) * sin) + 4;

      labels[i].style.transform = `translate(calc(${x.toFixed(1)}px - 50%), ${y.toFixed(1)}px)`;
    });

    screen.visible = finale > 0.01 && !closing;

    const wide = Math.min(stageRect.width * 0.98, stageRect.height * 1.18),
      scale = wide / 1.6;

    screen.scale.setScalar(scale);
    screen.position.copy(stageAt);
    screen.position.y += lerp(-stageRect.height * 0.55, stageRect.height * 0.1, finale);
    screen.position.z = lerp(-700, -90, finale);
    screen.rotation.set(
      lerp(-1.25, -0.05, finale) + smooth.y * 0.07,
      lerp(0.5, -0.1, finale) + smooth.x * 0.12,
      0,
    );
    picture.opacity = Math.min(1, finale * 3);
    floor.visible = progress > 0.05 && !closing;
    floor.quaternion.copy(tilt);
    floor.position.set(stageAt.x, stageAt.y + ground * cos, ground * sin);
    sun.target.position.copy(stageAt);
    sun.position.copy(stageAt).add(c.set(-240, 1500, 460));
    renderer.render(scene, camera);
  }

  let request = 0,
    last = performance.now();

  const loop = (now: number) => {
    request = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame(now, dt);
    if (!still && !document.hidden) {
      request = requestAnimationFrame(loop);
    }
  };

  function queue() {
    if (!request && !stopped) {
      last = performance.now();
      request = requestAnimationFrame(loop);
    }
  }

  const move = (event: PointerEvent) => {
    if (event.pointerType !== "touch") {
      pointer.set(event.clientX, event.clientY);
    }
  };

  const leave = () => pointer.set(-9999, -9999),
    scatter = () => {
      burst = 1;
    };

  const controller = new AbortController(),
    options = { signal: controller.signal, passive: true };

  addEventListener("resize", resize, options);
  addEventListener("pointermove", move, options);
  document.documentElement.addEventListener("pointerleave", leave, options);
  document.addEventListener("visibilitychange", queue, options);
  root.addEventListener("scatter-coins", scatter, options);
  scheme.addEventListener("change", paint, options);
  if (still) {
    addEventListener("scroll", queue, options);
  }
  resize();
  paint();
  frame(performance.now(), 0.016);
  queue();
  onReady();
  return () => {
    stopped = true;
    controller.abort();
    cancelAnimationFrame(request);
    screenMap?.dispose();
    for (const item of disposables) {
      item.dispose();
    }
    for (const mesh of meshes) {
      mesh.dispose();
    }
    renderer.dispose();
  };
}
