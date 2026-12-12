/**
 * Keyboard, mouse and touch input. Touch gets a virtual joystick in the
 * bottom-left corner and drag-to-look everywhere else.
 */

export interface InputFrame {
  moveX: number;
  moveY: number;
  jog: boolean;
  lookX: number;
  lookY: number;
  zoom: number;
  interact: boolean;
  /** Space, a second way to strike in the fishing minigame. */
  strike: boolean;
  /** Number keys 1-3 pressed this frame, for the signal lanterns. */
  digits: number[];
  map: boolean;
  journal: boolean;
  pause: boolean;
}

const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export class Input {
  private readonly keys = new Set<string>();
  private readonly pressed = new Set<string>();
  private lookPointer: number | null = null;
  private lastPointer = { x: 0, y: 0 };
  private lookX = 0;
  private lookY = 0;
  private zoom = 0;
  private touchMove = { x: 0, y: 0 };
  private touchJog = false;
  private joystickPointer: number | null = null;
  private joystickCenter = { x: 0, y: 0 };
  private readonly joystick: HTMLDivElement | null = null;
  private readonly joystickKnob: HTMLDivElement | null = null;
  private readonly interactButton: HTMLButtonElement | null = null;
  private readonly disposers: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.bind(window, 'keydown', (event) => {
      const key = event as KeyboardEvent;
      if (MOVE_KEYS.has(key.code) || key.code === 'Space') event.preventDefault();
      if (!key.repeat) this.pressed.add(key.code);
      this.keys.add(key.code);
    });
    this.bind(window, 'keyup', (event) => {
      this.keys.delete((event as KeyboardEvent).code);
    });
    this.bind(window, 'blur', () => {
      this.keys.clear();
    });

    this.bind(canvas, 'pointerdown', (event) => {
      const pointer = event as PointerEvent;
      if (pointer.pointerType === 'mouse' && pointer.button !== 0) return;
      if (this.lookPointer !== null) return;
      this.lookPointer = pointer.pointerId;
      this.lastPointer = { x: pointer.clientX, y: pointer.clientY };
      canvas.setPointerCapture(pointer.pointerId);
    });
    this.bind(canvas, 'pointermove', (event) => {
      const pointer = event as PointerEvent;
      if (pointer.pointerId !== this.lookPointer) return;
      this.lookX += pointer.clientX - this.lastPointer.x;
      this.lookY += pointer.clientY - this.lastPointer.y;
      this.lastPointer = { x: pointer.clientX, y: pointer.clientY };
    });
    const endLook = (event: Event): void => {
      const pointer = event as PointerEvent;
      if (pointer.pointerId === this.lookPointer) this.lookPointer = null;
    };
    this.bind(canvas, 'pointerup', endLook);
    this.bind(canvas, 'pointercancel', endLook);
    this.bind(canvas, 'wheel', (event) => {
      event.preventDefault();
      this.zoom += (event as WheelEvent).deltaY;
    });

    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    if (coarse) {
      const controls = document.createElement('div');
      controls.className = 'touch-controls';
      const joystick = document.createElement('div');
      joystick.className = 'joystick';
      const knob = document.createElement('div');
      knob.className = 'joystick-knob';
      joystick.appendChild(knob);
      const interact = document.createElement('button');
      interact.className = 'interact-button';
      interact.type = 'button';
      interact.textContent = 'Interact';
      interact.setAttribute('aria-label', 'Interact');
      controls.append(joystick, interact);
      document.body.appendChild(controls);
      this.joystick = joystick;
      this.joystickKnob = knob;
      this.interactButton = interact;
      this.bindJoystick();
    }
  }

  private bind(target: EventTarget, type: string, handler: (event: Event) => void): void {
    target.addEventListener(type, handler, { passive: false });
    this.disposers.push(() => target.removeEventListener(type, handler));
  }

  private bindJoystick(): void {
    const joystick = this.joystick;
    if (!joystick) return;

    const updateFromPointer = (event: PointerEvent): void => {
      const radius = 42;
      const dx = event.clientX - this.joystickCenter.x;
      const dy = event.clientY - this.joystickCenter.y;
      const length = Math.hypot(dx, dy);
      const scale = length > radius ? radius / length : 1;
      const x = dx * scale;
      const y = dy * scale;
      if (this.joystickKnob) this.joystickKnob.style.transform = `translate(${x}px, ${y}px)`;
      this.touchMove = { x: x / radius, y: -y / radius };
      this.touchJog = length / radius > 0.85;
    };

    const release = (event: PointerEvent): void => {
      if (event.pointerId !== this.joystickPointer) return;
      this.joystickPointer = null;
      this.touchMove = { x: 0, y: 0 };
      this.touchJog = false;
      if (this.joystickKnob) this.joystickKnob.style.transform = 'translate(0, 0)';
    };

    joystick.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      const rect = joystick.getBoundingClientRect();
      this.joystickCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      this.joystickPointer = event.pointerId;
      joystick.setPointerCapture(event.pointerId);
      updateFromPointer(event);
    });
    joystick.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.joystickPointer) return;
      updateFromPointer(event);
    });
    joystick.addEventListener('pointerup', release);
    joystick.addEventListener('pointercancel', release);

    this.interactButton?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.pressed.add('KeyE');
    });
  }

  consume(): InputFrame {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const keyboardX = (right ? 1 : 0) - (left ? 1 : 0);
    const keyboardY = (up ? 1 : 0) - (down ? 1 : 0);

    const frame: InputFrame = {
      moveX: Math.max(-1, Math.min(1, keyboardX + this.touchMove.x)),
      moveY: Math.max(-1, Math.min(1, keyboardY + this.touchMove.y)),
      jog: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchJog,
      lookX: this.lookX,
      lookY: this.lookY,
      zoom: this.zoom,
      interact: this.takePressed('KeyE'),
      strike: this.takePressed('Space'),
      digits: [1, 2, 3].filter((digit) => this.takePressed(`Digit${digit}`) || this.takePressed(`Numpad${digit}`)),
      map: this.takePressed('KeyM'),
      journal: this.takePressed('KeyJ'),
      pause: this.takePressed('Escape'),
    };
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 0;
    this.pressed.clear();
    return frame;
  }

  private takePressed(code: string): boolean {
    return this.pressed.has(code);
  }

  dispose(): void {
    for (const dispose of this.disposers) dispose();
    this.disposers.length = 0;
    this.joystick?.parentElement?.remove();
  }
}
