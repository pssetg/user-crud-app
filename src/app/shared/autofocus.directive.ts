import { Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * Focuses the host element as soon as it is rendered.
 *
 * Used to satisfy the "autofocus the first field when entering edit mode"
 * requirement. A directive (rather than the native `autofocus` attribute) is
 * used because our form is inserted dynamically — native `autofocus` only fires
 * on initial page load, not when an element is later added to the DOM.
 *
 * `afterNextRender` runs once, in the browser only, after the element exists in
 * the DOM — the correct hook for imperative focus in a zoneless app.
 */
@Directive({
  selector: '[appAutofocus]',
})
export class AutofocusDirective {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterNextRender(() => this.host.nativeElement.focus());
  }
}
