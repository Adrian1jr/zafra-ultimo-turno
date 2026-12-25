import markup from './viewer.html?raw';
import './viewer.css';
import { callouts } from './callouts.js';
import { L3, LS_MOVE, RS_MOVE, LT, RT } from './bindings.js';

// Adaptado de e7d/gamepad-viewer 5635529 (MIT). Mando.lee entrega la misma muestra que usa el juego.
export function visor(root, onSelect = null) {
  root.innerHTML = markup;
  const highlight = callouts(root.closest('.diagram'), onSelect);
  const parts = [...root.querySelectorAll('[data-button]')];
  new ResizeObserver(([entry]) => {
    root.style.transform = 'scale(' + entry.contentRect.width / 750 + ')';
  }).observe(root.parentElement);
  const draw = pad => {
    for (const part of parts) {
      const index = +part.dataset.button;
      const button = pad?.buttons[index];
      let active = !!button?.pressed;
      if (index === LT || index === RT) {
        const value = Math.round((button?.value || 0) * 100);
        part.style.clipPath = 'inset(' + (100 - value) + '% 0 0)';
        active = value > 0;
      }
      let moving = false;
      if (part.classList.contains('stick')) {
        const axis = i => Math.abs(pad?.axes[i]) >= .05 ? pad.axes[i] : 0;
        const x = axis(part.dataset.axisX), y = axis(part.dataset.axisY);
        part.style.transform = `translate(${Math.round(x*25)}px,${Math.round(y*25)}px) rotateX(${-y*30}deg) rotateY(${x*30}deg)`;
        moving = !!(x || y);
        part.classList.toggle('moving', moving);
        highlight(index === L3 ? LS_MOVE : RS_MOVE, moving);
      }
      if (part.dataset.pressed !== String(active)) part.dataset.pressed = active;
      highlight(index, active);
    }
  };
  draw.refresh = highlight.refresh;
  draw.setListening = highlight.setListening;
  return draw;
}
