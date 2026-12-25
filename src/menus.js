import { visor } from './xbox/viewer.js';
import { renderIcon } from './xbox/callouts.js';
import { setLang, t, translateTree } from './i18n.js';
import license from './xbox/LICENSE.txt?raw';


const $ = id => document.getElementById(id);
const screens = { settings: ['general','audio','graphics'], controls: ['pc','pad','touch'] };
const yes = ['No','Sí'];
const percent = n => Math.round(n * 100) + '%';
const sensitivity = n => n.toFixed(2).replace('.', ',') + '×';
const options = {
  general: [
    ['lang','Idioma',['Español','English']],
    ['fov','Campo de visión',60,100,1,n => n + '°'],
    ['shake','Sacudida de cámara',0,1,.05,percent],
  ],
  audio: [['vol','Volumen general',0,1,.02,percent], ['clicks','Sonidos de menú',yes]],
  graphics: [['q','Calidad gráfica',['Bajos','Medios','Altos']], ['bri','Brillo',.6,1.8,.05,percent]],
  pc: [['sens','Sensibilidad del ratón',.2,3,.05,sensitivity], ['inv','Invertir eje Y',yes]],
  pad: [
    ['sensM','Sensibilidad',.3,2.5,.05,sensitivity], ['invM','Invertir eje Y',yes],
    ['deadL','Zona muerta · LS',0,.45,.01,percent], ['deadR','Zona muerta · RS',0,.45,.01,percent],
    ['ayuda','Ayuda para apuntar',yes], ['vibra','Vibración',yes],
  ],
};

function setting([key,label,min,max,step,format], opt, apply) {
  const row = document.createElement('div');
  row.className = 'setting';
  const choices = Array.isArray(min);
  const values = key === 'q' ? ['baja','media','alta'] : null;
  row.innerHTML = `<label for="opt-${key}">${label}</label><div class="adjust">
    <button tabindex="-1" aria-label="Reducir ${label}">‹</button>
    <input id="opt-${key}" data-opt="${key}" type="range">
    <output for="opt-${key}"></output>
    <button tabindex="-1" aria-label="Aumentar ${label}">›</button></div>`;
  const field = row.querySelector('input'), out = row.querySelector('output');
  Object.assign(field, choices ? {min:0,max:min.length-1,step:1} : {min,max,step});
  field.value = values ? values.indexOf(opt[key]) : opt[key];
  field.disabled = field.max === field.min;
  row.classList.toggle('choice', choices);
  function paint() {
    const n = +field.value;
    out.value = choices ? t(min[n]) : format(n);
    field.setAttribute('aria-valuetext', out.value);
    field.style.setProperty('--fill', ((n-field.min)/(field.max-field.min || 1))*100+'%');
  }
  field.oninput = () => {
    opt[key] = values ? values[field.value] : +field.value;
    if (key === 'lang') {
      opt.lang = opt.lang === 1 ? 1 : 0;
      setLang(opt.lang);
      translateTree(document.body);
      document.dispatchEvent(new CustomEvent('zafra:lang'));
    }
    paint();
    apply(key);
  };
  document.addEventListener('zafra:lang', paint);
  row.querySelectorAll('button').forEach((button,i) => {
    button.disabled = field.disabled;
    button.onclick = () => {
      field.focus();
      field.stepUp(i ? 1 : -1);
      field.dispatchEvent(new Event('input'));
    };
  });
  paint();
  return row;
}

export function menus({opt,apply,mando,snd}) {
  const panel = $('panel'), tabs = panel.querySelector('[role=tablist]');
  const draw = visor($('xbox'));
  panel.querySelectorAll('.tab-bump').forEach(el => {
    el.append(renderIcon(+el.dataset.shoulder < 0 ? 'LB' : 'RB'));
  });
  $('mit').textContent = license;
  for (const [id,items] of Object.entries(options)) {
    const group = document.createElement('div');
    group.className = 'settings';
    group.append(...items.map(item => setting(item,opt,apply)));
    $(id).append(group);
  }
  function select(id) {
    testing(false);
    for (const tab of tabs.children) {
      const selected = tab.dataset.page === id;
      tab.setAttribute('aria-selected', selected);
      tab.tabIndex = selected ? 0 : -1;
      $(tab.dataset.page).hidden = !selected;
      if (selected) tab.focus();
    }
    panel.scrollTop = 0;
  }
  function open(screen) {
    $('panel-title').textContent = t(screen === 'settings' ? 'Ajustes' : 'Controles');
    tabs.replaceChildren();
    for (const section of panel.querySelectorAll('section')) section.hidden = true;
    for (const id of screens[screen]) {
      const tab = document.createElement('button');
      tab.id = 'tab-' + id;
      tab.dataset.page = id;
      tab.textContent = t($(id).dataset.title);
      tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls',id);
      $(id).setAttribute('role','tabpanel');
      $(id).setAttribute('aria-labelledby',tab.id);
      tab.onclick = () => select(id);
      tabs.append(tab);
    }
    panel.showModal();
    select(screen === 'settings' ? 'general' : mando.elige()?.mapping === 'standard' ? 'pad' : 'pc');
  }
  for (const b of document.querySelectorAll('[data-screen]')) b.onclick = () => open(b.dataset.screen);
  for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => b.closest('dialog').close();
  $('connect').onclick = () => { testing(false); $('ayuda').showModal(); };
  const test = $('pad-test');
  function testing(on) {
    mando.probando = on;
    test.setAttribute('aria-pressed', on);
    test.textContent = on ? 'Suelta B para terminar' : 'Probar mando';
  }
  test.onclick = () => testing(!mando.probando);
  document.addEventListener('zafra:lang', () => {
    mando.pinta();
    test.textContent = t(mando.probando ? 'Suelta B para terminar' : 'Probar mando');
  });
  panel.addEventListener('close', () => testing(false));
  mando.visualiza = pad => {
    if (mando.probando && (!pad || $('pad').hidden)) {
      testing(false);
      $('tab-pad')?.focus();
    }
    if (panel.open && !$('pad').hidden) draw(pad);
  };
  const prompt = document.createElement('div');
  prompt.className = 'prompts';
  prompt.innerHTML = '<kbd class="bt" data-b="A">A</kbd> Confirmar <span><kbd class="bt" data-b="B">B</kbd> Volver</span>';
  for (const el of document.querySelectorAll('#s-menu,#s-pause,dialog')) el.append(prompt.cloneNode(true));
  // La misma navegación para teclado y mando. Los botones laterales cambian de categoría.
  mando.navega = (dialog,dx,dy,shoulder=0) => {
    const current = document.activeElement;
    if (dialog === panel && (shoulder || (dx && current.dataset.page))) {
      const list = [...tabs.children], i = list.findIndex(t => !t.tabIndex);
      select(list[(i+(shoulder || dx)+list.length)%list.length].dataset.page);
    } else if (current.matches('input') && dx) mando.ajusta(current,dx);
    else if (dialog.id === 'creditos' || dialog.id === 'ayuda') dialog.scrollTop += dy*100;
    else {
      const items = mando.opciones(dialog).filter(el => el.tabIndex >= 0);
      if (dialog === panel) items.push(items.shift());
      const next = items[items.indexOf(current)+(dy || dx)];
      next?.focus();
    }
  };
  addEventListener('keydown', e => {
    const dialog = document.activeElement.closest('dialog[open]') || document.querySelector('dialog[open]');
    const ui = document.body.dataset.ui;
    if (!dialog && ui !== 'pause' && ui !== 'menu') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!e.repeat) {
        if (mando.probando) testing(false);
        else if (dialog) dialog.close();
        else if (ui === 'pause') $('b-resume').click();
      }
      return;
    }
    if (!e.key.startsWith('Arrow') || e.defaultPrevented) return;
    const dx = +(e.key==='ArrowRight') - +(e.key==='ArrowLeft');
    const dy = +(e.key==='ArrowDown') - +(e.key==='ArrowUp');
    e.preventDefault();
    if (dialog) mando.navega(dialog,dx,dy);
    else {
      const s = $('s-'+ui);
      if (!s.contains(document.activeElement)) mando.enfoca(s,ui==='pause'?'#b-resume':'#b-play');
      else mando.mueve(s,document.activeElement,dx,dy);
    }
  });
  let last = 0;
  function tick(e) {
    if (!opt.clicks || !e.target.closest('button,input') || performance.now()-last < 75) return;
    if (snd.ctx?.state === 'running') snd.play('clic',null,{v:.18});
    last = performance.now();
  }
  document.addEventListener('focusin',tick);
  document.addEventListener('click',tick,true);
  return (id,question,action) => {
    $(id).onclick = () => {
      $('question').textContent = t(question);
      $('accept').onclick = () => { $('confirm').close(); action(); };
      $('confirm').showModal();
    };
  };
}
