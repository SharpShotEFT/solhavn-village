/**
 * Nearest-target interaction: villagers, quest props, the fishing spot,
 * discoveries and the meadow chimes all register here with a radius and
 * a label, and the HUD shows the prompt of the closest available one.
 */

export type InteractableKind =
  | 'villager'
  | 'pickup'
  | 'flowerbed'
  | 'fishing'
  | 'signal'
  | 'chime'
  | 'discovery'
  | 'bench';

export interface Interactable {
  id: string;
  kind: InteractableKind;
  /** Prompt verb, such as "Talk to Ingrid" or "Gather cloudberries". */
  label: string;
  x: number;
  z: number;
  /** Interaction range in metres. */
  radius: number;
  /** False while the target is hidden or already done. */
  available(): boolean;
  activate(): void;
}

export interface NearestTarget {
  target: Interactable;
  distance: number;
}

export class InteractionSystem {
  private readonly targets: Interactable[] = [];

  add(target: Interactable): void {
    this.targets.push(target);
  }

  remove(id: string): void {
    const index = this.targets.findIndex((target) => target.id === id);
    if (index >= 0) this.targets.splice(index, 1);
  }

  all(): readonly Interactable[] {
    return this.targets;
  }

  /** Closest available target inside its own radius, if any. */
  nearest(x: number, z: number): NearestTarget | null {
    let best: NearestTarget | null = null;
    for (const target of this.targets) {
      if (!target.available()) continue;
      const distance = Math.hypot(target.x - x, target.z - z);
      if (distance > target.radius) continue;
      if (!best || distance < best.distance) best = { target, distance };
    }
    return best;
  }
}
