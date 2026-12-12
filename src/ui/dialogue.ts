/**
 * The bottom-centre dialogue card: villager name and role, a short page
 * of text and the choices that drive quests and friendly chat. Kept
 * compact so the 3D characters stay visible above it.
 */

export interface DialogueChoice {
  label: string;
  tone?: 'primary' | 'ghost';
  onSelect: () => void;
}

export interface DialoguePage {
  speaker: string;
  role: string;
  text: string;
  choices?: DialogueChoice[];
}

export class DialogueUI {
  readonly root: HTMLDivElement;
  private readonly initials: HTMLElement;
  private readonly name: HTMLElement;
  private readonly role: HTMLElement;
  private readonly text: HTMLElement;
  private readonly choices: HTMLElement;
  private openPage: DialoguePage | null = null;

  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'dialogue';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-live', 'polite');
    this.root.innerHTML = `
      <header class="dialogue-header">
        <span class="dialogue-initials" aria-hidden="true">I</span>
        <span class="dialogue-who">
          <span class="dialogue-name">Ingrid</span>
          <span class="dialogue-role">Baker · Harbor Bakery</span>
        </span>
      </header>
      <p class="dialogue-text"></p>
      <div class="dialogue-choices"></div>
    `;
    document.body.appendChild(this.root);

    const query = <T extends HTMLElement>(selector: string): T => {
      const element = this.root.querySelector<T>(selector);
      if (!element) throw new Error(`Dialogue is missing ${selector}`);
      return element;
    };
    this.initials = query('.dialogue-initials');
    this.name = query('.dialogue-name');
    this.role = query('.dialogue-role');
    this.text = query('.dialogue-text');
    this.choices = query('.dialogue-choices');
  }

  get isOpen(): boolean {
    return this.openPage !== null;
  }

  get page(): DialoguePage | null {
    return this.openPage;
  }

  open(page: DialoguePage): void {
    this.openPage = page;
    this.root.hidden = false;
    this.initials.textContent = page.speaker.slice(0, 1).toUpperCase();
    this.name.textContent = page.speaker;
    this.role.textContent = page.role;
    this.text.textContent = page.text;
    this.choices.replaceChildren();

    const choices: DialogueChoice[] = page.choices?.length ? page.choices : [{ label: 'See you later', onSelect: () => this.close() }];
    for (const choice of choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `dialogue-choice${choice.tone === 'primary' ? ' is-primary' : ''}`;
      button.textContent = choice.label;
      button.addEventListener('click', () => {
        choice.onSelect();
      });
      this.choices.appendChild(button);
    }
  }

  close(): void {
    this.openPage = null;
    this.root.hidden = true;
    this.choices.replaceChildren();
  }
}
