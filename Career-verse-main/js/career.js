// Career discovery and transition rules derived from the existing profession catalogue.
const normalize = value => String(value || '').trim().toLocaleLowerCase('id-ID');
export function careerRequirements(profession) {
  return {
    hardSkills: (profession?.hardSkills || []).map(name => ({ name, level: 2 })),
    softSkills: (profession?.softSkills || []).map(name => ({ name, level: 2 })),
    entryLevel: profession?.careerLadder?.[0] || 'Entry Level',
    path: Array.isArray(profession?.careerLadder) ? [...profession.careerLadder] : [],
  };
}
export function calculateCareerFit(profile = [], profession = {}) {
  const required = [...(profession.hardSkills || []), ...(profession.softSkills || [])];
  if (!required.length) return { score: 0, matched: [], missing: [], total: 0 };
  const available = new Map((Array.isArray(profile) ? profile : []).map(skill => [normalize(skill.name), Number(skill.level) || 1]));
  const matched = [], missing = [];
  for (const name of required) {
    const level = available.get(normalize(name));
    if (level && level >= 2) matched.push({ name, level });
    else missing.push({ name, currentLevel: level || 0, targetLevel: 2 });
  }
  return { score: Math.round(matched.length / required.length * 100), matched, missing, total: required.length };
}
export function recommendCareers(profile = [], professions = [], currentProfessionId = null) {
  return professions
    .filter(profession => profession.id !== currentProfessionId)
    .map(profession => ({ profession, fit: calculateCareerFit(profile, profession), requirements: careerRequirements(profession) }))
    .sort((a, b) => b.fit.score - a.fit.score || String(a.profession.name).localeCompare(String(b.profession.name), 'id'));
}
export function careerPath(profession) {
  const path = careerRequirements(profession).path;
  return path.map((title, index) => ({ title, step: index + 1, type: index === 0 ? 'entry' : index === path.length - 1 ? 'leadership' : 'progression' }));
}
export function canSwitchCareer(state) {
  return Boolean(state && !state.pendingTask && !['task'].includes(state.screen));
}
export function switchCareerState(state, profession, skills) {
  if (!profession || !profession.id) return { ...state };
  const history = Array.isArray(state.history) ? [...state.history] : [];
  if (state.professionId) history.push({ company: state.companyName || 'Perjalanan sebelumnya', role: state.level || 'Karier sebelumnya', day: state.day || 1, note: 'Transisi karier; progres karakter dan riwayat dipertahankan.' });
  return { ...state, professionId: profession.id, companyId: null, companyName: null, employed: false, offer: false, salary: 0, offeredSalary: 0, level: profession.careerLadder?.[0] || 'Entry Level', skills, history, pendingTask: null, careerTransitionMessage: `Kamu sekarang menjelajahi jalur karier ${profession.name}. Skill umum, reputasi, tabungan, dan riwayat tetap dipertahankan.` };
}
