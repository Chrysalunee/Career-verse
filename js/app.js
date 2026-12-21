import { render } from './ui.js';
import { ensureSimulationState, createCharacter as saveCharacter, dailyActivity as doDailyActivity, talkToNpc as doTalkNpc, buyLifeItem as doBuyLifeItem } from './simulation.js';
import { mountWorld3D } from './world3d/scene.js';
import { clamp, createState, loadGame, saveGame, acceptanceChance, evaluateTask, salaryFor, canPromote, xpToNextLevel, formatMoney } from './engine.js';

const app = document.querySelector('#app');
let state = ensureSimulationState(loadGame());
let disposeWorld = null;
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
  [professions, companies] = await Promise.all([
    Promise.all(professionIds.map(id => readJson(`./data/professions/${id}.json`))),
    Promise.all(companyIds.map(id => readJson(`./data/companies/${id}.json`)))
  ]);
  if (!professions.some(item => item.id === state.professionId)) state.professionId = null;
  if (!companies.some(item => item.id === state.companyId)) state.companyId = null;
  if (state.employed && (!state.professionId || !state.companyId)) state.employed = false;
  if (screen === 'task' && !task) screen = state.employed ? 'work' : 'home';
  start();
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
    screen, state, professions, companies,
    profession: getProfession(), company: getCompany(), task,
    callbacks: {
      chooseProfession, chooseCompany, apply, answerInterview, acceptOffer, negotiate,
      backToJobs, backToHome, beginDay, answerTask, answerEvent, rest, study,
      showHistory, quit, promote, goBack
    }
  });
}
function navigate(nextScreen) { if(screen==='world'&&nextScreen!=='world'&&disposeWorld){disposeWorld();disposeWorld=null;} screen = nextScreen; persist(); start(); }
function openCharacter(){navigate('character');}
function createCharacter(data){saveCharacter(state,data);state.simMessage='Karakter berhasil dibuat. Selamat datang di Career-Verse!';navigate('home');}
function dailyActivity(id){const result=doDailyActivity(state,id);state.simMessage=result.message;persist();start();}
function talkNpc(id,choice){const result=doTalkNpc(state,id,choice);state.simMessage=result.message;persist();start();}
function buyLifeItem(id){const result=doBuyLifeItem(state,id);state.simMessage=result.message;persist();start();}
function openDaily(){navigate('daily');}
function openSkills(){navigate('skills');}
function trainSkill(mode){const cost=mode==='course'?100000:0;if(state.money<cost){state.simMessage='Saldo belum cukup untuk kursus.';return start();}state.money-=cost;state.xp=(state.xp||0)+(mode==='course'?55:25);while(state.xp>=100&&state.skill<10){state.xp-=100;state.skill=Number(Math.min(10,state.skill+.2).toFixed(1));}state.simMessage=mode==='course'?'Kursus selesai: +55 XP.':'Latihan selesai: +25 XP.';persist();start();}
function openNpc(){navigate('npc');}
function openLife(){navigate('life');}
function openEconomy(){navigate('economy');}
async function openWorld(){
 navigate('world');
 requestAnimationFrame(async()=>{const target=document.querySelector('#careerverse-world3d-view');if(!target)return;try{disposeWorld=await mountWorld3D(target,id=>{const names={workplace:'Kantor Bersama',learning:'Akademi',mall:'Creative Mall',home:'Rumah'};const msg=document.querySelector('#world-message');if(msg)msg.textContent='Kamu memilih '+names[id]+'. Area '+names[id]+' siap dijelajahi.';state.worldLocation=id;persist();if(id==='workplace'&&state.employed)navigate('work');else if(id==='learning')navigate('daily');else if(id==='home')navigate('life');else if(id==='mall')navigate('npc');});}catch(error){target.innerHTML='<p class="notice">3D tidak dapat dimuat: '+String(error.message||error)+' . Periksa koneksi internet lalu coba lagi.</p>';}});}
function chooseProfession(id) {
  if (!professions.some(item => item.id === id)) return;
  state.professionId = id;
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
  state.day = 1;
  state.tasksDone = 0;
  state.history ||= [];
  state.history.push({ company: c.name, role: state.level, day: 1, note: 'Mulai onboarding dan masa percobaan' });
  state.onboarding = `Hari pertama di ${c.name}! Kenali tim dan sepakati target awal bersama ${c.boss}.`;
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
    ...source,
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
  state.tasksDone += 1;
  state.day += 1;
  state.lastResult = { title: task.title, score: result.score, feedback: option.feedback || 'Tugas selesai. Tinjau hasil dan tentukan langkah berikutnya.', info: getProfession()?.realWorld || '' };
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
loadData().catch(error => {
  app.innerHTML = `<section class="panel"><h1>Belum dapat memuat game</h1><p>${error.message}</p><p>Pastikan data tersedia di branch main, lalu muat ulang halaman.</p></section>`;
});
