import { render } from './ui.js';
import { createSkillProfile, awardSkillXp, completeLearningActivity } from './skills.js';
import { recommendCareers, switchCareerState, canSwitchCareer } from './career.js';
import { createAssignment, createWorkProject, recordAssignment, interactWithDepartment } from './workplace.js';
import { initGameMusic } from './game-music.js?v=20261218-1';
import { clamp, createState, loadGame, saveGame, acceptanceChance, evaluateTask, salaryFor, canPromote, xpToNextLevel, formatMoney } from './engine.js';

const app = document.querySelector('#app');
initGameMusic();
let state = loadGame();
window.addEventListener('careerverse-refresh-career-state', event => {
  if (!event.detail || typeof event.detail !== 'object') return;
  state = { ...state, ...event.detail };
  task = null;
  screen = 'work';
  persist();
  start();
});
let professions = [];
let companies = [];
let screen = state.screen || 'home';
// Simpan tugas aktif dalam save supaya refresh tidak menghasilkan layar tugas kosong.
let task = state.pendingTask || null;

const professionIds = ['digital-marketer', 'programmer', 'guru', 'perawat', 'chef', 'data-analyst', 'uiux-designer', 'content-creator'];
const companyIds = ['kopi-kilat', 'nusa-global', 'kreasi-bersama', 'kodeku-labs', 'sma-nusa-bangsa', 'rs-harapan-sehat', 'klinik-sehat-bersama', 'restoran-rasa-nusantara', 'bistro-senja', 'piksel-nusantara', 'garda-nusantara'];

async function readJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Tidak bisa memuat ${path} (HTTP ${response.status})`);
  return response.json();
}
async function loadData() {
  // Restore the supplied project save only on a fresh browser profile. Existing local progress always wins.
  try {
    if (!localStorage.getItem('career-verse-save')) {
      const bundledSave = await fetch('./saves/career-verse-save.json');
      if (bundledSave.ok) {
        const restored = await bundledSave.json();
        if (restored && typeof restored === 'object' && !Array.isArray(restored)) {
          state = { ...createState(), ...restored };
          localStorage.setItem('career-verse-save', JSON.stringify(state));
          screen = state.screen || 'home';
          task = state.pendingTask || null;
        }
      }
    }
  } catch { /* keep the normal new-game state if the bundled save is unavailable */ }
  [professions, companies] = await Promise.all([
    Promise.all(professionIds.map(id => readJson(`./data/professions/${id}.json`))),
    Promise.all(companyIds.map(id => readJson(`./data/companies/${id}.json`)))
  ]);
  if (!professions.some(item => item.id === state.professionId)) state.professionId = null;
  const activeProfession = professions.find(item => item.id === state.professionId);
  if (activeProfession && (!Array.isArray(state.skills) || !state.skills.length)) state.skills = createSkillProfile(activeProfession);
  if (!companies.some(item => item.id === state.companyId)) state.companyId = null;
  if (state.employed && (!state.professionId || !state.companyId)) state.employed = false;
  if (screen === 'task' && !task) screen = state.employed ? 'work' : 'home';
  start();
  window.dispatchEvent(new Event('careerverse-app-ready'));
}
function getProfession() { return professions.find(item => item.id === state.professionId) || null; }
function getCompany() { return companies.find(item => item.id === state.companyId) || null; }
function persist() {
  state.screen = screen;
  state.pendingTask = task;
  const saved = saveGame(state);
  const status = document.querySelector('#save-status');
  if (status) status.textContent = saved ? '✓ Progres tersimpan otomatis' : 'Penyimpanan lokal tidak tersedia';
}
function start() {
  if (!professions.length) return;
  if (state.employed && screen === 'home') screen = 'work';
  render(app, {
    screen, state, professions, companies, recommendations: recommendCareers(state.skills || [], professions, state.professionId),
    profession: getProfession(), company: getCompany(), task,
    callbacks: {
      chooseProfession, chooseCompany, apply, answerInterview, acceptOffer, negotiate, learnSkill, openCareerDiscovery, switchCareer, departmentAction,
      backToJobs, backToHome, beginDay, answerTask, answerEvent, rest, study,
      showHistory, quit, promote, goBack
    }
  });
}
function navigate(nextScreen) { screen = nextScreen; persist(); start(); }
function openCareerDiscovery() { navigate('career'); }
function switchCareer(id) {
  const profession = professions.find(item => item.id === id);
  if (!profession || !canSwitchCareer({ ...state, screen, pendingTask: task })) return;
  state = switchCareerState({ ...state, screen, pendingTask: task, companyName: getCompany()?.name }, profession, createSkillProfile(profession));
  task = null;
  navigate('jobs');
}
function chooseProfession(id) {
  if (!professions.some(item => item.id === id)) return;
  state.professionId = id;
  state.skills = createSkillProfile(professions.find(item => item.id === id));
  state.companyId = null;
  navigate('jobs');
}
function chooseCompany(id) {
  const chosen = companies.find(item => item.id === id);
  if (!chosen || !chosen.roles.includes(state.professionId)) return;
  state.companyId = id;
  navigate('company');
}
function apply() {
  const p = getProfession(), c = getCompany();
  if (!p || !c) return;
  state.lastChance = acceptanceChance(state, c, p);
  state.offer = false;
  state.negotiation = '';
  navigate('interview');
}
function answerInterview(answer) {
  state.lastChance = clamp(state.lastChance + (answer === 'good' ? 12 : answer === 'neutral' ? 2 : -8), 5, 98);
  state.interviewFeedback = answer === 'good'
    ? 'Jawabanmu menjelaskan prioritas, komunikasi, dan hasil secara konkret.'
    : answer === 'neutral'
      ? 'Jawaban cukup baik; contoh nyata akan membuatnya lebih kuat.'
      : 'Menyepakati kapasitas secara jujur membantu menjaga ekspektasi kerja.';
  state.offer = Math.random() * 100 < state.lastChance;
  if (state.offer) {
    const c = getCompany();
    state.offeredSalary = Math.min(salaryFor(c.salary[0], 0, 1.03), c.salary[1]);
  }
  navigate('offer');
}
function acceptOffer() {
  const p = getProfession(), c = getCompany();
  if (!p || !c || !state.offer) return;
  state.employed = true;
  state.salary = state.offeredSalary;
  state.level = p.careerLadder[0] || 'Junior';
  if (!Array.isArray(state.skills) || !state.skills.length) state.skills = createSkillProfile(p);
  state.day = 1;
  state.tasksDone = 0;
  state.history ||= [];
  state.history.push({ company: c.name, role: state.level, day: 1, note: 'Mulai onboarding dan masa percobaan' });
  state.onboarding = `Hari pertama di ${c.name}! Kenali tim dan sepakati target awal bersama ${c.boss}.`;
  state.activeProject = createWorkProject(p, c);
  state.assignmentLog ||= [];
  navigate('work');
}
function negotiate() {
  const c = getCompany();
  if (!c || !state.offer) return;
  const ask = Math.round(state.offeredSalary * 1.08 / 100000) * 100000;
  if (ask <= c.salary[1] && Math.random() < 0.65) {
    state.offeredSalary = ask;
    state.negotiation = 'Negosiasi berhasil. Pastikan rincian kompensasi dan tunjangan tertulis.';
  } else state.negotiation = 'Perusahaan belum dapat menyetujui angka tersebut; tawaran awal masih berlaku.';
  persist();
  start();
}
function beginDay() {
  const p = getProfession();
  if (!p?.tasks?.length || !state.employed) return;
  const source = p.tasks[state.tasksDone % p.tasks.length] || {};
  // Normalisasi mencegah tugas kosong jika data lama tidak memiliki seluruh properti.
  task = {
    ...createAssignment(source, p, state),
    title: source.title || 'Tugas harian',
    difficulty: Number.isFinite(source.difficulty) ? source.difficulty : 1,
    prompt: source.prompt || 'Tinjau kebutuhan pekerjaan, tentukan prioritas, dan komunikasikan rencanamu kepada tim.',
    options: Array.isArray(source.options) ? source.options : []
  };
  state.pendingTask = task;
  navigate('task');
}
function answerTask(index) {
  if (!task || !task.options[index]) return;
  const option = task.options[index];
  const result = evaluateTask(option.score, state);
  state.energy = clamp(state.energy + result.energy, 0, 100);
  state.stress = clamp(state.stress + result.stress, 0, 100);
  state.reputation = clamp(state.reputation + result.rep, 0, 100);
  state.internal = clamp(state.internal + result.internal, 0, 100);
  state.relationship = clamp(state.relationship + (result.score >= 75 ? 3 : 1), 0, 100);
  state.satisfaction = clamp(state.satisfaction + (result.score >= 70 ? 4 : -2), 0, 100);
  state.xp += result.xp;
  const skillProfile = Array.isArray(state.skills) && state.skills.length ? state.skills : createSkillProfile(getProfession());
  const hardSkill = skillProfile.find(item => item.category === 'hard');
  const softSkill = skillProfile.find(item => item.category === 'soft' && /komunikasi|kolaborasi|manajemen|pemecahan|analisis/i.test(item.name)) || skillProfile.find(item => item.category === 'soft');
  if (hardSkill) state.skills = awardSkillXp(skillProfile, hardSkill.id, Math.round(result.xp * 0.8)).skills;
  if (softSkill) state.skills = awardSkillXp(state.skills, softSkill.id, Math.round(result.xp * (result.score >= 80 ? 0.6 : 0.35))).skills;
  state.tasksDone += 1;
  state.day += 1;
  state.lastResult = { title: task.title, score: result.score, feedback: option.feedback || 'Tugas selesai. Tinjau hasil dan tentukan langkah berikutnya.', info: getProfession()?.realWorld || '' };
  const recorded = recordAssignment(state.activeProject, task, { score: result.score, day: state.day - 1 });
  state.activeProject = recorded.project;
  state.assignmentLog = [...(state.assignmentLog || []), recorded.log].slice(-30);
  task = null;
  state.pendingTask = null;
  while (state.xp >= xpToNextLevel(Math.floor(state.skill))) {
    state.xp -= xpToNextLevel(Math.floor(state.skill));
    state.skill = clamp(Number((state.skill + 0.2).toFixed(1)), 1, 10);
    if (!state.achievements.includes('skill-up')) state.achievements.push('skill-up');
  }
  state.payday = '';
  state.review = '';
  if (state.tasksDone % 5 === 0) {
    const livingCost = 350000;
    state.money += state.salary - livingCost;
    state.payday = `Gajian ${formatMoney(state.salary)}; biaya hidup ilustratif ${formatMoney(livingCost)}.`;
    state.review = result.score >= 70
      ? 'Review mingguan: kontribusimu konsisten. Sepakati prioritas selanjutnya.'
      : 'Review mingguan: pilih satu area untuk ditingkatkan dan minta masukan spesifik.';
  }
  const p = getProfession();
  state.event = state.tasksDone % 3 === 0 && p?.events?.length
    ? p.events[Math.floor(Math.random() * p.events.length)] : null;
  state.promotion = canPromote(state, p) ? p.careerLadder[p.careerLadder.indexOf(state.level) + 1] : null;
  if (!state.achievements.includes('first-task')) state.achievements.push('first-task');
  navigate('result');
}
function answerEvent(choice) {
  if (!state.event) return;
  if (choice === 'talk') {
    state.stress = clamp(state.stress - 5, 0, 100);
    state.internal = clamp(state.internal + 2, 0, 100);
    state.relationship = clamp(state.relationship + 3, 0, 100);
    state.eventOutcome = 'Kamu membahas kapasitas dan menyepakati prioritas bersama tim.';
  } else {
    state.stress = clamp(state.stress + 8, 0, 100);
    state.energy = clamp(state.energy - 8, 0, 100);
    state.eventOutcome = 'Kamu mengambil pekerjaan tambahan; rencanakan pemulihan setelahnya.';
  }
  state.event = null;
  persist();
  start();
}
function rest() {
  state.energy = clamp(state.energy + 22, 0, 100);
  state.stress = clamp(state.stress - 14, 0, 100);
  state.day += 1;
  state.eventOutcome = 'Hari ini digunakan untuk istirahat dan memulihkan energi.';
  navigate('work');
}
function study() {
  if (state.money < 250000) state.studyMessage = 'Saldo belum cukup untuk kursus Rp250.000.';
  else {
    state.money -= 250000;
    state.skill = clamp(Number((state.skill + 0.3).toFixed(1)), 1, 10);
    state.studyMessage = 'Kursus selesai; skill naik 0,3.';
  }
  navigate('work');
}
function learnSkill(skillId, activity = 'practice') {
  const p = getProfession();
  if (!p || !Array.isArray(state.skills)) return;
  const skill = state.skills.find(item => item.id === skillId);
  if (!skill || skill.level >= 10) return;
  const cost = activity === 'course' ? 250000 : 0;
  if (state.money < cost) { state.studyMessage = 'Saldo belum cukup untuk mengikuti kursus Rp250.000.'; persist(); start(); return; }
  state.money -= cost;
  const result = completeLearningActivity(state.skills, skillId, activity);
  state.skills = result.skills;
  state.studyMessage = result.levelsGained ? `${skill.name} naik ke level ${state.skills.find(item => item.id === skillId).level}!` : `${skill.name}: +${result.gained} XP melalui ${activity === 'course' ? 'kursus' : activity === 'project' ? 'proyek' : 'latihan'}.`;
  if (result.levelsGained && !state.achievements.includes('skill-up')) state.achievements.push('skill-up');
  persist(); start();
}
function departmentAction(department, action) {
  state = interactWithDepartment(state, department, action);
  persist(); start();
}
function showHistory() { navigate('history'); }
function quit() {
  if (state.employed) state.history.push({ company: getCompany()?.name || 'Tempat kerja', role: state.level, day: state.day, note: 'Mengundurkan diri dengan pemberitahuan.' });
  state.employed = false;
  state.offer = false;
  navigate(state.professionId ? 'jobs' : 'home');
}
function promote() {
  const p = getProfession();
  if (!state.promotion || !canPromote(state, p)) return;
  state.level = state.promotion;
  state.salary = Math.round(state.salary * 1.15);
  state.internal = 40;
  state.history.push({ company: getCompany()?.name || 'Tempat kerja', role: state.level, day: state.day, note: 'Promosi dan kenaikan gaji 15%' });
  state.promotion = null;
  if (!state.achievements.includes('promotion')) state.achievements.push('promotion');
  navigate('work');
}
function backToJobs() { navigate('jobs'); }
function backToHome() { state.professionId = null; state.companyId = null; navigate('home'); }
function goBack() {
  if (screen === 'jobs') return backToHome();
  if (screen === 'company') return backToJobs();
  if (screen === 'interview') return navigate('company');
  if (screen === 'offer') return navigate(state.offer ? 'interview' : 'jobs');
  if (screen === 'task') {
    // Kembali dari tugas membatalkan layar tugas saja, tidak menghabiskan hari.
    task = null; state.pendingTask = null;
    return navigate('work');
  }
  if (screen === 'result') return navigate('work');
  if (screen === 'history') return navigate(state.employed ? 'work' : 'jobs');
  return navigate(state.employed ? 'work' : state.professionId ? 'jobs' : 'home');
}

document.querySelector('#export-save')?.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = 'career-verse-save.json'; link.click();
  URL.revokeObjectURL(url);
});
document.querySelector('#import-save')?.addEventListener('change', async event => {
  try {
    const file = event.target.files[0];
    if (!file) return;
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid');
    state = { ...createState(), ...data };
    task = state.pendingTask || null;
    screen = state.screen || 'home';
    persist();
    start();
  } catch { alert('File save tidak valid.'); }
  event.target.value = '';
});
document.querySelector('#reset-game')?.addEventListener('click', () => {
  if (confirm('Hapus progres dan mulai ulang?')) {
    state = createState(); screen = 'home'; task = null; persist(); start();
  }
});
// Load the 3D layer exactly once. If the player entered before this import
// finished, replay the entry event so the world still opens reliably.
import('./world3d/app.js?v=20261218-3')
  .then(() => {
    window.dispatchEvent(new Event('careerverse-app-ready'));
    if (document.body.classList.contains('cv-playing')) {
      window.dispatchEvent(new Event('careerverse-enter-game'));
    }
  })
  .catch(error => {
    console.error('Career-Verse 3D failed to initialize:', error);
    const fallback = document.createElement('button');
    fallback.type = 'button';
    fallback.textContent = 'Dunia 3D belum tersedia — coba muat ulang';
    fallback.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;padding:12px 16px;background:#7b302c;color:white;border:0;border-radius:10px';
    fallback.title = String(error?.message || error);
    document.body.appendChild(fallback);
  });

loadData().catch(error => {
  app.innerHTML = `<section class="panel"><h1>Belum dapat memuat game</h1><p>${error.message}</p><p>Pastikan data tersedia di branch main, lalu muat ulang halaman.</p></section>`;
});
