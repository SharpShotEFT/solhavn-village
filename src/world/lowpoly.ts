/**
 * Small helpers for building flat-shaded low-poly meshes in code.
 * Shared materials are cached by colour so the whole village stays cheap.
 */

import * as THREE from 'three';

export const COLORS = {
  grass: 0x9cc46b,
  grassDark: 0x7fae55,
  grassLight: 0xb3d47d,
  dirt: 0xc9a36b,
  cobble: 0xb8a995,
  sand: 0xd9c79b,
  rock: 0x8d8a86,
  rockDark: 0x6f6d69,
  snow: 0xf4f6f8,
  water: 0x3fb8b0,
  waterDeep: 0x1f7f8c,
  sky: 0xbfe6f2,
  horizon: 0xfdf3dc,
  sun: 0xfff1d6,
  gold: 0xe0a83a,
  wood: 0x8a5a3b,
  woodDark: 0x6b452d,
  woodLight: 0xb98a5e,
  cream: 0xfffaf0,
  parchment: 0xf6ecd6,
  red: 0xb23a2e,
  ochre: 0xd29a3a,
  sage: 0x8fa77f,
  white: 0xf7f3ea,
  ink: 0x3b2f25,
  leaf: 0x6f9f4a,
  leafDark: 0x4f7d3a,
  birch: 0xd8d3c4,
  pine: 0x3f6b45,
  pineDark: 0x2f5236,
  snowCap: 0xeef3f6,
  lantern: 0xffb85c,
  glow: 0xffd28a,
  flowerPink: 0xe08a9b,
  flowerYellow: 0xe8c35a,
  flowerWhite: 0xf3ede0,
  flowerBlue: 0x7f9fd4,
  berry: 0xd9553f,
} as const;

interface MaterialOptions {
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

const materialCache = new Map<string, THREE.Material>();

export function flatMaterial(color: THREE.ColorRepresentation, options: MaterialOptions = {}): THREE.MeshLambertMaterial {
  const key = `lambert:${new THREE.Color(color).getHex()}:${JSON.stringify(options)}`;
  const cached = materialCache.get(key);
  if (cached) return cached as THREE.MeshLambertMaterial;
  const material = new THREE.MeshLambertMaterial({
    color,
    flatShading: true,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 1,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
  });
  materialCache.set(key, material);
  return material;
}

/** Warm emissive material for lanterns and lighthouse lamps. */
export function glowMaterial(color: THREE.ColorRepresentation = COLORS.lantern, intensity = 1.4): THREE.MeshStandardMaterial {
  const key = `glow:${new THREE.Color(color).getHex()}:${intensity}`;
  const cached = materialCache.get(key);
  if (cached) return cached as THREE.MeshStandardMaterial;
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.6,
    metalness: 0,
  });
  materialCache.set(key, material);
  return material;
}

export function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: [number, number, number] = [0, 0, 0],
  rotation: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  shadows: { cast?: boolean; receive?: boolean } = { cast: true, receive: true },
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.scale.set(...scale);
  mesh.castShadow = shadows.cast ?? true;
  mesh.receiveShadow = shadows.receive ?? true;
  parent.add(mesh);
  return mesh;
}

export function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  color: THREE.ColorRepresentation,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  options: MaterialOptions = {},
): THREE.Mesh {
  return addMesh(parent, new THREE.BoxGeometry(...size), flatMaterial(color, options), position, rotation);
}

export function addCylinder(
  parent: THREE.Object3D,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments: number,
  color: THREE.ColorRepresentation,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
  options: MaterialOptions = {},
): THREE.Mesh {
  return addMesh(
    parent,
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    flatMaterial(color, options),
    position,
    rotation,
  );
}

export function addCone(
  parent: THREE.Object3D,
  radius: number,
  height: number,
  segments: number,
  color: THREE.ColorRepresentation,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  return addMesh(parent, new THREE.ConeGeometry(radius, height, segments), flatMaterial(color), position, rotation);
}

export function addSphere(
  parent: THREE.Object3D,
  radius: number,
  color: THREE.ColorRepresentation,
  position: [number, number, number],
  scale: [number, number, number] = [1, 1, 1],
  segments = 8,
  options: MaterialOptions = {},
): THREE.Mesh {
  return addMesh(
    parent,
    new THREE.SphereGeometry(radius, segments, Math.max(4, Math.floor(segments * 0.75))),
    flatMaterial(color, options),
    position,
    [0, 0, 0],
    scale,
  );
}

export function addIcosahedron(
  parent: THREE.Object3D,
  radius: number,
  color: THREE.ColorRepresentation,
  position: [number, number, number],
  detail = 0,
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  return addMesh(
    parent,
    new THREE.IcosahedronGeometry(radius, detail),
    flatMaterial(color),
    position,
    [0, 0, 0],
    scale,
  );
}

/** Triangular prism, used for gable roofs. Width and height in the XY plane, length along Z. */
export function prismGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const vertices = [
    // Front triangle (z = +d).
    -w, 0, d, w, 0, d, 0, height, d,
    // Back triangle (z = -d).
    w, 0, -d, -w, 0, -d, 0, height, -d,
    // Left slope.
    -w, 0, -d, -w, 0, d, 0, height, d,
    -w, 0, -d, 0, height, d, 0, height, -d,
    // Right slope.
    w, 0, d, w, 0, -d, 0, height, -d,
    w, 0, d, 0, height, -d, 0, height, d,
    // Bottom.
    -w, 0, -d, w, 0, -d, w, 0, d,
    -w, 0, -d, w, 0, d, -w, 0, d,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function addPrism(
  parent: THREE.Object3D,
  width: number,
  height: number,
  depth: number,
  color: THREE.ColorRepresentation,
  position: [number, number, number],
  rotation: [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  return addMesh(parent, prismGeometry(width, height, depth), flatMaterial(color), position, rotation);
}

/** Draw a crisp wooden shop sign with a canvas texture. Serif lettering only. */
export function makeSignMesh(
  text: string,
  width: number,
  height: number,
  options: { background?: string; ink?: string; subtext?: string } = {},
): THREE.Group {
  const group = new THREE.Group();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas unavailable');

  const background = options.background ?? '#8a5a3b';
  const ink = options.ink ?? '#f6ecd6';
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);

  // Wood grain.
  for (let i = 0; i < 26; i += 1) {
    context.strokeStyle = i % 2 === 0 ? 'rgba(59,47,37,0.12)' : 'rgba(255,250,240,0.07)';
    context.lineWidth = 1 + (i % 3);
    context.beginPath();
    const y = (i / 26) * canvas.height + Math.sin(i) * 4;
    context.moveTo(0, y);
    context.bezierCurveTo(canvas.width * 0.3, y + 5, canvas.width * 0.7, y - 5, canvas.width, y + 2);
    context.stroke();
  }

  context.strokeStyle = 'rgba(59,47,37,0.55)';
  context.lineWidth = 10;
  context.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const fontSize = options.subtext ? Math.round(canvas.height * 0.36) : Math.round(canvas.height * 0.44);
  context.font = `600 ${fontSize}px Georgia, 'Iowan Old Style', 'Palatino Linotype', serif`;
  context.fillText(text, canvas.width / 2, canvas.height * (options.subtext ? 0.4 : 0.52));

  if (options.subtext) {
    context.font = `italic ${Math.round(canvas.height * 0.19)}px Georgia, 'Iowan Old Style', serif`;
    context.fillStyle = 'rgba(246,236,214,0.8)';
    context.fillText(options.subtext, canvas.width / 2, canvas.height * 0.72);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.14),
    [flatMaterial(COLORS.woodDark), flatMaterial(COLORS.woodDark), flatMaterial(COLORS.woodDark), flatMaterial(COLORS.woodDark), new THREE.MeshLambertMaterial({ map: texture }), flatMaterial(COLORS.woodDark)],
  );
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);
  return group;
}

/** Simple deterministic hash noise in [0, 1) for colour variation. */
export function hashNoise(x: number, z: number): number {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
