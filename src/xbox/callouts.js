import { accionesXbox } from './bindings.js';
import { t } from '../i18n.js';

const ICONS = Object.fromEntries(
  Object.entries(
    import.meta.glob('./icons/*.svg', { eager: true, query: '?raw', import: 'default' }),
  ).map(([path, markup]) => [path.match(/\/([^/]+)\.svg$/)[1], markup]),
);

export function renderIcon(kind) {
  const slot = document.createElement('span');
  slot.className = 'pad-slot';
  if (!kind) {
    slot.classList.add('unbound');
    slot.textContent = '—';
    return slot;
  }
  const name = kind.toLowerCase();
  if (/^[abxy]$/.test(name)) {
    slot.classList.add('bt-icon');
    slot.dataset.b = kind;
  } else if (name.startsWith('dpad-')) {
    slot.classList.add('dpad-icon');
  }
  slot.innerHTML = ICONS[name] || '';
  const icon = slot.firstElementChild;
  if (icon) {
    icon.classList.add('pad-svg');
    icon.setAttribute('aria-hidden', 'true');
  }
  return slot;
}

export function callouts(diagram, onSelect = null) {
  const labels = diagram.querySelector('.xbox-actions');
  let actions = [];
  let listening = null;

  function build(customMap) {
    labels.replaceChildren();
    actions = [];
    for (const [side, groups] of Object.entries(accionesXbox(import.meta.env.DEV, customMap))) {
      const column = document.createElement('div');
      column.className = 'xbox-column ' + side;
      labels.append(column);

      for (const bindings of groups) {
        const group = document.createElement('div');
        group.className = 'xbox-group';
        column.append(group);

        for (const [index, icon, label, action] of bindings) {
          const isRemap = !!action;
          const row = document.createElement(isRemap ? 'button' : 'p');
          if (isRemap) {
            row.type = 'button';
            row.className = 'pad-row';
            row.dataset.action = action;
            row.onclick = () => onSelect?.(action);
          }
          const text = document.createElement('span');
          text.className = 'pad-label';
          text.textContent = t(listening === action ? 'Pulsa un botón…' : label);
          if (listening === action) row.classList.add('listening');
          row.append(renderIcon(icon), text);
          group.append(row);
          actions.push({ index, row, action, label });
        }
      }
    }
  }

  build(null);

  const highlight = (index, active) => {
    for (const { index: binding, row } of actions) {
      if (binding === index) row.classList.toggle('active', active);
    }
  };

  highlight.refresh = (customMap, nextListening = null) => {
    listening = nextListening;
    build(customMap);
  };

  highlight.setListening = action => {
    listening = action;
    for (const item of actions) {
      const isTarget = !!action && item.action === action;
      item.row.classList.toggle('listening', isTarget);
      const labelEl = item.row.querySelector('.pad-label');
      if (labelEl) labelEl.textContent = t(isTarget ? 'Pulsa un botón…' : item.label);
    }
  };

  return highlight;
}
