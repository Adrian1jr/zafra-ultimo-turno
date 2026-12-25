import { accionesXbox } from './bindings.js';

const ICONS = Object.fromEntries(
  Object.entries(
    import.meta.glob('./icons/*.svg', { eager: true, query: '?raw', import: 'default' }),
  ).map(([path, markup]) => [path.match(/\/([^/]+)\.svg$/)[1], markup]),
);

export function renderIcon(kind) {
  const name = kind.toLowerCase();
  const slot = document.createElement('span');
  slot.className = 'pad-slot';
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

export function callouts(diagram) {
  const labels = diagram.querySelector('.xbox-actions');
  labels.replaceChildren();
  const actions = [];

  for (const [side, groups] of Object.entries(accionesXbox(import.meta.env.DEV))) {
    const column = document.createElement('div');
    column.className = 'xbox-column ' + side;
    labels.append(column);

    for (const bindings of groups) {
      const group = document.createElement('div');
      group.className = 'xbox-group';
      column.append(group);

      for (const [index, icon, action] of bindings) {
        const row = document.createElement('p');
        const text = document.createElement('span');
        text.className = 'pad-label';
        text.textContent = action;
        row.append(renderIcon(icon), text);
        group.append(row);
        actions.push({ index, row });
      }
    }
  }

  return (index, active) => {
    for (const { index: binding, row } of actions) {
      if (binding === index) row.classList.toggle('active', active);
    }
  };
}
