import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { STORAGE_KEY } from './training-log.store';

describe('Grapple Tracker', () => {
  let fixture: ComponentFixture<AppComponent>;
  let page: HTMLElement;

  async function openApp(): Promise<void> {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(AppComponent);
    page = fixture.nativeElement;
    await fixture.whenStable();
  }

  function button(text: string): HTMLButtonElement {
    const match = Array.from(page.querySelectorAll('button')).find(node => node.textContent?.trim() === text);
    if (!match) throw new Error(`Missing "${text}" button`);
    return match;
  }

  async function click(text: string): Promise<void> {
    button(text).click();
    await fixture.whenStable();
  }

  async function fill(selector: string, value: string): Promise<void> {
    const field = page.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector);
    if (!field) throw new Error(`Missing "${selector}" field`);
    field.value = value;
    field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    await fixture.whenStable();
  }

  async function addPartner(name: string, belt: string): Promise<void> {
    await click('+ Add partner');
    await fill('#partner-name', name);
    await fill('#partner-belt', belt);
    await click('Save partner');
  }

  function text(selector: string): string {
    const match = page.querySelector(selector);
    if (!match) throw new Error(`Missing "${selector}" element`);
    return match.textContent?.trim() ?? '';
  }

  beforeEach(async () => {
    localStorage.removeItem(STORAGE_KEY);
    await openApp();
  });

  afterEach(() => localStorage.removeItem(STORAGE_KEY));

  it('logs new and existing partners, saves a session, and carries next focus forward after reload', async () => {
    await fill('#my-belt', 'blue');
    await click('Partners');
    await addPartner('Sam', 'brown');
    await click('Train');
    await click('Start training');
    await fill('#focus', 'Half guard entries');
    await fill('#next-focus', 'Fight for the underhook');

    await addPartner(' Alex ', 'purple');
    await click('Got a submission');
    await fill('#submission', ' Triangle choke ');
    await click('Log round');
    expect(text('#round-title')).toBe('Round 2');
    await click('Skip rest');
    await fill('#round-partner', '1');
    await click('Losing');
    await click('Log round');
    await click('Finish');
    const dialog = page.querySelector<HTMLDialogElement>('dialog');
    expect(dialog?.open).toBeTrue();
    expect(text('h1')).toBe('Train');
    await click('Keep training');
    expect(dialog?.open).toBeFalse();
    expect(text('#round-title')).toBe('Round 3');
    expect(text('[role="status"]')).toBe('Resting');
    await click('Finish');
    await click('Finish session');

    expect(dialog?.open).toBeFalse();
    expect(text('h1')).toBe('History');
    expect(text('summary')).toContain('2 rounds');
    expect(text('summary')).toContain('Blue belt');
    expect(text('.history-entry')).toContain('Half guard entries');
    expect(text('.history-entry')).toContain('Fight for the underhook');
    expect(text('.rounds li:first-child')).toMatch(/Alex.*Purple belt.*Got a submission · Triangle choke/s);
    expect(text('.rounds li:last-child')).toMatch(/Sam.*Brown belt.*Losing/s);

    await openApp();
    expect(text('.note')).toBe('Fight for the underhook');
    await fill('#my-belt', 'purple');
    await click('Partners');
    page.querySelector<HTMLButtonElement>('[aria-label="Edit Alex"]')?.click();
    await fixture.whenStable();
    await fill('#partner-belt', 'brown');
    await click('Save partner');
    await click('History');
    expect(text('summary')).toContain('Blue belt');
    expect(text('.rounds li:first-child')).toContain('Purple belt');
    await click('Train');
    await click('Start training');
    expect(page.querySelector<HTMLTextAreaElement>('#focus')?.value).toBe('Fight for the underhook');
  });

  it('restarts the configured rest time when a round is logged during rest', async () => {
    let now = 1_800_000_000_000;
    spyOn(Date, 'now').and.callFake(() => now);
    await click('30s');
    await click('Start training');
    await addPartner('Sam', '');
    await click('Log round');

    now += 10_000;
    window.dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    expect(text('[role="timer"]')).toBe('0:20');
    expect(button('Log round').disabled).toBeFalse();
    await click('Log round');
    expect(text('#round-title')).toBe('Round 3');
    expect(text('[role="status"]')).toBe('Resting');
    expect(text('[role="timer"]')).toBe('0:30');

    now += 21_000;
    await openApp();
    expect(text('[role="timer"]')).toBe('0:09');
  });

  it('restores a paused timer and catches up to the deadline after reopening an active session', async () => {
    let now = 1_800_000_000_000;
    spyOn(Date, 'now').and.callFake(() => now);
    await click('30s');
    await click('Start training');
    await addPartner('Sam', '');
    await click('Log round');
    expect(text('[role="timer"]')).toBe('0:30');

    now += 10_000;
    await click('Pause');
    expect(text('[role="timer"]')).toBe('0:20');
    now += 60_000;
    await openApp();
    expect(text('[role="status"]')).toBe('Paused');
    expect(text('[role="timer"]')).toBe('0:20');
    await click('Resume');
    now += 21_000;
    await openApp();

    expect(text('[role="status"]')).toBe('Rest complete');
    expect(text('[role="timer"]')).toBe('0:00');
    expect(button('Log round').disabled).toBeFalse();
    await click('Log round');
    expect(text('#round-title')).toBe('Round 3');
  });

  it('does not create empty partners or save empty sessions', async () => {
    await click('Start training');
    expect(button('Finish').disabled).toBeTrue();
    expect(button('Log round').disabled).toBeTrue();
    await click('+ Add partner');
    await fill('#partner-name', '   ');
    expect(button('Save partner').disabled).toBeTrue();
    await click('Discard empty session');
    await click('History');
    expect(text('.empty h2')).toBe('No sessions yet');
    await click('Partners');
    expect(text('.panel')).toContain('Add a partner here');
  });
});
