/**
 * The illustrated village map modal: a hand-drawn top-down chart of the
 * fjord, paths, buildings and landmarks on a canvas. Villager waypoints
 * are clickable and point the quest compass at that villager.
 */

import { BRIDGE, POND, STREAM_POINTS, shoreZAt } from '../core/terrain';
import { createRng, range } from '../core/rng';
import {
  BAKERY,
  BOATYARD_SHEDS,
  LIGHTHOUSE,
  MAIN_PATH,
  PIER,
  RORBUS,
  SIDE_PATHS,
  VILLAGER_SPOTS,
  WORLD_BOUNDS,
} from '../world/layout';

export interface MapVillager {
  id: string;
  name: string;
  role: string;
  stamped: boolean;
}

export interface MapData {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  villagers: readonly MapVillager[];
  selected: string | null;
}

const WIDTH = 760;
const HEIGHT = 560;
// Tight enough that the east-side landmarks (lighthouse, boatyard, pier)
// stay apart, wide enough that the whole village and the player fit.
const SCALE = 4.6;
const CENTER_X = -4;
// Centred on the southern half of the village: with the harbour at the
// middle of the sheet, the spawn and the southern path fell under the
// title cartouche.
const CENTER_Z = 14;
const PARCHMENT = '#f6ecd6';
const INK = '#3b2f25';
const INK_2 = '#6b5a48';
const SEA = '#2f8f9d';
const SEA_LIGHT = '#7ec9c4';
const PATH = '#c9a36b';
const GRASS = '#c7d8a3';

function toMap(x: number, z: number): { x: number; y: number } {
  return {
    x: WIDTH / 2 + (x - CENTER_X) * SCALE,
    y: HEIGHT / 2 + (z - CENTER_Z) * SCALE,
  };
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function circleBox(x: number, y: number, radius: number): Box {
  return { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 };
}

function polyline(context: CanvasRenderingContext2D, points: readonly { x: number; z: number }[], width: number, color: string, dash: number[] = []): void {
  context.save();
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.setLineDash(dash);
  context.beginPath();
  points.forEach((point, index) => {
    const mapped = toMap(point.x, point.z);
    if (index === 0) context.moveTo(mapped.x, mapped.y);
    else context.lineTo(mapped.x, mapped.y);
  });
  context.stroke();
  context.restore();
}

export class MapModal {
  readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly footer: HTMLElement;
  private readonly closeButton: HTMLButtonElement;
  private open = false;
  private data: MapData | null = null;
  private readonly onSelect: (id: string) => void;
  /** Everything already drawn, in canvas coordinates, that labels avoid. */
  private readonly occupied: Box[] = [];
  /** Where each villager's badge actually landed, for click hit-testing. */
  private readonly markerPositions = new Map<string, { x: number; y: number }>();

  constructor(onSelect: (id: string) => void) {
    this.onSelect = onSelect;
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="modal map-modal" role="dialog" aria-label="Village map">
        <header class="modal-header">
          <div>
            <h2>Village map</h2>
            <p>Click a villager to point the compass their way</p>
          </div>
          <button class="modal-close" type="button" aria-label="Close the map">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </header>
        <div class="map-frame"><canvas class="map-canvas" width="${WIDTH}" height="${HEIGHT}" aria-label="Illustrated map of Solhavn"></canvas></div>
        <footer class="map-footer"><span class="map-legend"><i class="map-key map-key-player"></i>You</span><span class="map-legend"><i class="map-key map-key-villager"></i>Villager</span><span class="map-legend"><i class="map-key map-key-stamp"></i>Stamped</span><span class="map-target"></span></footer>
      </div>
    `;
    document.body.appendChild(this.root);
    const canvas = this.root.querySelector('canvas');
    const footer = this.root.querySelector<HTMLElement>('.map-target');
    const closeButton = this.root.querySelector<HTMLButtonElement>('.modal-close');
    if (!canvas || !footer || !closeButton) throw new Error('Map modal markup is incomplete');
    this.canvas = canvas;
    this.footer = footer;
    this.closeButton = closeButton;
    this.closeButton.addEventListener('click', () => this.close());
    this.root.addEventListener('pointerdown', (event) => {
      if (event.target === this.root) this.close();
    });
    this.canvas.addEventListener('click', (event) => this.handleClick(event));
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(data: MapData): void {
    this.data = data;
    this.open = true;
    this.root.hidden = false;
    this.draw();
  }

  update(data: MapData): void {
    this.data = data;
    if (this.open) this.draw();
  }

  close(): void {
    this.open = false;
    this.root.hidden = true;
  }

  private handleClick(event: MouseEvent): void {
    if (!this.data) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
    let best: { id: string; distance: number } | null = null;
    for (const villager of this.data.villagers) {
      const spot = VILLAGER_SPOTS.find((entry) => entry.id === villager.id);
      if (!spot) continue;
      const marker = this.markerPositions.get(villager.id) ?? toMap(spot.x, spot.z);
      const distance = Math.hypot(marker.x - x, marker.y - y);
      if (distance < 18 && (!best || distance < best.distance)) best = { id: villager.id, distance };
    }
    if (best) this.onSelect(best.id);
  }

  private draw(): void {
    const data = this.data;
    const context = this.canvas.getContext('2d');
    if (!data || !context) return;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    this.occupied.length = 0;
    this.markerPositions.clear();

    // Reserve the fixed chrome and the player dot before any label is
    // placed, so no label ends up underneath them.
    this.occupied.push({ x: 245, y: HEIGHT - 62, width: 270, height: 40 });
    this.occupied.push(circleBox(WIDTH - 52, 54, 26));
    const player = toMap(data.playerX, data.playerZ);
    this.occupied.push(circleBox(player.x, player.y, 11));

    // Parchment paper with a soft vignette.
    const paper = context.createRadialGradient(WIDTH / 2, HEIGHT / 2, 80, WIDTH / 2, HEIGHT / 2, 460);
    paper.addColorStop(0, '#fbf3e2');
    paper.addColorStop(1, PARCHMENT);
    context.fillStyle = paper;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    // Land wash: a gentle green over everything above the shore.
    context.fillStyle = GRASS;
    context.globalAlpha = 0.35;
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.globalAlpha = 1;

    this.drawWater(context);
    this.drawStreamAndPond(context);
    this.drawPaths(context);
    this.drawBuildings(context);
    this.drawTrees(context);
    this.drawWaypoints(context, data);
    this.drawPlayer(context, data);
    this.drawChrome(context);
    this.footer.textContent = data.selected
      ? `Compass → ${VILLAGER_SPOTS.find((spot) => spot.id === data.selected)?.name ?? ''}`
      : 'No waypoint chosen';
  }

  private drawWater(context: CanvasRenderingContext2D): void {
    // The fjord fills everything north of the winding shoreline.
    const gradient = context.createLinearGradient(0, 0, 0, toMap(0, -10).y);
    gradient.addColorStop(0, SEA);
    gradient.addColorStop(1, SEA_LIGHT);
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(WIDTH, 0);
    // Sample the shoreline across the whole canvas, not just the playable
    // bounds: the water edge must meet the frame or it leaves land wedges.
    const samples = 60;
    const worldXAt = (px: number): number => CENTER_X + (px - WIDTH / 2) / SCALE;
    for (let i = samples; i >= 0; i -= 1) {
      const x = worldXAt((WIDTH * i) / samples);
      const mapped = toMap(x, shoreZAt(x));
      context.lineTo(mapped.x, mapped.y);
    }
    context.closePath();
    context.fill();

    // Foam line along the shore.
    context.strokeStyle = 'rgba(246,236,214,0.8)';
    context.lineWidth = 3;
    context.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const x = worldXAt((WIDTH * i) / samples);
      const mapped = toMap(x, shoreZAt(x) + 0.6);
      if (i === 0) context.moveTo(mapped.x, mapped.y);
      else context.lineTo(mapped.x, mapped.y);
    }
    context.stroke();

    // Little wave strokes.
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 1.5;
    const rng = createRng(77);
    for (let i = 0; i < 26; i += 1) {
      const x = range(rng, 20, WIDTH - 20);
      const y = range(rng, 20, toMap(0, -14).y);
      context.beginPath();
      context.moveTo(x - 7, y);
      context.quadraticCurveTo(x, y - 4, x + 7, y);
      context.stroke();
    }

    // Pier.
    const pierA = toMap(PIER.minX, PIER.maxZ);
    const pierB = toMap(PIER.maxX, PIER.minZ);
    context.fillStyle = '#8a5a3b';
    context.fillRect(pierA.x, pierB.y, pierB.x - pierA.x, pierA.y - pierB.y);
    context.fillStyle = '#b98a5e';
    context.fillRect(pierA.x + 2, pierB.y + 2, pierB.x - pierA.x - 4, pierA.y - pierB.y - 4);

    context.fillStyle = 'rgba(246,236,214,0.9)';
    context.font = "italic 15px Georgia, 'Iowan Old Style', serif";
    context.textAlign = 'center';
    context.fillText('the fjord', WIDTH / 2, 34);
  }

  private drawStreamAndPond(context: CanvasRenderingContext2D): void {
    polyline(context, STREAM_POINTS, 7, SEA_LIGHT);
    polyline(context, STREAM_POINTS, 3, SEA);
    const pond = toMap(POND.x, POND.z);
    context.fillStyle = SEA;
    context.beginPath();
    context.ellipse(pond.x, pond.y, POND.radius * SCALE * 0.8, POND.radius * SCALE * 0.62, 0.2, 0, Math.PI * 2);
    context.fill();
    // Bridge.
    const bridge = toMap(BRIDGE.x, BRIDGE.z);
    context.strokeStyle = '#6b452d';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(bridge.x - BRIDGE.halfWidth * SCALE, bridge.y);
    context.lineTo(bridge.x + BRIDGE.halfWidth * SCALE, bridge.y);
    context.stroke();
  }

  private drawPaths(context: CanvasRenderingContext2D): void {
    polyline(context, MAIN_PATH, 9, 'rgba(138,90,59,0.25)');
    polyline(context, MAIN_PATH, 6, PATH);
    for (const side of SIDE_PATHS) {
      polyline(context, side, 7, 'rgba(138,90,59,0.22)');
      polyline(context, side, 4.5, PATH);
    }
  }

  private drawBuildings(context: CanvasRenderingContext2D): void {
    const drawBuilding = (x: number, z: number, w: number, d: number, color: string, rotation = 0): void => {
      const mapped = toMap(x, z);
      context.save();
      context.translate(mapped.x, mapped.y);
      context.rotate(rotation);
      context.fillStyle = color;
      context.strokeStyle = 'rgba(59,47,37,0.55)';
      context.lineWidth = 1.5;
      context.fillRect((-w * SCALE) / 2, (-d * SCALE) / 2, w * SCALE, d * SCALE);
      context.strokeRect((-w * SCALE) / 2, (-d * SCALE) / 2, w * SCALE, d * SCALE);
      this.occupied.push({
        x: mapped.x - (w * SCALE) / 2,
        y: mapped.y - (d * SCALE) / 2,
        width: w * SCALE,
        height: d * SCALE,
      });
      // Roof ridge.
      context.strokeStyle = 'rgba(255,250,240,0.6)';
      context.beginPath();
      context.moveTo((-w * SCALE) / 2, 0);
      context.lineTo((w * SCALE) / 2, 0);
      context.stroke();
      context.restore();
    };
    for (const rorbu of RORBUS) {
      drawBuilding(rorbu.x, rorbu.z, rorbu.width, rorbu.depth, rorbu.color === 'red' ? '#b23a2e' : rorbu.color === 'ochre' ? '#d29a3a' : '#8fa77f', rorbu.rotationY);
    }
    drawBuilding(BAKERY.x, BAKERY.z, BAKERY.width, BAKERY.depth, '#e0a83a', BAKERY.rotationY);
    for (const shed of BOATYARD_SHEDS) drawBuilding(shed.x, shed.z, shed.width, shed.depth, '#8a5a3b', shed.rotationY);

    // Lighthouse: a striped tower circle with a light beam.
    const lighthouse = toMap(LIGHTHOUSE.x, LIGHTHOUSE.z);
    context.save();
    context.translate(lighthouse.x, lighthouse.y);
    context.fillStyle = 'rgba(224,168,58,0.18)';
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, 34, -0.5, 0.5);
    context.closePath();
    context.fill();
    context.fillStyle = '#b23a2e';
    context.strokeStyle = '#6b452d';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(0, 0, 7, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.fillStyle = '#fffaf0';
    context.beginPath();
    context.arc(0, 0, 7, Math.PI, Math.PI * 1.5);
    context.fill();
    context.restore();
    this.occupied.push(circleBox(lighthouse.x, lighthouse.y, 11));

    const label = (text: string, x: number, z: number, prefer: 'above' | 'below' | 'left' | 'right' = 'above'): void => {
      const mapped = toMap(x, z);
      context.font = "italic 12px Georgia, 'Iowan Old Style', serif";
      const width = context.measureText(text).width;
      const height = 14;
      const above = { x: 0, y: -(height / 2 + 9) };
      const below = { x: 0, y: height / 2 + 9 };
      const left = { x: -(width / 2 + 13), y: 0 };
      const right = { x: width / 2 + 13, y: 0 };
      const orders = {
        above: [above, below, right, left],
        below: [below, above, right, left],
        left: [left, right, above, below],
        right: [right, left, above, below],
      };
      const box = this.findFreeBox(mapped.x, mapped.y, width, height, orders[prefer]);
      this.occupied.push(box);
      context.fillStyle = INK_2;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(text, box.x + width / 2, box.y + height / 2 + 0.5);
    };
    label('Lighthouse', LIGHTHOUSE.x, LIGHTHOUSE.z, 'above');
    label('Harbor Bakery', BAKERY.x, BAKERY.z, 'below');
    label('Boatyard', 27, 1.5, 'right');
    label('Main Pier', (PIER.minX + PIER.maxX) / 2, (PIER.minZ + PIER.maxZ) / 2, 'right');
    label('Meadow Garden', -36, 16, 'below');
  }

  /**
   * The first box around an anchor that covers nothing already drawn, trying
   * the preferred offsets first and then widening rings, still in canvas
   * coordinates. Falls back to the anchor when the whole area is crowded.
   */
  private findFreeBox(
    anchorX: number,
    anchorY: number,
    width: number,
    height: number,
    offsets: { x: number; y: number }[],
  ): Box {
    const fits = (box: Box): boolean => !this.occupied.some((other) => overlaps(box, other));
    const at = (x: number, y: number): Box => ({ x: x - width / 2, y: y - height / 2, width, height });
    for (const offset of offsets) {
      const box = at(anchorX + offset.x, anchorY + offset.y);
      if (fits(box)) return box;
    }
    for (const radius of [24, 34, 46, 60]) {
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 12) * Math.PI * 2;
        const box = at(anchorX + Math.cos(angle) * radius, anchorY + Math.sin(angle) * radius);
        if (fits(box)) return box;
      }
    }
    return at(anchorX, anchorY);
  }

  private drawTrees(context: CanvasRenderingContext2D): void {
    const rng = createRng(1234);
    context.fillStyle = 'rgba(95,127,74,0.7)';
    for (let i = 0; i < 90; i += 1) {
      const x = range(rng, WORLD_BOUNDS.minX + 4, WORLD_BOUNDS.maxX - 4);
      const z = range(rng, -2, WORLD_BOUNDS.maxZ - 4);
      if (z < shoreZAt(x) + 1) continue;
      const mapped = toMap(x, z);
      context.beginPath();
      context.moveTo(mapped.x, mapped.y - 4);
      context.lineTo(mapped.x + 2.6, mapped.y + 2);
      context.lineTo(mapped.x - 2.6, mapped.y + 2);
      context.closePath();
      context.fill();
    }
  }

  private drawWaypoints(context: CanvasRenderingContext2D, data: MapData): void {
    // Every candidate box is kept in canvas coordinates. A marker that would
    // cover a landmark (or another marker) is nudged outward and joined to
    // its real spot by a short leader, and its label then avoids both.
    for (const villager of data.villagers) {
      const spot = VILLAGER_SPOTS.find((entry) => entry.id === villager.id);
      if (!spot) continue;
      const mapped = toMap(spot.x, spot.z);
      const selected = data.selected === villager.id;
      const markerRadius = selected ? 15 : 10;
      const markerBox = this.findFreeBox(mapped.x, mapped.y, markerRadius * 2, markerRadius * 2, [
        { x: 0, y: 0 },
        { x: 0, y: -18 },
        { x: 18, y: 0 },
        { x: -18, y: 0 },
        { x: 18, y: -18 },
        { x: -18, y: -18 },
        { x: 18, y: 18 },
        { x: -18, y: 18 },
        { x: 0, y: 18 },
      ]);
      const mx = markerBox.x + markerRadius;
      const my = markerBox.y + markerRadius;
      this.markerPositions.set(villager.id, { x: mx, y: my });
      this.occupied.push(markerBox);

      if (Math.abs(mx - mapped.x) > 1 || Math.abs(my - mapped.y) > 1) {
        context.save();
        context.strokeStyle = 'rgba(138,90,59,0.6)';
        context.lineWidth = 1.2;
        context.setLineDash([2, 2]);
        context.beginPath();
        context.moveTo(mapped.x, mapped.y);
        context.lineTo(mx, my);
        context.stroke();
        context.restore();
        context.fillStyle = '#8a5a3b';
        context.beginPath();
        context.arc(mapped.x, mapped.y, 2, 0, Math.PI * 2);
        context.fill();
      }

      if (selected) {
        context.strokeStyle = '#c8553d';
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(mx, my, markerRadius, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = villager.stamped ? '#e0a83a' : '#fffaf0';
      context.strokeStyle = '#8a5a3b';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(mx, my, 10, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = villager.stamped ? '#3b2f25' : '#c8553d';
      context.font = "600 12px Georgia, 'Iowan Old Style', serif";
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(villager.name.slice(0, 1), mx, my + 0.5);

      context.font = "600 11.5px system-ui, -apple-system, 'Segoe UI', sans-serif";
      const width = context.measureText(villager.name).width + 10;
      const height = 16;
      const free = this.findFreeBox(mx, my, width, height, [
        { x: 0, y: 13 + height / 2 },
        { x: 0, y: -(13 + height / 2) },
        { x: 13 + width / 2, y: 0 },
        { x: -(13 + width / 2), y: 0 },
      ]);
      this.occupied.push(free);
      context.fillStyle = 'rgba(246,236,214,0.92)';
      context.strokeStyle = 'rgba(138,90,59,0.55)';
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(free.x, free.y, width, height, 6);
      context.fill();
      context.stroke();
      context.fillStyle = INK;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(villager.name, free.x + width / 2, free.y + height / 2 + 0.5);
    }
  }

  private drawPlayer(context: CanvasRenderingContext2D, data: MapData): void {
    const mapped = toMap(data.playerX, data.playerZ);
    context.save();
    context.translate(mapped.x, mapped.y);
    context.rotate(-data.playerYaw);
    context.fillStyle = 'rgba(200,85,61,0.18)';
    context.beginPath();
    context.arc(0, 0, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c8553d';
    context.strokeStyle = '#fffaf0';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, -5);
    context.lineTo(3.5, 4);
    context.lineTo(0, 1.5);
    context.lineTo(-3.5, 4);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  private drawChrome(context: CanvasRenderingContext2D): void {
    // Corner frame.
    context.strokeStyle = 'rgba(59,47,37,0.35)';
    context.lineWidth = 2;
    context.strokeRect(10, 10, WIDTH - 20, HEIGHT - 20);
    context.strokeStyle = 'rgba(59,47,37,0.18)';
    context.lineWidth = 1;
    context.strokeRect(16, 16, WIDTH - 32, HEIGHT - 32);

    // Title cartouche.
    context.fillStyle = 'rgba(246,236,214,0.92)';
    context.strokeStyle = 'rgba(59,47,37,0.4)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(245, HEIGHT - 62, 270, 40, 10);
    context.fill();
    context.stroke();
    context.fillStyle = INK;
    context.font = "600 20px Georgia, 'Iowan Old Style', 'Palatino Linotype', serif";
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('Solhavn', WIDTH / 2, HEIGHT - 42);

    // Compass rose, top right.
    const cx = WIDTH - 52;
    const cy = 54;
    context.save();
    context.translate(cx, cy);
    context.strokeStyle = 'rgba(59,47,37,0.5)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(0, 0, 18, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#c8553d';
    context.beginPath();
    context.moveTo(0, -16);
    context.lineTo(4, 0);
    context.lineTo(0, 16);
    context.lineTo(-4, 0);
    context.closePath();
    context.fill();
    context.fillStyle = INK;
    context.font = "600 10px system-ui, sans-serif";
    context.textAlign = 'center';
    context.fillText('N', 0, -22);
    context.restore();
  }
}
