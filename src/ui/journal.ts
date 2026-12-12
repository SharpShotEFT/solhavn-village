/**
 * The village journal: five villager stamps and the cozy hidden
 * discoveries, with dashed "?" circles for everything still to find.
 */

import { QUEST_DEFINITIONS, questStatus, type QuestLog } from '../core/quests';
import { DISCOVERIES, VILLAGER_SPOTS } from '../world/layout';

const STAMP_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><path d="m24 12 3.1 6.4 7 1-5 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5-5 7-1L24 12Z" fill="currentColor"/></svg>`;
const SPARK_ICON = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4c1 5.4 2.6 7 8 8-5.4 1-7 2.6-8 8-1-5.4-2.6-7-8-8 5.4-1 7-2.6 8-8Z" fill="currentColor"/></svg>`;

export class JournalModal {
  readonly root: HTMLDivElement;
  private readonly stamps: HTMLElement;
  private readonly stampCount: HTMLElement;
  private readonly discoveries: HTMLElement;
  private readonly discoveryCount: HTMLElement;
  private readonly closeButton: HTMLButtonElement;
  private open = false;

  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="modal journal-modal" role="dialog" aria-label="Village journal">
        <header class="modal-header">
          <div>
            <h2>Journal</h2>
            <p>Stamps from the neighbours and quiet things found</p>
          </div>
          <button class="modal-close" type="button" aria-label="Close the journal">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </header>
        <section class="journal-section">
          <h3>Village stamps <span class="journal-tally"></span></h3>
          <div class="stamp-grid"></div>
        </section>
        <section class="journal-section">
          <h3>Discoveries <span class="discovery-tally"></span></h3>
          <ul class="discovery-list"></ul>
        </section>
      </div>
    `;
    document.body.appendChild(this.root);
    const query = <T extends HTMLElement>(selector: string): T => {
      const element = this.root.querySelector<T>(selector);
      if (!element) throw new Error(`Journal is missing ${selector}`);
      return element;
    };
    this.stamps = query('.stamp-grid');
    this.stampCount = query('.journal-tally');
    this.discoveries = query('.discovery-list');
    this.discoveryCount = query('.discovery-tally');
    this.closeButton = query('.modal-close');
    this.closeButton.addEventListener('click', () => this.close());
    this.root.addEventListener('pointerdown', (event) => {
      if (event.target === this.root) this.close();
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(quests: QuestLog, discovered: ReadonlySet<string>): void {
    this.open = true;
    this.root.hidden = false;
    this.render(quests, discovered);
  }

  update(quests: QuestLog, discovered: ReadonlySet<string>): void {
    if (this.open) this.render(quests, discovered);
  }

  close(): void {
    this.open = false;
    this.root.hidden = true;
  }

  private render(quests: QuestLog, discovered: ReadonlySet<string>): void {
    const stamped = VILLAGER_SPOTS.filter((villager) => questStatus(quests, villager.id) === 'complete');
    this.stampCount.textContent = `${stamped.length}/${VILLAGER_SPOTS.length}`;
    this.stamps.replaceChildren();
    for (const villager of VILLAGER_SPOTS) {
      const quest = QUEST_DEFINITIONS.find((definition) => definition.id === villager.id);
      const isStamped = questStatus(quests, villager.id) === 'complete';
      const card = document.createElement('article');
      card.className = `stamp-card${isStamped ? ' is-stamped' : ''}`;
      card.innerHTML = `
        <span class="stamp-mark">${isStamped ? STAMP_ICON : '<span class="stamp-question">?</span>'}</span>
        <span class="stamp-who">
          <span class="stamp-name">${villager.name}</span>
          <span class="stamp-role">${villager.role} · ${villager.landmark}</span>
          <span class="stamp-quest">${isStamped ? quest?.title ?? '' : 'A favour waiting'}</span>
        </span>
      `;
      this.stamps.appendChild(card);
    }

    const found = DISCOVERIES.filter((discovery) => discovered.has(discovery.id));
    this.discoveryCount.textContent = `${found.length}/${DISCOVERIES.length}`;
    this.discoveries.replaceChildren();
    for (const discovery of DISCOVERIES) {
      const isFound = discovered.has(discovery.id);
      const item = document.createElement('li');
      item.className = `discovery-card${isFound ? ' is-found' : ''}`;
      item.innerHTML = `
        <span class="discovery-mark">${isFound ? SPARK_ICON : '<span class="stamp-question">?</span>'}</span>
        <span class="discovery-who">
          <span class="discovery-name">${isFound ? discovery.name : 'Undiscovered'}</span>
          <span class="discovery-hint">${discovery.hint}</span>
        </span>
      `;
      this.discoveries.appendChild(item);
    }
  }
}
