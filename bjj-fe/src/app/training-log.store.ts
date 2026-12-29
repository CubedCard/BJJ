import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { emptyLog, TrainingLog } from './training-log';

export const STORAGE_KEY = 'grapple-log:v1';

@Injectable({ providedIn: 'root' })
export class TrainingLogStore {
  private readonly document = inject(DOCUMENT);
  private storage: Storage | null = null;
  private readonly state = signal(this.load());
  readonly log = this.state.asReadonly();
  private readonly persistenceError = signal(this.storage === null);
  readonly storageError = this.persistenceError.asReadonly();

  update(change: (log: TrainingLog) => TrainingLog): void {
    this.state.update(change);
    if (!this.storage) return;

    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
      this.persistenceError.set(false);
    } catch {
      this.persistenceError.set(true);
    }
  }

  private load(): TrainingLog {
    try {
      const storage = this.document.defaultView?.localStorage;
      if (storage) {
        const raw = storage.getItem(STORAGE_KEY);
        const log: TrainingLog = raw === null ? emptyLog() : JSON.parse(raw);
        if (log && Array.isArray(log.partners) && Array.isArray(log.history)) {
          this.storage = storage;
          return log;
        }
      }
    } catch {
      // Leave unreadable data untouched.
    }
    return emptyLog();
  }
}
