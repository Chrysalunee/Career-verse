// Workplace assignments, project progression, and safe department interactions.
export function createAssignment(source = {}, profession = {}, state = {}) {
  const task = { ...source };
  return {
    ...task,
    id: task.id || `assignment-${Number(state.tasksDone || 0) + 1}`,
    department: task.department || profession.department || 'Tim lintas fungsi',
    deliverable: task.deliverable || task.title || 'Hasil kerja harian',
    projectId: state.activeProject?.id || 'onboarding-project',
    status: 'in-progress',
  };
}
export function createWorkProject(profession = {}, company = {}) {
  return {
    id: `project-${profession.id || 'career'}`,
    name: profession.projectName || `Proyek awal · ${profession.name || 'Karier'}`,
    objective: profession.projectObjective || 'Menyelesaikan deliverable dengan kualitas, ketepatan waktu, dan kolaborasi yang baik.',
    milestones: [
      { id: 'plan', name: 'Perencanaan dan penyelarasan', status: 'pending' },
      { id: 'delivery', name: 'Pelaksanaan dan deliverable', status: 'pending' },
      { id: 'review', name: 'Review dan perbaikan', status: 'pending' },
    ],
    completedAssignments: 0,
    department: profession.department || company.department || 'Tim lintas fungsi',
  };
}
export function recordAssignment(project, assignment, result = {}) {
  const next = project ? { ...project, milestones: (project.milestones || []).map(item => ({ ...item })) } : createWorkProject();
  next.completedAssignments = (Number(next.completedAssignments) || 0) + 1;
  const score = Math.max(0, Math.min(100, Number(result.score) || 0));
  const index = Math.min(next.milestones.length - 1, Math.floor((next.completedAssignments - 1) / 2));
  if (next.milestones[index]) next.milestones[index].status = score >= 60 ? 'completed' : 'needs-review';
  return {
    project: next,
    log: { id: assignment?.id || `assignment-${next.completedAssignments}`, title: assignment?.title || 'Tugas harian', department: assignment?.department || next.department, score, day: Number(result.day) || 1, status: score >= 60 ? 'completed' : 'needs-review' },
  };
}
export function interactWithDepartment(state, department, action = 'sync') {
  const allowed = ['sync', 'feedback', 'handoff'];
  if (!allowed.includes(action)) return { ...state, departmentMessage: 'Interaksi tidak tersedia.' };
  const relationship = Math.min(100, Math.max(0, Number(state.relationship) || 0) + (action === 'feedback' ? 4 : 2));
  return {
    ...state,
    relationship,
    internal: Math.min(100, Math.max(0, Number(state.internal) || 0) + (action === 'feedback' ? 2 : 1)),
    departmentMessage: action === 'sync'
      ? `Kamu menyelaraskan prioritas dengan ${department}. Relasi tim meningkat.`
      : action === 'feedback'
        ? `Kamu meminta feedback dari ${department} dan mencatat area perbaikan.`
        : `Kamu melakukan handoff pekerjaan kepada ${department} dengan konteks dan status yang jelas.`,
  };
}
export function projectProgress(project) {
  const milestones = project?.milestones || [];
  const completed = milestones.filter(item => item.status === 'completed').length;
  return { completed, total: milestones.length, percent: milestones.length ? Math.round(completed / milestones.length * 100) : 0 };
}
