import {
  type BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Shape,
  SRGBColorSpace,
  type Texture,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The 3D logo and coins, shared by the landing page and the loading screen.
export type Keep = <T extends { dispose(): void }>(item: T) => T;

export function roundedRect(width: number, height: number, radius: number) {
  const shape = new Shape(),
    x = -width / 2,
    y = -height / 2;

  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.absarc(x + width - radius, y + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + height - radius);
  shape.absarc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(x + radius, y + height);
  shape.absarc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + radius);
  shape.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** Unit coin: radius 1, thickness .2, lying flat, with a beveled edge and two faces that carry the symbol. */
export function coinGeometry(): BufferGeometry {
  const h = 0.1,
    body = new LatheGeometry(
      [
        [0.84, h * 0.72],
        [0.88, h * 0.95],
        [0.94, h],
        [0.985, h * 0.8],
        [1, h * 0.45],
        [1, -h * 0.45],
        [0.985, -h * 0.8],
        [0.94, -h],
        [0.88, -h * 0.95],
        [0.84, -h * 0.72],
      ]
        .map(([x, y]) => new Vector2(x, y))
        .reverse(),
      48,
    );

  const top = new CircleGeometry(0.85, 40).rotateX(-Math.PI / 2).translate(0, h * 0.72, 0);
  const bottom = new CircleGeometry(0.85, 40).rotateX(Math.PI / 2).translate(0, -h * 0.72, 0);
  return mergeGeometries([body, mergeGeometries([top, bottom])!], true)!;
}

function symbolTextures(symbol: string): { map: Texture; bump: Texture } {
  const draw = (background: string, ink: string, blur: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d")!;
    c.fillStyle = background;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 5;
    if (blur) {
      c.filter = `blur(${blur}px)`;
    }
    c.beginPath();
    c.arc(128, 128, 106, 0, Math.PI * 2);
    c.stroke();
    c.font = `700 ${symbol.length > 1 ? 108 : 146}px "Finance Studio", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    const size = c.measureText(symbol);
    c.fillText(
      symbol,
      128,
      128 + (size.actualBoundingBoxAscent - size.actualBoundingBoxDescent) / 2,
    );
    return new CanvasTexture(canvas);
  };

  const map = draw("#fff", "#00000085", 0);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return { map, bump: draw("#555", "#fff", 1.5) };
}

export function coinMaterials(keep: Keep, symbol: string, color: string) {
  const { map, bump } = symbolTextures(symbol);
  keep(map);
  keep(bump);

  const base = {
    color,
    metalness: 0.42,
    roughness: 0.3,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.15,
  };

  return [
    keep(new MeshPhysicalMaterial(base)),
    keep(new MeshPhysicalMaterial({ ...base, map, bumpMap: bump, bumpScale: 3 })),
  ];
}

/** The Finance Studio mark, 80 units wide, from the same measurements as favicon.svg. */
export function buildMark(keep: Keep) {
  const mark = new Group();

  const block = (
    size: number,
    radius: number,
    depth: number,
    color: string,
    x: number,
    y: number,
    z: number,
  ) => {
    const geometry = keep(
      new ExtrudeGeometry(roundedRect(size - 2, size - 2, radius), {
        depth: depth - 2,
        bevelEnabled: true,
        bevelThickness: 1.4,
        bevelSize: 1.4,
        bevelSegments: 5,
        curveSegments: 14,
      }),
    );

    const mesh = new Mesh(
      geometry,
      keep(
        new MeshPhysicalMaterial({
          color,
          roughness: 0.24,
          metalness: 0.08,
          clearcoat: 1,
          clearcoatRoughness: 0.12,
          envMapIntensity: 0.9,
        }),
      ),
    );

    mesh.position.set(x, y, z);
    mark.add(mesh);
    return mesh;
  };

  block(80, 20, 16, "#17171b", 0, 0, -9);

  const tiles = (
    [
      [20, 5, 8, "#639aee", -10, 10],
      [14, 4, 6, "#4878c9", 13, 13],
      [14, 4, 6, "#4878c9", -13, -13],
      [20, 5, 8, "#91c5f5", 10, -10],
    ] as const
  ).map(([size, radius, depth, color, x, y]) => ({
    mesh: block(size, radius, depth, color, x, y, 8),
    x,
    y,
  }));

  const openTiles = (amount: number) => {
    for (const tile of tiles) {
      tile.mesh.position.set(
        tile.x * (1 + amount * 0.012),
        tile.y * (1 + amount * 0.012),
        8 + amount * 1.1,
      );
    }
  };

  return { mark, openTiles };
}
