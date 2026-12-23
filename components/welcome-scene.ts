import {
  CanvasTexture, CircleGeometry, Color, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, NeutralToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShadowMaterial, Shape, ShapeGeometry,
  SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer, Euler, type BufferGeometry, type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { money } from "@/lib/ledger";
import { COIN_MINOR, spending } from "./welcome-spending";

// One unit is one CSS pixel at z = 0, so every object can be placed from the position of a page element.
const { clamp, lerp, smoothstep } = MathUtils;
const ease = (x: number) => x * x * (3 - 2 * x);
const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const random = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const FOV = 32;
const STACKED = .62;

function roundedRect(width: number, height: number, radius: number) {
  const shape = new Shape(), x = -width / 2, y = -height / 2;
  shape.moveTo(x + radius, y); shape.lineTo(x + width - radius, y); shape.absarc(x + width - radius, y + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + height - radius); shape.absarc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(x + radius, y + height); shape.absarc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + radius); shape.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5, false);
  return shape;
}
/** Unit coin: radius 1, thickness .2, lying flat, with a beveled edge and two faces that carry the symbol. */
function coinGeometry(): BufferGeometry {
  const h = .1, body = new LatheGeometry([[.84, h * .72], [.88, h * .95], [.94, h], [.985, h * .8], [1, h * .45], [1, -h * .45], [.985, -h * .8], [.94, -h], [.88, -h * .95], [.84, -h * .72]].map(([x, y]) => new Vector2(x, y)).reverse(), 48);
  const top = new CircleGeometry(.85, 40).rotateX(-Math.PI / 2).translate(0, h * .72, 0);
  const bottom = new CircleGeometry(.85, 40).rotateX(Math.PI / 2).translate(0, -h * .72, 0);
  return mergeGeometries([body, mergeGeometries([top, bottom])!], true)!;
}
function symbolTextures(symbol: string): { map: Texture; bump: Texture } {
  const draw = (background: string, ink: string, blur: number) => {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d")!;
    c.fillStyle = background; c.fillRect(0, 0, 256, 256);
    c.fillStyle = c.strokeStyle = ink; c.lineWidth = 5; if (blur) c.filter = `blur(${blur}px)`;
    c.beginPath(); c.arc(128, 128, 106, 0, Math.PI * 2); c.stroke();
    c.font = `700 ${symbol.length > 1 ? 108 : 146}px "Finance Studio", sans-serif`; c.textAlign = "center"; c.textBaseline = "alphabetic";
    const size = c.measureText(symbol);
    c.fillText(symbol, 128, 128 + (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2);
    return new CanvasTexture(canvas);
  };
  const map = draw("#fff", "#00000085", 0); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return { map, bump: draw("#555", "#fff", 1.5) };
}

export type SceneOptions = { root: HTMLElement; canvas: HTMLCanvasElement; still: boolean; onReady: () => void };

export function startScene({ root, canvas, still, onReady }: SceneOptions): () => void {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 50, 9000);
  const pmrem = new PMREMGenerator(renderer), environment = pmrem.fromScene(new RoomEnvironment(), .03);
  scene.environment = environment.texture;
  const sky = new HemisphereLight("#fff", "#8f86b5", .9), sun = new DirectionalLight("#fff", 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 7; sun.shadow.bias = -.0006; sun.shadow.normalBias = 2;
  Object.assign(sun.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 100, far: 3200 });
  scene.add(sky, sun, sun.target);

  const anchor = (name: string) => root.querySelector<HTMLElement>(`[data-scene="${name}"]`)!;
  const heroBox = anchor("hero"), storyBox = anchor("story"), stage = anchor("stage"), closeBox = anchor("close");
  const labels = spending.map((_, i) => stage.querySelector<HTMLElement>(`[data-column="${i}"]`)!);
  const amounts = labels.map(label => label.querySelector<HTMLElement>("[data-amount]")!);
  const disposables: { dispose(): void }[] = [environment, pmrem];
  const keep = <T extends { dispose(): void }>(item: T) => { disposables.push(item); return item; };

  // The Finance Studio mark, from the same measurements as favicon.svg.
  const mark = new Group();
  const block = (size: number, radius: number, depth: number, color: string, x: number, y: number, z: number) => {
    const geometry = keep(new ExtrudeGeometry(roundedRect(size - 2, size - 2, radius), { depth: depth - 2, bevelEnabled: true, bevelThickness: 1.4, bevelSize: 1.4, bevelSegments: 5, curveSegments: 14 }));
    const mesh = new Mesh(geometry, keep(new MeshPhysicalMaterial({ color, roughness: .24, metalness: .08, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .9 })));
    mesh.position.set(x, y, z); mark.add(mesh); return mesh;
  };
  block(80, 20, 16, "#17171b", 0, 0, -9);
  const tiles = ([[20, 5, 8, "#639aee", -10, 10], [14, 4, 6, "#4878c9", 13, 13], [14, 4, 6, "#4878c9", -13, -13], [20, 5, 8, "#91c5f5", 10, -10]] as const)
    .map(([size, radius, depth, color, x, y]) => ({ mesh: block(size, radius, depth, color, x, y, 8), x, y }));
  scene.add(mark);

  // Coins: one instanced mesh per spending category, plus a set in other currencies.
  const shape = keep(coinGeometry());
  type Coin = { column: number; level: number; mesh: InstancedMesh; index: number; seed: number; start: number; drop: number; push: Vector3; speed: Vector3; spin: number };
  const coins: Coin[] = [], meshes: InstancedMesh[] = [];
  const addCoins = (column: number, count: number, symbol: string, color: string) => {
    const { map, bump } = symbolTextures(symbol); keep(map); keep(bump);
    const base = { color, metalness: .42, roughness: .3, clearcoat: .7, clearcoatRoughness: .2, envMapIntensity: 1.15 };
    const mesh = new InstancedMesh(shape, [keep(new MeshPhysicalMaterial(base)), keep(new MeshPhysicalMaterial({ ...base, map, bumpMap: bump, bumpScale: 3 }))], count);
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); meshes.push(mesh);
    for (let i = 0; i < count; i++) {
      const seed = coins.length + 1;
      coins.push({ column, level: i, mesh, index: i, seed, start: .06 + .44 * (i / count) + random(seed) * .035, drop: 0, push: new Vector3(), speed: new Vector3(), spin: 0 });
    }
  };
  spending.forEach((row, column) => addCoins(column, row.coins, "Rp", row.color));
  ["$", "€", "¥", "£", "₩"].forEach((symbol, i) => addCoins(-1, 3, symbol, ["#639aee", "#4b9970", "#bd7055", "#8a6cc0", "#cf8a2f"][i]));

  // The app screen that rises behind the finished stacks.
  const screen = new Group(), screenShape = roundedRect(1.6, 1, .035);
  const face = keep(new ShapeGeometry(screenShape, 10)), uv = face.attributes.uv, at = face.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / 1.6 + .5, at.getY(i) + .5);
  const picture = keep(new MeshBasicMaterial({ toneMapped: false, transparent: true }));
  const frameMaterial = keep(new MeshPhysicalMaterial({ roughness: .45, metalness: .3 }));
  const edge = new Mesh(keep(new ExtrudeGeometry(screenShape, { depth: .02, bevelEnabled: true, bevelSize: .008, bevelThickness: .006, bevelSegments: 3 })), frameMaterial);
  edge.position.z = -.03;
  screen.add(new Mesh(face, picture), edge); scene.add(screen);
  const floor = new Mesh(keep(new PlaneGeometry(2600, 1500).rotateX(-Math.PI / 2)), keep(new ShadowMaterial({ opacity: .2 }))); floor.receiveShadow = true; scene.add(floor);

  const scheme = matchMedia("(prefers-color-scheme: dark)"), loader = new TextureLoader();
  let screenMap: Texture | undefined, stopped = false;
  const paint = () => {
    frameMaterial.color.set(scheme.matches ? "#2a3148" : "#c9cfe0"); frameMaterial.envMapIntensity = scheme.matches ? .35 : 1;
    sky.intensity = scheme.matches ? .65 : 1; (floor.material as ShadowMaterial).opacity = scheme.matches ? .42 : .19;
    loader.load(`/landing/overview-${scheme.matches ? "dark" : "light"}-1680.webp`, texture => {
      if (stopped) return texture.dispose();
      texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; screenMap?.dispose(); screenMap = texture; picture.map = texture; picture.needsUpdate = true; if (still) queue();
    });
  };

  let width = 1, height = 1;
  const resize = () => {
    width = innerWidth; height = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.position.z = height / 2 / Math.tan(MathUtils.degToRad(FOV / 2)); camera.updateProjectionMatrix();
    if (still) queue();
  };
  const pointer = new Vector2(-9999, -9999), smooth = new Vector2(), aim = new Vector2(), hover = spending.map(() => 0);
  let burst = 0;
  const place = (box: DOMRect) => new Vector3(box.left + box.width / 2 - width / 2, height / 2 - box.top - box.height / 2, 0);
  const dummy = new Object3D(), tilt = new Quaternion(), local = new Quaternion(), euler = new Euler(), a = new Vector3(), b = new Vector3(), c = new Vector3();
  const landed = spending.map(() => -1);

  function frame(now: number, dt: number) {
    const time = still ? 0 : now / 1000;
    const hero = heroBox.getBoundingClientRect(), story = storyBox.getBoundingClientRect(), stageRect = stage.getBoundingClientRect(), close = closeBox.getBoundingClientRect();
    const progress = still ? STACKED + .02 : clamp(-story.top / Math.max(1, story.height - height), 0, 1);
    const travel = still ? (story.top < height * .6 ? 1 : 0) : ease(clamp((height * 1.05 - story.top) / (height * 1.05), 0, 1));
    const closing = close.top < height * 1.15 && story.bottom < 0;
    aim.set(pointer.x < -999 ? 0 : pointer.x / width * 2 - 1, pointer.x < -999 ? 0 : pointer.y / height * 2 - 1); smooth.lerp(aim, follow(4, dt));
    burst *= Math.exp(-1.6 * dt);

    // Logo: hero, then above the stacks, then the closing section.
    const heroAt = place(hero), stageAt = place(stageRect), closeAt = place(close);
    const heroSize = Math.min(hero.width, hero.height) * .5, storySize = Math.min(stageRect.width * .17, stageRect.height * .19), closeSize = Math.min(close.width, close.height) * .56;
    const finale = ease(smoothstep(progress, .66, .9));
    const top = stageAt.y + stageRect.height * .39;
    const markAt = closing ? closeAt.clone() : heroAt.clone().lerp(a.set(stageAt.x, top + finale * stageRect.height * .4, 60), travel);
    const size = closing ? closeSize : lerp(heroSize, storySize * (1 - finale), travel);
    const pouring = closing ? 0 : travel * smoothstep(progress, .02, .1) * (1 - smoothstep(progress, .5, .62));
    mark.visible = size > 1; mark.scale.setScalar(size / 80);
    mark.position.copy(markAt); mark.position.y += Math.sin(time * 1.1) * size * .035;
    mark.rotation.set(smooth.y * .42 + .12 + Math.sin(time * .7) * .05, smooth.x * .6 - .38 * (1 - travel) + Math.sin(time * .5) * .08 + (closing ? 0 : travel * Math.sin(progress * 11) * .5), Math.sin(time * 5) * .07 * pouring);
    const open = .5 + .5 * Math.sin(time * 1.3) + pouring * 5 + burst * 16;
    for (const tile of tiles) tile.mesh.position.set(tile.x * (1 + open * .012), tile.y * (1 + open * .012), 8 + open * 1.1);

    // Stacks: seen from slightly above.
    const lean = .3; tilt.setFromEuler(euler.set(lean, 0, 0)); const cos = Math.cos(lean), sin = Math.sin(lean);
    const narrow = stageRect.width < 520, gap = Math.min(stageRect.width / 5.15, 138), radius = gap * .39;
    const tallest = Math.max(...spending.map(row => row.coins)), thick = Math.min(radius * .2, stageRect.height * (narrow ? .4 : .47) / tallest);
    const shrink = 1 - finale * (narrow ? .04 : .27), ground = -stageRect.height * (narrow ? .3 : .34);
    const columnX = (column: number) => (column - 2) * gap * shrink;
    const front = finale * stageRect.height * .16;
    const inStage = pointer.y > stageRect.top && pointer.y < stageRect.bottom;
    spending.forEach((row, i) => {
      const near = !still && inStage && travel > .9 && Math.abs(pointer.x - width / 2 - stageAt.x - columnX(i)) < gap * shrink / 2;
      hover[i] = lerp(hover[i], near ? 1 : 0, follow(7, dt)); labels[i].toggleAttribute("data-hover", near);
    });
    const counts = spending.map(() => 0);

    for (const coin of coins) {
      const { seed, column } = coin, foreign = column < 0, r1 = random(seed), r2 = random(seed + 50), r3 = random(seed + 90);
      const target = foreign || closing ? 0 : clamp((progress - coin.start) / .1, 0, 1) * (travel > .5 ? 1 : 0);
      coin.drop = still ? target : lerp(coin.drop, target, follow(7, dt)); if (coin.drop > .97 && !foreign) counts[column]++;
      // Orbit around the logo.
      const shown = foreign ? 1 : r3 < .5 ? 1 : 0;
      const orbit = r1 * Math.PI * 2 + time * (.16 + r2 * .2), ring = size * (.82 + r2 * .62) * (1 + burst * (.5 + r3)) * (closing ? 1 : 1 - pouring * .45);
      a.set(Math.cos(orbit) * ring, Math.sin(orbit + r3 * 6) * ring * .26 - Math.sin(orbit) * ring * .5, Math.sin(orbit) * ring * .85).add(markAt);
      // Keep loose coins off the headline and the closing text.
      if (!closing && travel < .5) { const edge = hero.left - width / 2 + 30; if (a.x < edge) a.x = edge + (edge - a.x) * .55; }
      if (closing) { const line = height / 2 - close.bottom + 26; if (a.y < line) a.y = line + (line - a.y) * .7; }
      const orbitScale = (closing ? closeSize : lerp(heroSize, storySize, travel)) * (.085 + r3 * .06) * shown * (foreign ? 1 - finale * (closing ? 0 : 1) : 1);
      const e = ease(coin.drop);
      if (!foreign && e > 0) {
        const wave = hover[column], lift = wave * 46 * coin.level / spending[column].coins;
        const lx = columnX(column) + Math.sin(coin.level * .42 + time * 3.2) * 9 * wave + (r1 - .5) * radius * .07, ly = ground + (coin.level + .5) * thick * shrink + lift, lz = front;
        b.set(lx, ly * cos - lz * sin, ly * sin + lz * cos).add(stageAt);
        // Fall from the logo in an arc, not a straight line.
        c.copy(markAt).lerp(b, e); c.y += Math.sin(e * Math.PI) * stageRect.height * .1; c.x += Math.sin(e * Math.PI) * (r2 - .5) * gap; c.z += Math.sin(e * Math.PI) * 90;
        if (e < .02) c.copy(a).lerp(markAt, e * 50);
        dummy.position.copy(c);
        local.setFromEuler(euler.set((1 - e) * (4 + r1 * 5), r2 * 6 + wave * coin.level * .12, (1 - e) * (r3 - .5) * 6));
        dummy.quaternion.copy(tilt).multiply(local);
        const s = lerp(Math.max(orbitScale, radius * .5), radius * shrink, e); dummy.scale.set(s, lerp(s, thick * 5 * shrink, e), s);
      } else {
        dummy.position.copy(a);
        dummy.quaternion.setFromEuler(euler.set(Math.PI / 2 + Math.sin(time * (.5 + r1) + seed) * .75, time * (.25 + r2 * .5) + seed + coin.spin, Math.cos(time * (.4 + r3) + seed) * .75));
        dummy.scale.setScalar(Math.max(orbitScale, .0001));
      }
      if (!still) {
        // Loose coins move out of the cursor's way, then settle back.
        const dx = dummy.position.x - (pointer.x - width / 2), dy = dummy.position.y - (height / 2 - pointer.y), distance = Math.hypot(dx, dy), reach = 150;
        if (distance < reach && e < .5) { const force = (1 - distance / reach) ** 2 * 2600 * dt; coin.speed.x += dx / (distance + 1) * force; coin.speed.y += dy / (distance + 1) * force; coin.speed.z += force * .7; coin.spin += force * .012; }
        coin.speed.addScaledVector(coin.push, -38 * dt).multiplyScalar(Math.exp(-4.4 * dt)); coin.push.addScaledVector(coin.speed, dt); dummy.position.add(coin.push);
      }
      dummy.updateMatrix(); coin.mesh.setMatrixAt(coin.index, dummy.matrix);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    counts.forEach((count, i) => {
      if (landed[i] !== count) { landed[i] = count; amounts[i].textContent = money(count >= spending[i].coins ? spending[i].minor : count * COIN_MINOR, "IDR"); }
      const ly = ground - 10, x = columnX(i) + stageRect.width / 2, y = stageRect.height / 2 - (ly * cos - (front + radius * shrink) * sin) + 4;
      labels[i].style.transform = `translate(calc(${x.toFixed(1)}px - 50%), ${y.toFixed(1)}px)`;
    });

    screen.visible = finale > .01 && !closing;
    const wide = Math.min(stageRect.width * .98, stageRect.height * 1.18), scale = wide / 1.6;
    screen.scale.setScalar(scale); screen.position.copy(stageAt); screen.position.y += lerp(-stageRect.height * .55, stageRect.height * .1, finale); screen.position.z = lerp(-700, -90, finale);
    screen.rotation.set(lerp(-1.25, -.05, finale) + smooth.y * .07, lerp(.5, -.1, finale) + smooth.x * .12, 0); picture.opacity = Math.min(1, finale * 3);
    floor.visible = progress > .05 && !closing; floor.quaternion.copy(tilt); floor.position.set(stageAt.x, stageAt.y + ground * cos, ground * sin);
    sun.target.position.copy(stageAt); sun.position.copy(stageAt).add(c.set(-240, 1500, 460));
    renderer.render(scene, camera);
  }

  let request = 0, last = performance.now();
  const loop = (now: number) => {
    request = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; frame(now, dt);
    if (!still && !document.hidden) request = requestAnimationFrame(loop);
  };
  function queue() { if (!request && !stopped) { last = performance.now(); request = requestAnimationFrame(loop); } }
  const move = (event: PointerEvent) => { if (event.pointerType !== "touch") pointer.set(event.clientX, event.clientY); };
  const leave = () => pointer.set(-9999, -9999), scatter = () => { burst = 1; };
  const controller = new AbortController(), options = { signal: controller.signal, passive: true };
  addEventListener("resize", resize, options); addEventListener("pointermove", move, options); document.documentElement.addEventListener("pointerleave", leave, options);
  document.addEventListener("visibilitychange", queue, options); root.addEventListener("scatter-coins", scatter, options); scheme.addEventListener("change", paint, options);
  if (still) addEventListener("scroll", queue, options);
  resize(); paint(); frame(performance.now(), .016); queue(); onReady();
  return () => {
    stopped = true; controller.abort(); cancelAnimationFrame(request); screenMap?.dispose();
    for (const item of disposables) item.dispose();
    for (const mesh of meshes) mesh.dispose();
    renderer.dispose();
  };
}
