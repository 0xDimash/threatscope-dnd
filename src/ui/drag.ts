export interface DragOptions {
  data: string;
  onDrop(target: HTMLElement | null): void;
}

const MOVE_LIMIT = 5;

function dropTargetAt(x: number, y: number): HTMLElement | null {
  const found = document.elementFromPoint(x, y);
  return found instanceof HTMLElement ? found.closest<HTMLElement>('.drop-target') : null;
}

/** Pointer-event drag and drop: mouse, touch and pen. A plain click still reaches the element. */
export function makeDraggable(el: HTMLElement, opts: DragOptions): void {
  el.classList.add('draggable');

  el.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const rect = el.getBoundingClientRect();
    const grabX = startX - rect.left;
    const grabY = startY - rect.top;
    let moved = false;
    let ghost: HTMLElement | null = null;
    let highlighted: HTMLElement | null = null;

    const highlight = (target: HTMLElement | null): void => {
      if (highlighted === target) return;
      highlighted?.classList.remove('drag-over');
      highlighted = target;
      highlighted?.classList.add('drag-over');
    };

    const observer = new MutationObserver(() => {
      if (!el.isConnected) cleanup();
    });

    function cleanup(): void {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', cleanup);
      observer.disconnect();
      highlight(null);
      ghost?.remove();
      ghost = null;
      el.classList.remove('dragging');
    }

    function onMove(move: PointerEvent): void {
      if (!el.isConnected) {
        cleanup();
        return;
      }

      const dx = move.clientX - startX;
      const dy = move.clientY - startY;
      if (!moved && Math.hypot(dx, dy) <= MOVE_LIMIT) return;

      if (!moved) {
        moved = true;
        el.classList.add('dragging');
        ghost = el.cloneNode(true) as HTMLElement;
        ghost.classList.add('drag-ghost');
        ghost.classList.remove('dragging', 'selected', 'drag-over');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        document.body.appendChild(ghost);
      }

      if (ghost) {
        ghost.style.left = `${move.clientX - grabX}px`;
        ghost.style.top = `${move.clientY - grabY}px`;
      }
      highlight(dropTargetAt(move.clientX, move.clientY));
    }

    function onUp(up: PointerEvent): void {
      if (!moved) {
        cleanup();
        return;
      }

      const target = dropTargetAt(up.clientX, up.clientY);
      cleanup();

      // A drag must not also count as a click on the source.
      const swallow = (click: MouseEvent): void => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener('click', swallow, true);
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 350);

      opts.onDrop(target);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', cleanup);
    observer.observe(document.documentElement, { childList: true, subtree: true });

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // The element can disappear between pointerdown and capture.
    }
  });
}
