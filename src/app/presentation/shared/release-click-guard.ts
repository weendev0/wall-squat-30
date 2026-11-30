/**
 * Stops the click a browser may send when a finger or mouse is lifted after a gesture,
 * such as a swipe or a long press, so that release never presses a button underneath.
 *
 * Only that one click is stopped: a mouse sends it straight after the release, in the
 * same moment, while an iPhone sends none after a drag. So the guard lasts until the
 * browser's next task; a real tap after it (like Share) always goes through.
 */
export class ReleaseClickGuard {
  private isGuarding = false;

  constructor(element: HTMLElement) {
    // The capture phase runs before the buttons inside the element see the click.
    element.addEventListener(
      'click',
      (event) => {
        if (this.isGuarding) {
          this.isGuarding = false;
          event.stopPropagation();
          event.preventDefault();
        }
      },
      true,
    );
  }

  /** Call when the gesture's finger is lifted. */
  guardRelease(): void {
    this.isGuarding = true;
    setTimeout(() => (this.isGuarding = false));
  }
}
