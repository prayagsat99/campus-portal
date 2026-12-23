// Small box-and-line diagrams for the manual. Boxes sit on a grid; lines only join neighbours.
const W = 194, GX = 64, GY = 56, LINE = 19, HEAD = 32;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** nodes: { id: [column, row, title, [lines]] }, edges: [from, to, startLabel, endLabel] */
export function diagram(title, nodes, edges) {
  const h = (n) => HEAD + (n[3].length ? n[3].length * LINE + 12 : 0), rows = [], ids = Object.keys(nodes);
  for (const id of ids) { const n = nodes[id]; rows[n[1]] = Math.max(rows[n[1]] || 0, h(n)); }
  const y0 = (r) => 4 + rows.slice(0, r).reduce((a, b) => a + b + GY, 0), box = (id) => { const n = nodes[id]; return { x: 4 + n[0] * (W + GX), y: y0(n[1]), w: W, h: h(n) }; };
  const cols = Math.max(...ids.map((i) => nodes[i][0])) + 1, width = cols * W + (cols - 1) * GX + 8, height = y0(rows.length) - GY + 4;
  const lines = edges.map(([a, b, s = '', e = '']) => {
    const A = box(a), B = box(b); let p, t1, t2;
    if (nodes[a][1] === nodes[b][1]) { const l = A.x < B.x, y = A.y + HEAD / 2, x1 = l ? A.x + W : A.x, x2 = l ? B.x : B.x + W; p = [x1, y, x2, y]; t1 = [x1 + (l ? 9 : -9), y - 6]; t2 = [x2 - (l ? 9 : -9), y - 6]; } else { const d = A.y < B.y, x = A.x + W / 2, y1 = d ? A.y + A.h : A.y, y2 = d ? B.y : B.y + B.h; p = [x, y1, x, y2]; t1 = [x + 10, y1 + (d ? 16 : -7)]; t2 = [x + 10, y2 + (d ? -7 : 16)]; }
    const same = nodes[a][1] === nodes[b][1], l = A.x < B.x;
    return `<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}"/><text class="n" x="${t1[0]}" y="${t1[1]}" text-anchor="${same && !l ? 'end' : 'start'}">${s}</text><text class="n" x="${t2[0]}" y="${t2[1]}" text-anchor="${same && l ? 'end' : 'start'}">${e}</text>`;
  }).join('');
  const boxes = ids.map((id) => { const n = nodes[id], b = box(id); return `<rect x="${b.x}" y="${b.y}" width="${W}" height="${b.h}" rx="7" class="b"/><path d="M${b.x} ${b.y + 7}a7 7 0 0 1 7-7h${W - 14}a7 7 0 0 1 7 7v${HEAD - 7}h-${W}z" class="h"/><text class="t" x="${b.x + 12}" y="${b.y + 21}">${esc(n[2])}</text>${n[3].map((l, i) => `<text x="${b.x + 12}" y="${b.y + HEAD + 19 + i * LINE}">${esc(l)}</text>`).join('')}`; }).join('');
  return `<figure class="diagram"><div class="scroll" tabindex="0" role="group" aria-label="${title}"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${title}">${lines}${boxes}</svg></div><figcaption>${title}</figcaption></figure>`;
}
export const DIAGRAMS = {
  architecture: () => diagram('How one request travels through the portal', {
    b: [0, 0, 'Browser', ['Opens a page or', 'sends a form']], h: [1, 0, 'src/http.js', ['Checks the session, role,', 'module and form origin']], r: [2, 0, 'src/routes/*', ['Checks access, validates', 'input, builds the page']], d: [2, 1, 'src/db.js', ['Runs prepared SQL', 'on data/portal.db']], a: [1, 1, 'src/access.js', ['Decides who may see', 'or change a record']],
  }, [['b', 'h'], ['h', 'r'], ['r', 'd']]),
  people: () => diagram('Entity relationship diagram: people, classes and subjects', {
    d: [0, 0, 'departments', ['id (primary key)', 'code (unique)', 'name']], c: [1, 0, 'classes', ['id (primary key)', 'department_id', 'name, year, section', 'guide_id (a user)']], u: [2, 0, 'users', ['id (primary key)', 'role, position', 'username, password_hash', 'regno, class_id', 'department_id']], s: [1, 1, 'subjects', ['id (primary key)', 'class_id', 'code, name', 'staff_id (a user)']], n: [2, 1, 'sessions', ['token_hash (primary key)', 'user_id', 'expires_at']],
  }, [['d', 'c', '1', 'many'], ['c', 'u', '1', 'many'], ['c', 's', '1', 'many'], ['u', 'n', '1', 'many']]),
  study: () => diagram('Entity relationship diagram: notes and printing', {
    s: [0, 0, 'subjects', ['id (primary key)', 'class_id', 'code, name']], n: [1, 0, 'notes', ['id (primary key)', 'subject_id', 'title, comment', 'file_key, pages', 'closes_at, downloads']], p: [2, 0, 'print_orders', ['id (primary key)', 'code (unique)', 'note_id, user_id', 'copies, color, layout', 'amount, paid, status']], u: [2, 1, 'users', ['id (primary key)', 'role: student']],
  }, [['s', 'n', '1', 'many'], ['n', 'p', '1', 'many'], ['u', 'p', '1', 'many']]),
  canteen: () => diagram('Entity relationship diagram: canteen', {
    u: [0, 0, 'users', ['id (primary key)', 'role: student or staff']], o: [1, 0, 'food_orders', ['id (primary key)', 'code (unique)', 'user_id', 'amount, paid, status']], i: [2, 0, 'food_order_items', ['order_id + line (key)', 'name, price, qty']], c: [0, 1, 'cart_items', ['user_id + item_id (key)', 'qty']], m: [1, 1, 'menu_items', ['id (primary key)', 'name, category, veg', 'price, available']],
  }, [['u', 'o', '1', 'many'], ['o', 'i', '1', 'many'], ['u', 'c', '1', 'many'], ['m', 'c', '1', 'many']]),
  community: () => diagram('Entity relationship diagram: complaints and elections', {
    k: [0, 0, 'complaints', ['id (primary key)', 'student_id, staff_id', 'type, anonymous', 'body, response, status']], u: [1, 0, 'users', ['id (primary key)', 'role: student']], c: [2, 0, 'candidates', ['id (primary key)', 'election_id, student_id', 'statement, approved', 'votes']], b: [1, 1, 'ballots', ['election_id + student_id', '(key: one vote each)']], e: [2, 1, 'elections', ['id (primary key)', 'class_id, title', 'starts_at, ends_at']],
  }, [['u', 'k', '1', 'many'], ['u', 'c', '1', 'many'], ['u', 'b', '1', 'many'], ['e', 'b', '1', 'many'], ['e', 'c', '1', 'many']]),
};
