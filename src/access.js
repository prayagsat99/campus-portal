// Who may see or change what. Every route asks these helpers instead of deciding for itself.
import { all, get, settings } from './db.js';
import { forbidden, notFound } from './http.js';

const CLASS = `SELECT c.*, d.name AS department, d.code AS department_code, g.name AS guide FROM classes c JOIN departments d ON d.id = c.department_id LEFT JOIN users g ON g.id = c.guide_id`;
const ORDER = 'ORDER BY d.code, c.name, c.year, c.section';

/** Classes the user can look at: all, their department's, or those they teach or guide. */
export function visibleClasses(u) {
  if (u.role === 'admin' || u.position === 'principal') return all(`${CLASS} ${ORDER}`);
  if (u.position === 'hod') return all(`${CLASS} WHERE c.department_id = ?1 OR c.guide_id = ?2 OR c.id IN (SELECT class_id FROM subjects WHERE staff_id = ?2) ${ORDER}`, u.department_id, u.id);
  if (u.role === 'staff') return all(`${CLASS} WHERE c.guide_id = ?1 OR c.id IN (SELECT class_id FROM subjects WHERE staff_id = ?1) ${ORDER}`, u.id);
  return u.class_id ? all(`${CLASS} WHERE c.id = ?`, u.class_id) : [];
}
/** Classes whose subjects and elections the user runs. */
export const runsClass = (u, c) => u.role === 'admin' || (u.position === 'hod' && c.department_id === u.department_id);
export const canRunElection = (u, c) => runsClass(u, c) || (u.role === 'staff' && c.guide_id === u.id);
/** Classes whose student records the user may edit. */
export const canEditStudents = (u, c) => u.role === 'admin' || (settings().staff_edit_students === '1' && u.role === 'staff' && canRunElection(u, c));

export function classById(id) { return get(`${CLASS} WHERE c.id = ?`, Number(id) || 0) ?? notFound('We couldn’t find that class.'); }
export function visibleClass(u, id) { return visibleClasses(u).find((c) => c.id === Number(id)) ?? notFound('We couldn’t find that class.'); }
export function studentFor(u, id) {
  const s = get("SELECT * FROM users WHERE id = ? AND role = 'student'", Number(id) || 0) ?? notFound('We couldn’t find that student.');
  if (!visibleClasses(u).some((c) => c.id === s.class_id)) forbidden('That student isn’t in one of your classes.');
  return s;
}

/** SQL condition limiting complaints to those the user may read. Uses ?1 = user id, ?2 = department id. */
export function complaintScope(u) {
  if (u.role === 'student') return 'k.student_id = ?1 AND ?2 IS ?2';
  const notMe = '(k.staff_id IS NULL OR k.staff_id <> ?1)';
  if (u.role === 'admin' || u.position === 'principal') return `${notMe} AND ?2 IS ?2`;
  if (u.position === 'facilities') return `k.type = 'facilities' AND ${notMe} AND ?2 IS ?2`;
  if (u.position === 'hod') return `k.type = 'staff' AND k.department_id = ?2 AND ${notMe}`;
  forbidden();
}
