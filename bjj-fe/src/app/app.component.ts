import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender, Component, computed, effect, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActiveSession, BELTS, Belt, hasSubmission, OUTCOMES, Outcome, remainingTime, Rest, Session,
} from './training-log';
import { TrainingLogStore } from './training-log.store';

type Screen = 'train' | 'history' | 'partners';

@Component({
  selector: 'app-root',
  imports: [DatePipe, FormsModule, NgTemplateOutlet],
  templateUrl: './app.component.html',
  host: { '(window:focus)': 'syncClock()', '(document:visibilitychange)': 'syncClock()' },
})
export class AppComponent {
  private readonly store = inject(TrainingLogStore);
  private readonly injector = inject(Injector);
  private readonly timerPanel = viewChild<ElementRef<HTMLElement>>('timerPanel');
  readonly log = this.store.log;
  readonly storageError = this.store.storageError;
  readonly active = computed(() => this.log().active);
  readonly rest = computed(() => this.active()?.rest ?? null);

  readonly belts = BELTS;
  readonly outcomes = OUTCOMES;
  readonly presets = [30, 60, 90, 120];
  readonly hasSubmission = hasSubmission;
  readonly screen = signal<Screen>('train');
  readonly partnerEditor = signal<string | null>(null);
  partnerName = '';
  partnerBelt: Belt | '' = '';

  private readonly now = signal(Date.now());
  readonly remaining = computed(() => {
    const rest = this.rest();
    return rest ? remainingTime(rest, this.now()) : 0;
  });
  readonly timerText = computed(() => {
    const seconds = Math.ceil(this.remaining() / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });

  constructor() {
    effect(onCleanup => {
      const deadline = this.rest()?.deadline;
      if (deadline == null) return;

      const tick = () => {
        const now = Date.now();
        this.now.set(now);
        if (now >= deadline) clearInterval(interval);
      };
      const interval = setInterval(tick, 200);
      tick();
      onCleanup(() => clearInterval(interval));
    });
  }

  syncClock(): void {
    this.now.set(Date.now());
  }

  navigate(screen: Screen): void {
    if (screen === this.screen()) return;
    this.partnerEditor.set(null);
    this.screen.set(screen);
    window.scrollTo(0, 0);
  }

  setBelt(belt: Belt | ''): void {
    this.store.update(log => ({
      ...log,
      belt,
      active: log.active && { ...log.active, session: { ...log.active.session, belt } },
    }));
  }

  setRestLength(restSeconds: number): void {
    this.store.update(log => ({ ...log, restSeconds }));
  }

  startSession(): void {
    this.store.update(log => log.active ? log : {
      ...log,
      active: {
        session: {
          startedAt: Date.now(), belt: log.belt, focus: log.upcomingFocus, nextFocus: '', rounds: [],
        },
        partnerId: '', outcome: '', submission: '', rest: null,
      },
    });
  }

  updateNotes(notes: Partial<Pick<Session, 'focus' | 'nextFocus'>>): void {
    this.updateActive(active => ({ ...active, session: { ...active.session, ...notes } }));
  }

  selectPartner(partnerId: string): void {
    this.updateActive(active => ({ ...active, partnerId }));
  }

  selectOutcome(outcome: Outcome | ''): void {
    this.updateActive(active => ({
      ...active, outcome, submission: hasSubmission(outcome) ? active.submission : '',
    }));
  }

  setSubmission(submission: string): void {
    this.updateActive(active => ({ ...active, submission }));
  }

  logRound(): void {
    const log = this.log();
    const active = log.active;
    const partner = log.partners.find(candidate => candidate.id === active?.partnerId);
    if (!active || !partner || (active.rest && remainingTime(active.rest, Date.now()) > 0)) return;

    const round = {
      partner, outcome: active.outcome,
      submission: hasSubmission(active.outcome) ? active.submission.trim() : '',
    };
    const duration = log.restSeconds * 1000;
    const now = Date.now();
    this.now.set(now);
    this.updateActive(current => ({
      ...current,
      session: { ...current.session, rounds: [...current.session.rounds, round] },
      outcome: '', submission: '',
      rest: { duration, deadline: now + duration, remaining: duration },
    }));
    afterNextRender(() => this.timerPanel()?.nativeElement.focus(), { injector: this.injector });
  }

  pauseRest(): void {
    const rest = this.rest();
    if (!rest || rest.deadline === null) return;
    this.setRest({ ...rest, deadline: null, remaining: remainingTime(rest, Date.now()) });
  }

  resumeRest(): void {
    const rest = this.rest();
    if (!rest || rest.deadline !== null || rest.remaining === 0) return;
    const now = Date.now();
    this.now.set(now);
    this.setRest({ ...rest, deadline: now + rest.remaining });
  }

  skipRest(): void {
    this.setRest(null);
  }

  finishSession(): void {
    const session = this.active()?.session;
    if (!session?.rounds.length) return;
    const savedSession = { ...session, focus: session.focus.trim(), nextFocus: session.nextFocus.trim() };
    this.store.update(log => ({
      ...log,
      active: null,
      upcomingFocus: savedSession.nextFocus,
      history: [savedSession, ...log.history],
    }));
    this.navigate('history');
  }

  discardEmptySession(): void {
    if (this.active()?.session.rounds.length === 0) {
      this.store.update(log => ({ ...log, active: null }));
      this.partnerEditor.set(null);
    }
  }

  editPartner(id = ''): void {
    const partner = this.log().partners.find(candidate => candidate.id === id);
    this.partnerName = partner?.name ?? '';
    this.partnerBelt = partner?.belt ?? '';
    this.partnerEditor.set(id);
  }

  savePartner(): void {
    const id = this.partnerEditor();
    const name = this.partnerName.trim();
    if (id === null || !name) return;
    const partner = { id: id || String(this.log().partners.length + 1), name, belt: this.partnerBelt };
    this.store.update(log => ({
      ...log,
      partners: id
        ? log.partners.map(candidate => candidate.id === id ? partner : candidate)
        : [...log.partners, partner],
      active: log.active && this.screen() === 'train'
        ? { ...log.active, partnerId: partner.id }
        : log.active,
    }));
    this.partnerEditor.set(null);
  }

  beltLabel(belt: Belt | ''): string {
    return this.belts.find(option => option.id === belt)?.label ?? 'Unknown';
  }

  outcomeLabel(outcome: Outcome | ''): string {
    return this.outcomes.find(option => option.id === outcome)?.label ?? 'No result logged';
  }

  private setRest(rest: Rest | null): void {
    this.updateActive(active => ({ ...active, rest }));
  }

  private updateActive(change: (active: ActiveSession) => ActiveSession): void {
    this.store.update(log => log.active ? { ...log, active: change(log.active) } : log);
  }
}
