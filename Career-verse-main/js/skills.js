// Centralized skill progression shared by learning and workplace activities.
export const SKILL_XP_BASE = 100;
export const SKILL_LEVEL_CAP = 10;
export function normalizeSkillName(value) { return String(value || '').trim().replace(/\s+/g, ' '); }
export function createSkillProfile(profession = {}) {
  const hard = (profession.hardSkills || []).map((name, index) => ({ id: `hard-${index + 1}`, name: normalizeSkillName(name), category: 'hard', level: 1, xp: 0 }));
  const soft = (profession.softSkills || []).map((name, index) => ({ id: `soft-${index + 1}`, name: normalizeSkillName(name), category: 'soft', level: 1, xp: 0 }));
  return [...hard, ...soft];
}
export function xpRequired(level) { return SKILL_XP_BASE + Math.max(0, Number(level || 1) - 1) * 40; }
export function awardSkillXp(profile, skillId, amount) {
  const skills = Array.isArray(profile) ? profile.map(skill => ({ ...skill })) : [];
  const skill = skills.find(item => item.id === skillId);
  if (!skill) return { skills, gained: 0, levelsGained: 0 };
  if (skill.level >= SKILL_LEVEL_CAP) { skill.xp = 0; return { skills, gained: 0, levelsGained: 0 }; }
  let gained = Math.max(0, Math.round(Number(amount) || 0));
  skill.xp += gained;
  let levelsGained = 0;
  while (skill.level < SKILL_LEVEL_CAP && skill.xp >= xpRequired(skill.level)) {
    skill.xp -= xpRequired(skill.level);
    skill.level += 1;
    levelsGained += 1;
  }
  if (skill.level >= SKILL_LEVEL_CAP) skill.xp = 0;
  return { skills, gained, levelsGained };
}
export function completeLearningActivity(profile, skillId, activity = 'practice') {
  const xp = activity === 'course' ? 55 : activity === 'project' ? 45 : 25;
  return awardSkillXp(profile, skillId, xp);
}
export function skillProgress(skill) {
  const level = Math.max(1, Number(skill?.level) || 1);
  const required = xpRequired(level);
  return { level, xp: Math.max(0, Number(skill?.xp) || 0), required, percent: Math.min(100, Math.round((Math.max(0, Number(skill?.xp) || 0) / required) * 100)) };
}
export function skillReadiness(profile, required = []) {
  if (!required.length) return 100;
  const skills = Array.isArray(profile) ? profile : [];
  const scores = required.map(item => {
    const found = skills.find(skill => skill.name.toLowerCase() === String(item.name || item).toLowerCase());
    return found ? Math.min(1, found.level / Math.max(1, Number(item.level) || 1)) : 0;
  });
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length * 100);
}
