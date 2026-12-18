import { mountWorldScene, loadWorldCatalog, getCompanyScene } from './stage5.js?v=20261218-1';
import { openCharacterCreator } from './character-creator.js?v=20261218-3';
import { applyWorldTask, applyCoffeeBreak, applySupervisorConversation, applyDailyActivity } from './gameplay.js?v=3';

const SAVE_KEY = 'career-verse-save';
let worldIsOpen = false;
let worldIsOpening = false;
const stage = document.createElement('div');
stage.id = 'careerverse-world3d-stage';
stage.style.display = 'none';

const readSave = () => {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  } catch {
    return {};
  }
};

const getCompanyMeta = async (companyId) => {
  if (!companyId) return null;
  try {
    const response = await fetch(`./data/companies/${companyId}.json`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
};

const getProfessionMeta = async (professionId) => {
  if (!professionId) return null;
  try {
    const response = await fetch(`./data/professions/${professionId}.json`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
};

async function openWorld() {
  if (worldIsOpen || worldIsOpening) return;
  worldIsOpening = true;
  try {
  let save = readSave();
  if (!save.character) {
    try { await openCharacterCreator(); }
    catch (error) { console.warn("Pratinjau karakter gagal dimuat:", error); }
    save = readSave();
  }
  const selectedCompany = await getCompanyMeta(save.companyId);
  const selectedProfession = await getProfessionMeta(save.professionId);
  const catalog = await loadWorldCatalog();
  const scene = getCompanyScene(selectedCompany || {}, catalog.workplaceMap, catalog.templates);
  const tasks = selectedProfession?.tasks || [];
  const currentTask = tasks.length ? tasks[(Number(save.tasksDone) || 0) % tasks.length] : null;

  stage.innerHTML = `
    <div class="world3d-shell">
      <div class="world3d-header">
        <div>
          <span class="eyebrow">Careerverse 3D</span>
          <h2>${'Dunia Career-Verse · Stage 5'}</h2>
          <button type="button" class="world3d-edit-character">✦ Kustomisasi Karakter</button>
        </div>
        <button type="button" class="world3d-close" aria-label="Tutup dunia 3D">Tutup</button>
      </div>
      <div class="world3d-view" id="world3d-view" aria-label="Pemandangan 3D tempat kerja"></div>
      <div class="world3d-meta">
        <p><strong>Profesi:</strong> ${selectedProfession?.name || 'Belum dipilih'}</p>
        <p><strong>Tempat kerja:</strong> ${'Kota kehidupan · Stage 5'}</p>
        <p><strong>Hari:</strong> ${Number(save.day) || 1} · <strong>Energi:</strong> ${Number(save.energy) || 0}% · <strong>Tugas selesai:</strong> ${Number(save.tasksDone) || 0}</p>
      </div>
      <div class="world3d-task-panel" id="world3d-task-panel" hidden></div>
    </div>
  `;

  stage.style.display = 'flex';
  document.body.classList.add('world3d-active');
  const host = document.getElementById('world3d-view');
  const onInteract = (target) => {
      if (target.id === 'work-desk') {
        const liveSave = readSave();
        const activeTask = tasks.length ? tasks[(Number(liveSave.tasksDone) || 0) % tasks.length] : null;
        showWorkTask(activeTask);
      } else if (target.id.startsWith('daily-')) showDailyActivity(target.id.slice(6));
      else if (target.id === 'npc-ratna') showNpcDialogue();
      else if (target.id === 'coffee-machine') makeCoffee();
  };
  let app;
  try {
    app = await mountWorldScene(host, {
    color: scene?.palette?.primary || '#6ec9a4',
    label: `${selectedCompany?.name || 'Kantor'} · ${selectedProfession?.name || 'Profesi'}`,
    task: currentTask,
    day: save.day,
    startMinutes: save.world?.clockMinutes || 9 * 60,
    totalGameMinutes: save.world?.totalGameMinutes || save.world?.clockMinutes || 9 * 60,
    calendarDay: save.world?.calendarDay || save.day || 1,
    character: save.character || null,
    isInteractionOpen: () => !stage.querySelector('#world3d-task-panel')?.hidden,
    onInteract,
    });
    worldIsOpen = true;
  } catch (error) {
    console.warn('Dunia 3D gagal dimuat:', error);
    showLightWorld(host, onInteract);
    worldIsOpen = true;
  }
  worldIsOpening = false;

  const editCharacter = stage.querySelector('.world3d-edit-character');
  if (editCharacter && !app) editCharacter.hidden = true;
  editCharacter?.addEventListener('click', async () => {
    if (worldIsOpening) return;
    const latest = readSave();
    const updatedCharacter = await openCharacterCreator(latest.character || null);
    if (!updatedCharacter) return;
    const updatedSave = readSave();
    updatedSave.character = updatedCharacter;
    persistWorldSave(updatedSave);
    if (app?.getGameClock) Object.assign(updatedSave.world ||= {}, app.getGameClock());
    persistWorldSave(updatedSave);
    app?.destroy();
    stage.style.display = 'none';
    document.body.classList.remove('world3d-active');
    worldIsOpen = false;
    openWorld();
  });
  const close = stage.querySelector('.world3d-close');
  close.addEventListener('click', () => {
    const latest = readSave(); latest.world ||= {};
    if (app?.getGameClock) Object.assign(latest.world, app.getGameClock());
    persistWorldSave(latest);
    app?.destroy();
    stage.style.display = 'none';
    document.body.classList.remove('world3d-active');
    worldIsOpen = false;
  });
  } catch (error) {
    stage.innerHTML = `<div class="world3d-shell"><div class="world3d-header"><h2>Career-Verse 3D</h2><button type="button" class="world3d-close">Tutup</button></div><div class="world3d-view" style="padding:2rem;color:white">Dunia 3D belum dapat dimuat: ${String(error.message || error)}. Coba muat ulang halaman.</div></div>`;
    stage.style.display = 'flex';
    document.body.classList.add('world3d-active');
    stage.querySelector('.world3d-close')?.addEventListener('click', () => { stage.style.display = 'none'; document.body.classList.remove('world3d-active'); worldIsOpening = false; });
    worldIsOpening = false;
  }

  function persistWorldSave(save) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage may be disabled */ }
    window.dispatchEvent(new CustomEvent('careerverse-refresh-career-state', { detail: save }));
  }


  function showDailyActivity(placeId) {
    const panel = stage.querySelector('#world3d-task-panel');
    if (!panel) return;
    const menus = {
      sleep: { title: 'Rumah · Tempat tidur', items: [['sleep','Tidur 8 jam']] },
      shower: { title: 'Rumah · Kamar mandi', items: [['shower','Mandi dan bersiap']] },
      cafe: { title: 'Kafe Senja · Istirahat', items: [['meal','Makan · Rp25.000']] },
      market: { title: 'Pasar Harian · Belanja', items: [['groceries','Belanja kebutuhan · Rp75.000']] },
      school: { title: 'Sekolah · Pengembangan diri', items: [['study','Belajar 1 jam']] },
      park: { title: 'Taman Kota · Waktu luang', items: [['relax','Bersantai 45 menit']] },
    };
    const menu = menus[placeId];
    if (!menu) return;
    const title = document.createElement('h3'); title.textContent = menu.title;
    const description = document.createElement('p'); description.textContent = 'Pilih aktivitas. Waktu, kebutuhan, dan uang akan diperbarui pada save yang sama.';
    panel.replaceChildren(title, description);
    const list = document.createElement('div'); list.className = 'world3d-task-options';
    menu.items.forEach(([id,label]) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'world3d-task-option'; button.textContent = label;
      button.addEventListener('click', () => {
        const current = readSave();
        const result = applyDailyActivity(current, id);
        if (!result.ok) {
          const feedback = document.createElement('p'); feedback.className = 'world3d-task-feedback'; feedback.textContent = result.message;
          panel.append(feedback); return;
        }
        persistWorldSave(current);
        window.dispatchEvent(new CustomEvent('careerverse-world-activity-complete', { detail: current }));
        const feedback = document.createElement('p'); feedback.className = 'world3d-task-feedback';
        feedback.textContent = result.message + (result.cost ? ' Uang tersisa: Rp' + Number(result.money).toLocaleString('id-ID') + '.' : '');
        const done = document.createElement('button'); done.type = 'button'; done.className = 'world3d-task-close'; done.textContent = 'Lanjutkan'; done.addEventListener('click', () => { panel.hidden = true; });
        panel.replaceChildren(title, feedback, done);
      });
      list.append(button);
    });
    const close = document.createElement('button'); close.type = 'button'; close.className = 'world3d-task-close'; close.textContent = 'Nanti'; close.addEventListener('click', () => { panel.hidden = true; });
    panel.append(list, close); panel.hidden = false;
  }

  function showNpcDialogue() {
    const panel = stage.querySelector('#world3d-task-panel');
    if (!panel) return;
    const latest = readSave();
    const title = document.createElement('h3'); title.textContent = 'Bu Ratna · Supervisor Kopi Kilat';
    const line = document.createElement('p');
    line.textContent = '“Selamat pagi! Bagaimana adaptasimu hari ini? Kalau ada kendala, ceritakan. Kita cari solusinya bersama.”';
    const choices = [
      { label: 'Sampaikan progres dan target hari ini', relation: 4, reputation: 2, stress: -2, reply: 'Bu Ratna mengapresiasi laporanmu yang jelas. “Bagus, kita samakan prioritasnya.”' },
      { label: 'Minta arahan untuk meningkatkan skill', relation: 5, reputation: 1, skill: 1, reply: 'Bu Ratna memberi beberapa tips praktis dan menawarkan sesi mentoring singkat.' },
      { label: 'Mengobrol santai sebentar', relation: 3, stress: -4, satisfaction: 2, reply: 'Suasana terasa lebih akrab. Kamu kembali bekerja dengan pikiran lebih ringan.' },
    ];
    panel.replaceChildren(title, line);
    const list = document.createElement('div'); list.className = 'world3d-task-options';
    choices.forEach(choice => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'world3d-task-option'; button.textContent = choice.label;
      button.addEventListener('click', () => {
        const current = readSave();
        applySupervisorConversation(current, choice);
        persistWorldSave(current);
        const response = document.createElement('p'); response.className = 'world3d-task-feedback'; response.textContent = choice.reply;
        const done = document.createElement('button'); done.type = 'button'; done.className = 'world3d-task-close'; done.textContent = 'Selesai'; done.addEventListener('click', () => { panel.hidden = true; });
        panel.replaceChildren(title, response, done);
      });
      list.append(button);
    });
    const closePanel = document.createElement('button'); closePanel.type = 'button'; closePanel.className = 'world3d-task-close'; closePanel.textContent = 'Nanti'; closePanel.addEventListener('click', () => { panel.hidden = true; });
    panel.append(list, closePanel); panel.hidden = false;
  }

  function makeCoffee() {
    const panel = stage.querySelector('#world3d-task-panel');
    if (!panel) return;
    const current = readSave();
    current.energy = current.needs?.energy ?? current.energy;
    applyCoffeeBreak(current);
    if (current.needs) current.needs.energy = current.energy;
    persistWorldSave(current);
    window.dispatchEvent(new CustomEvent('careerverse-world-activity-complete', { detail: current }));
    panel.replaceChildren();
    const title = document.createElement('h3'); title.textContent = 'Kopi siap!';
    const message = document.createElement('p'); message.textContent = 'Kamu menikmati secangkir kopi. Energi +12, stres -3.';
    const done = document.createElement('button'); done.type = 'button'; done.className = 'world3d-task-close'; done.textContent = 'Lanjutkan'; done.addEventListener('click', () => { panel.hidden = true; });
    panel.append(title, message, done); panel.hidden = false;
  }

  function showWorkTask(task) {
    const panel = stage.querySelector('#world3d-task-panel');
    if (!panel) return;
    if (!task?.options?.length) {
      panel.hidden = false;
      panel.innerHTML = '<p>Belum ada tugas untuk profesi ini.</p><button type="button" class="world3d-task-close">Tutup</button>';
      panel.querySelector('button').addEventListener('click', () => { panel.hidden = true; });
      return;
    }
    panel.replaceChildren();
    const title = document.createElement('h3'); title.textContent = task.title || 'Aktivitas kerja';
    const prompt = document.createElement('p'); prompt.textContent = task.prompt || 'Pilih tindakan terbaik untuk menyelesaikan pekerjaan.';
    const options = document.createElement('div'); options.className = 'world3d-task-options';
    task.options.forEach((option, index) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'world3d-task-option';
      button.textContent = option.label || `Pilihan ${index + 1}`;
      button.addEventListener('click', () => {
        const latest = readSave();
        const result = applyWorldTask(latest, task, index);
        if (!result.ok) return;
        latest.screen = 'work'; latest.pendingTask = null;
        latest.world ||= {}; latest.world.lastWorkAt = latest.world.clockMinutes || 9 * 60;
        persistWorldSave(latest);
        window.dispatchEvent(new CustomEvent('careerverse-world-task-complete', { detail: latest }));
        const feedback = document.createElement('p');
        feedback.className = 'world3d-task-feedback';
        feedback.textContent = `${result.score} poin — ${option.feedback || 'Aktivitas selesai.'}`;
        panel.replaceChildren(title, feedback);
        const done = document.createElement('button'); done.type = 'button'; done.className = 'world3d-task-close'; done.textContent = 'Lanjutkan';
        done.addEventListener('click', () => { panel.hidden = true; });
        panel.append(done);
      });
      options.append(button);
    });
    const closePanel = document.createElement('button'); closePanel.type = 'button'; closePanel.className = 'world3d-task-close'; closePanel.textContent = 'Nanti';
    closePanel.addEventListener('click', () => { panel.hidden = true; });
    panel.append(title, prompt, options, closePanel);
    panel.hidden = false;
  }
}

function showLightWorld(host, onInteract) {
  const buildings = [
    ['Rumah', [['Tidur', 'daily-sleep'], ['Mandi', 'daily-shower']]],
    ['Kantor', [['Kerjakan tugas profesi', 'work-desk'], ['Bicara dengan supervisor', 'npc-ratna'], ['Ambil kopi', 'coffee-machine']]],
    ['Kafe', [['Pesan makanan', 'daily-cafe']]],
    ['Pasar', [['Belanja di kasir', 'daily-market']]],
    ['Sekolah', [['Belajar', 'daily-school']]],
    ['Taman', [['Bersantai', 'daily-park']]],
  ];
  host.style.overflow = 'auto';
  const title = document.createElement('h3');
  const intro = document.createElement('p');
  const list = document.createElement('div');
  list.className = 'world3d-task-options';
  const content = document.createElement('section');
  content.style.padding = '1rem';
  content.append(title, intro, list);
  host.replaceChildren(content);

  function addButton(label, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'world3d-task-option';
    control.textContent = label;
    control.addEventListener('click', action);
    list.append(control);
  }

  function renderCity() {
    title.textContent = 'Kota Career-Verse · Mode ringan';
    intro.textContent = '3D tidak tersedia di browser ini. Pilih tempat untuk dikunjungi.';
    list.replaceChildren();
    for (const [name, actions] of buildings) {
      addButton(name === 'Taman' ? 'Kunjungi Taman' : 'Masuk ' + name, () => {
        title.textContent = name;
        intro.textContent = 'Pilih aktivitas.';
        list.replaceChildren();
        for (const [label, id] of actions) addButton(label, () => onInteract({ id }));
        addButton('Kembali ke kota', () => {
          document.querySelector('#world3d-task-panel').hidden = true;
          renderCity();
        });
        list.firstElementChild.focus();
      });
    }
    list.firstElementChild.focus();
  }

  renderCity();
}

const button = document.createElement('button');
button.type = 'button';
button.className = 'world3d-button';
button.textContent = '🌍 Dunia 3D';
button.setAttribute('aria-label', 'Buka dunia 3D');
button.addEventListener('click', openWorld);
button.hidden = true;
// The 3D world must never cover the public landing page on first visit.
// It becomes available only after the visitor explicitly enters the game.
window.addEventListener('careerverse-enter-game', () => {
  button.hidden = false;
  openWorld();
});
window.addEventListener('careerverse-world-task-complete', event => {
  // Keep the main career screen and the 3D interaction on the same save state.
  window.dispatchEvent(new CustomEvent('careerverse-refresh-career-state', { detail: event.detail }));
});

document.body.appendChild(stage);
document.body.appendChild(button);
