import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';

/**
 * Accessible, custom confirmation modal (replaces the native `confirm()`, which
 * cannot be styled, trapped, or made responsive).
 *
 * Accessibility contract:
 * - the panel is `role="dialog"` + `aria-modal="true"` + labelled/described by
 *   its title and message;
 * - focus moves into the dialog on open and is trapped inside it (Tab /
 *   Shift+Tab cycle within the dialog);
 * - `Escape` cancels, and clicking the backdrop cancels.
 *
 * The host element itself is the full-screen backdrop, so keyboard and backdrop
 * handling live in host bindings (TS) rather than on interactive `<div>`s in the
 * template — cleaner and free of a11y-lint pitfalls.
 *
 * It is a dumb component: it renders inputs and emits intent, owning no domain
 * logic. The parent decides what "confirm" actually does.
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
  host: {
    class: 'backdrop',
    '(keydown)': 'onKeydown($event)',
    '(click)': 'onOverlayClick($event)',
  },
})
export class ConfirmDialogComponent {
  readonly title = input<string>('Подтверждение');
  readonly message = input<string>('Вы уверены?');
  readonly confirmLabel = input<string>('Подтвердить');
  readonly cancelLabel = input<string>('Отмена');

  readonly confirm = output<void>();
  /** Named `cancelled` (not `cancel`) because `cancel` is a native DOM event. */
  readonly cancelled = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    // Move focus into the dialog once it exists, so keyboard users land inside
    // the modal instead of behind it.
    afterNextRender(() => this.focusFirst());
  }

  /** Cancel only when the click is on the backdrop itself, not the panel. */
  onOverlayClick(event: MouseEvent): void {
    if (event.target === this.host.nativeElement) {
      this.cancelled.emit();
    }
  }

  /** Escape always cancels; Tab is kept inside the dialog (focus trap). */
  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelled.emit();
      return;
    }
    if (event.key === 'Tab') {
      this.trapTab(event);
    }
  }

  private focusFirst(): void {
    this.focusable()[0]?.focus();
  }

  /** All tabbable controls currently inside the dialog. */
  private focusable(): HTMLElement[] {
    return Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    );
  }

  /**
   * Keeps Tab focus inside the dialog: wrap from last->first (Tab) and
   * first->last (Shift+Tab). This is the core of a focus trap.
   */
  private trapTab(event: KeyboardEvent): void {
    const items = this.focusable();
    if (items.length === 0) {
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
