import React, { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Play } from 'lucide-react';
import { tourGuideLayout } from './tour-guide-policy';

export function TourGuide({
  target,
  night,
  onDismiss,
  onStart,
}: {
  target: React.RefObject<HTMLButtonElement | null>;
  night: boolean;
  onDismiss: () => void;
  onStart: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{
    button: { left: number; top: number; width: number; height: number };
    tip: ReturnType<typeof tourGuideLayout>;
  } | null>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    const button = target.current;
    if (!node || !button || typeof node.showModal !== 'function') return;
    const measure = () => {
      const { left, top, width, height } = button.getBoundingClientRect();
      const rect = { left, top, width, height };
      setPosition({
        button: rect,
        tip: tourGuideLayout(rect, { width: window.innerWidth, height: window.innerHeight }),
      });
    };
    measure();
    node.showModal();
    action.current?.focus({ preventScroll: true });
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(button);
    if (button.parentElement) observer?.observe(button.parentElement);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      if (node.open) node.close();
    };
  }, [target]);

  return (
    <dialog
      ref={dialog}
      className={'tour-guide-dialog' + (night ? ' night' : '')}
      aria-labelledby="tour-guide-title"
      aria-describedby="tour-guide-description"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <button
        type="button"
        ref={action}
        autoFocus
        className="tour-button tour-guide-button"
        style={position?.button}
        aria-label="Tour pela cidade"
        onClick={onStart}
      >
        <Play size={16} aria-hidden="true" />
        <span>Tour pela cidade</span>
      </button>
      {position && (
        <>
          <span
            className="tour-guide-arrow"
            aria-hidden="true"
            style={{ left: position.tip.arrowX, top: position.tip.arrowY }}
          >
            {position.tip.above ? <ArrowDown size={23} /> : <ArrowUp size={23} />}
          </span>
          <div
            className="tour-guide-tip"
            style={{
              left: position.tip.left,
              top: position.tip.top,
              bottom: position.tip.bottom,
              width: position.tip.width,
              maxHeight: position.tip.maxHeight,
            }}
          >
            <h2 id="tour-guide-title">Explore a cidade</h2>
            <p id="tour-guide-description">
              Use o botão destacado para conhecer as empresas de Marcelândia em um tour.
            </p>
            <button type="button" className="tour-guide-skip" onClick={onDismiss}>
              Agora não
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
