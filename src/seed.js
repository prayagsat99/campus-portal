/*
 * Demo dataset. Every person, message and document here is invented.
 * Emails use example.com and phone numbers use the reserved 555-01xx range.
 * Dates are relative to the moment of seeding, so the demo always looks current.
 */
import { run, tx, saveSettings, all, get } from './db.js';
import { hashPassword, sha, uniqueCode } from './auth.js';
import { save } from './storage.js';
import { makePdf, countPages } from './pdf.js';
import { startOfDay } from './format.js';
import { settings } from './db.js';
import { printPrice } from './routes/notes.js';

const DEMO_PASSWORD = 'demo1234';
const HOUR = 36e5, DAY = 24 * HOUR;

// A small seeded generator, so every installation gets the same dataset.
let state = 20240611;
const rnd = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[int(0, a.length - 1)];
const some = (a, n) => { const c = [...a]; return Array.from({ length: Math.min(n, c.length) }, () => c.splice(int(0, c.length - 1), 1)[0]); };

const FIRST = { female: ['Aisha', 'Ananya', 'Bianca', 'Clara', 'Diya', 'Elena', 'Fatima', 'Grace', 'Hana', 'Isha', 'Jaya', 'Kavya', 'Leela', 'Maya', 'Nadia', 'Olivia', 'Priya', 'Rosa', 'Sara', 'Tara', 'Uma', 'Vera', 'Yasmin', 'Zoya'], male: ['Aarav', 'Adam', 'Bilal', 'Chris', 'Dev', 'Elias', 'Farhan', 'George', 'Harish', 'Imran', 'Jonas', 'Karan', 'Leo', 'Manav', 'Nikhil', 'Omar', 'Pranav', 'Rohan', 'Samuel', 'Tariq', 'Uday', 'Victor', 'Yusuf', 'Zain'] };
const LAST = ['Abraham', 'Bose', 'Chandra', 'Dsouza', 'Everett', 'Fernandes', 'Ghosh', 'Hassan', 'Iyer', 'Joshi', 'Khan', 'Lobo', 'Mathew', 'Nair', 'Okafor', 'Pinto', 'Qureshi', 'Rao', 'Shah', 'Thomas', 'Usman', 'Varma', 'Wilson', 'Xavier', 'Yadav', 'Zachariah'];
const STREETS = ['Lake View Road', 'Garden Street', 'Hill Crest Lane', 'Station Road', 'Park Avenue', 'Mill Lane', 'Orchard Road', 'Temple Street'];

const DEPARTMENTS = [['CS', 'Computer Science'], ['COM', 'Commerce'], ['BIO', 'Life Sciences']];
const STAFF = [ // username, name, position, department
  ['principal', 'Dr Miriam Castellan', 'principal', null], ['facilities', 'Gordon Pereira', 'facilities', null],
  ['hod', 'Dr Rekha Sundaram', 'hod', 'CS'], ['lecturer', 'Daniel Whitcombe', 'lecturer', 'CS'], ['s.farooqui', 'Sana Farooqui', 'lecturer', 'CS'], ['m.tellis', 'Melvin Tellis', 'lecturer', 'CS'],
  ['a.bhattacharya', 'Dr Arjun Bhattacharya', 'hod', 'COM'], ['l.moreau', 'Lucille Moreau', 'lecturer', 'COM'], ['v.kamat', 'Vinod Kamat', 'lecturer', 'COM'], ['p.osei', 'Patience Osei', 'lecturer', 'COM'],
  ['n.rahimi', 'Dr Nasrin Rahimi', 'hod', 'BIO'], ['t.lindqvist', 'Tobias Lindqvist', 'lecturer', 'BIO'], ['g.menezes', 'Gloria Menezes', 'lecturer', 'BIO'], ['r.pillai', 'Ravi Pillai', 'lecturer', 'BIO'],
];
const CLASSES = [ // department, programme, year, section, students, subjects
  ['CS', 'BSc Computer Science', 1, 'A', 24, [['CS101', 'Programming Fundamentals', 'lecturer'], ['CS102', 'Digital Logic', 's.farooqui'], ['CS103', 'Discrete Mathematics', 'm.tellis'], ['EN101', 'Communicative English', 'l.moreau']]],
  ['CS', 'BSc Computer Science', 1, 'B', 22, [['CS101', 'Programming Fundamentals', 's.farooqui'], ['CS102', 'Digital Logic', 'm.tellis'], ['CS103', 'Discrete Mathematics', 'hod']]],
  ['CS', 'BSc Computer Science', 2, 'A', 20, [['CS201', 'Data Structures', 'lecturer'], ['CS202', 'Database Systems', 'hod'], ['CS203', 'Operating Systems', 's.farooqui']]],
  ['COM', 'BCom', 1, 'A', 26, [['CM101', 'Financial Accounting', 'v.kamat'], ['CM102', 'Business Economics', 'p.osei'], ['CM103', 'Business Law', 'a.bhattacharya']]],
  ['COM', 'BCom', 2, 'A', 21, [['CM201', 'Corporate Accounting', 'v.kamat'], ['CM202', 'Marketing', 'l.moreau'], ['CM203', 'Statistics', 'p.osei']]],
  ['BIO', 'BSc Life Sciences', 1, 'A', 23, [['LS101', 'Cell Biology', 't.lindqvist'], ['LS102', 'General Chemistry', 'g.menezes'], ['LS103', 'Biostatistics', 'r.pillai']]],
];
const GUIDES = ['lecturer', 's.farooqui', 'm.tellis', 'v.kamat', 'p.osei', 't.lindqvist'];

const TOPICS = { // title, message, headings that fill the generated PDF
  CS101: [['Variables, types and expressions', 'Read this before the lab. We will work through the exercises on the last page together.', ['Names and values', 'Numbers and text', 'Operators and precedence', 'Reading input', 'Practice exercises']], ['Loops and conditions', 'Covers everything you need for the second assignment.', ['Comparing values', 'If, else and nested choices', 'Counting loops', 'Loops with a condition', 'Tracing a program by hand', 'Practice exercises']], ['Functions and scope', '', ['Why functions help', 'Parameters and return values', 'Local and global names', 'Practice exercises']]],
  CS102: [['Number systems and codes', 'Bring your completed conversion table to the next class.', ['Binary, octal and hexadecimal', 'Signed numbers', 'Common codes', 'Worked conversions']], ['Logic gates and Boolean algebra', '', ['Basic gates', 'Laws of Boolean algebra', 'Simplifying with maps', 'Worked problems']]],
  CS103: [['Sets, relations and functions', 'Proofs in section 3 will be part of the internal test.', ['Sets and operations', 'Relations', 'Functions', 'Proof techniques', 'Exercises']]],
  EN101: [['Writing clear paragraphs', 'Please bring a draft paragraph to class.', ['Topic sentences', 'Linking ideas', 'Editing your own work']]],
  CS201: [['Linked lists and stacks', 'Includes the diagrams from Tuesday’s class.', ['Nodes and links', 'Insert and delete', 'Stacks', 'Applications', 'Exercises']], ['Binary search trees', '', ['Tree vocabulary', 'Searching and inserting', 'Traversals', 'Deleting a node', 'Balanced trees', 'Exercises']]],
  CS202: [['Normalisation, step by step', 'Work through the library example before Friday.', ['Why redundancy hurts', 'First normal form', 'Second normal form', 'Third normal form', 'The library example']], ['Transactions and locking', '', ['What a transaction promises', 'Concurrent access', 'Locks and deadlock', 'Recovery']]],
  CS203: [['Processes and scheduling', '', ['Process states', 'Scheduling methods', 'Comparing waiting times', 'Practice problems']]],
  CM101: [['Journal and ledger', 'Solve questions 1 to 6 for the next tutorial.', ['The accounting equation', 'Journal entries', 'Posting to the ledger', 'Trial balance', 'Practice questions']], ['Final accounts', '', ['Trading account', 'Profit and loss account', 'Balance sheet', 'Adjustments']]],
  CM102: [['Demand and elasticity', '', ['The demand curve', 'Shifts in demand', 'Measuring elasticity', 'Case study']]],
  CM103: [['Elements of a contract', 'We will discuss the cases in class.', ['Offer and acceptance', 'Consideration', 'Capacity', 'Selected cases']]],
  CM201: [['Issue of shares', '', ['Types of shares', 'Issue at par and premium', 'Forfeiture and reissue', 'Problems']]],
  CM202: [['Segmentation and positioning', 'Pick a local brand for your group presentation.', ['Finding segments', 'Choosing a target', 'Positioning maps']]],
  CM203: [['Correlation and regression', '', ['Scatter diagrams', 'Correlation', 'Fitting a line', 'Problems']]],
  LS101: [['Structure of the cell', 'Label the diagram on page 2 before the practical.', ['Cell theory', 'Organelles', 'Membranes', 'Practical checklist']], ['Cell division', '', ['The cell cycle', 'Mitosis', 'Meiosis', 'Comparison']]],
  LS102: [['Chemical bonding', '', ['Ionic bonds', 'Covalent bonds', 'Shapes of molecules', 'Exercises']]],
  LS103: [['Describing data', 'You will need a calculator for the exercises.', ['Tables and graphs', 'Averages', 'Spread', 'Exercises']]],
};
const MENU = [ // name, category, veg, price in minor units, picture, available
  ['Idli with chutney', 'Breakfast', 1, 4000, 'idli', 1], ['Grilled sandwich', 'Snacks', 1, 6000, 'sandwich', 1], ['Samosa (3 pieces)', 'Snacks', 1, 3500, 'samosa', 1], ['Loaded fries', 'Snacks', 1, 8000, 'fries', 1],
  ['Paneer tikka', 'Snacks', 1, 12000, 'paneer-tikka', 1], ['Vegetable biryani', 'Meals', 1, 11000, 'veg-biryani', 1], ['Chicken curry with rice', 'Meals', 0, 14000, 'curry-rice', 1], ['Pasta in tomato sauce', 'Meals', 1, 12000, 'pasta', 1], ['Cheese pizza', 'Meals', 1, 16000, 'pizza', 1],
  ['Classic burger', 'Meals', 0, 13000, 'burger', 0], ['Protein salad bowl', 'Meals', 0, 13500, 'salad-bowl', 1], ['Coffee', 'Drinks', 1, 3000, 'coffee', 1], ['Black tea', 'Drinks', 1, 1500, 'black-tea', 1], ['Fresh orange juice', 'Drinks', 1, 5000, 'orange-juice', 1], ['Ice cream cone', 'Desserts', 1, 4500, 'ice-cream', 1], ['Brownie sundae', 'Desserts', 1, 9000, 'brownie-sundae', 0],
];
const COMPLAINTS = [ // type, about, subject, body, status, reply, anonymous, days ago
  ['facilities', null, 'Projector in room 204 keeps switching off', 'The projector turns itself off every ten minutes or so. We lost a good part of the last two lectures waiting for it to restart.', 'review', 'Thank you for reporting this. A replacement lamp has been ordered and should be fitted this week.', 0, 3],
  ['facilities', null, 'Water cooler on the second floor is empty', 'The cooler near the library stairs has been empty since Monday morning. The nearest one is two floors down.', 'open', '', 0, 1],
  ['facilities', null, 'Broken latch on the washroom door', 'The latch on the last cubicle on the ground floor doesn’t close.', 'resolved', 'The latch was replaced yesterday. Please tell us if you notice anything else.', 0, 9],
  ['facilities', null, 'Not enough light in the cycle stand', 'Two of the lamps are out and it’s hard to see the lock after evening classes.', 'open', '', 1, 5],
  ['staff', 'lecturer', 'Assignment marks not returned', 'We submitted the first programming assignment three weeks ago and haven’t had marks or comments yet. The next one is due soon and we’d like to know what to improve.', 'open', '', 1, 4],
  ['staff', 's.farooqui', 'Lectures often run over time', 'The class before lunch regularly ends ten minutes late, so we miss the canteen’s lunch service.', 'resolved', 'I spoke with the lecturer and the timetable. Classes will end on time from this week.', 0, 14],
  ['staff', 'v.kamat', 'Tutorial cancelled without notice', 'Last week’s tutorial was cancelled and nobody told us until we were in the room.', 'review', 'We’re looking into why the notice didn’t go out.', 0, 6],
  ['staff', 'g.menezes', 'Lab group is too large', 'There are eight of us sharing one bench in the chemistry practical, so most of us only get to watch.', 'open', '', 0, 2],
  ['other', null, 'Library closes too early during exams', 'Could the reading room stay open until 9 pm in the exam weeks? Many of us don’t have a quiet place to study at home.', 'review', 'The library committee will discuss longer hours at its next meeting.', 0, 7],
  ['other', null, 'Bus timings after the timetable change', 'The last bus now leaves five minutes before our final class ends.', 'open', '', 0, 2],
  ['other', null, 'Thank you for the new notice boards', 'Not a complaint. The new boards near the gate are easy to read and always up to date.', 'resolved', 'Thank you, we’ll pass that on to the team.', 0, 12],
];
const STATEMENTS = ['I’ll share a weekly summary of deadlines, so nobody misses a submission.', 'I want to set up study groups before every internal test.', 'I’ll bring your concerns to our class guide every Friday and report back.', 'More time in the lab and a fair rota for the good computers.', 'Let’s organise one class outing each semester and keep it affordable.'];

export async function seed() {
  const now = Date.now(), hash = await hashPassword(DEMO_PASSWORD), morning = startOfDay(now);
  // Files first: they can't be part of the database transaction.
  const files = {};
  for (const [code, list] of Object.entries(TOPICS)) files[code] = await Promise.all(list.map(async ([title, , heads]) => {
    const pdf = makePdf(title, heads.map((h, i) => [`${i + 1}. ${h}`, '', 'These are sample notes that come with the portal demo.', 'Replace them by uploading your own PDF, Word or ZIP files.', '', `Section ${i + 1} introduces the main ideas of "${h.toLowerCase()}",`, 'gives a short example and ends with questions to discuss in class.']));
    return { key: await save(pdf, '.pdf'), size: pdf.length, pages: countPages(pdf) };
  }));

  tx(() => {
    saveSettings({ demo: '1', term: 'Semester 1', term_start: new Date(now - 60 * DAY).toISOString().slice(0, 10), term_end: new Date(now + 75 * DAY).toISOString().slice(0, 10), contact_email: 'office@example.com', contact_phone: '555 0100' });
    const id = (r) => Number(r.lastInsertRowid), dep = {}, staff = {}, phone = () => `555 01${String(int(10, 99))}`;
    for (const [code, name] of DEPARTMENTS) dep[code] = id(run('INSERT INTO departments (code, name) VALUES (?, ?)', code, name));
    const person = (role, position, username, name, d) => id(run('INSERT INTO users (role, position, username, password_hash, name, email, phone, department_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', role, position, username, hash, name, `${username}@example.com`, phone(), d, now - 200 * DAY));
    person('admin', null, 'admin', 'Alex Morgan', null); person('canteen', null, 'canteen', 'Joan Rebello', null); person('print', null, 'print', 'Peter Mwangi', null);
    for (const [u, name, position, d] of STAFF) staff[u] = person('staff', position, u, name, d && dep[d]);

    const students = [], used = new Set();
    CLASSES.forEach(([d, programme, year, section, size, subjects], ci) => {
      const cid = id(run('INSERT INTO classes (department_id, name, year, section, guide_id) VALUES (?, ?, ?, ?, ?)', dep[d], programme, year, section, staff[GUIDES[ci]]));
      const joined = new Date(now).getFullYear() - year + 1;
      for (let i = 1; i <= size; i++) {
        const gender = rnd() < 0.5 ? 'female' : 'male'; let name;
        do name = `${pick(FIRST[gender])} ${pick(LAST)}`; while (used.has(name)); used.add(name);
        const hero = ci === 0 && i === 1, last = ci === 0 && i === size, active = !last && rnd() < 0.85;
        if (hero) name = 'Meera Lawson';
        if (last) name = 'Robin Castelino';
        const regno = last ? 'DEMO100' : `${joined}${d}${section}${String(i).padStart(2, '0')}`, username = hero ? 'student' : active ? regno.toLowerCase() : null;
        const sid = id(run("INSERT INTO users (role, username, password_hash, name, regno, class_id, gender, dob, phone, email, address, activation_hash, activation_expires, created_at) VALUES ('student', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", username, username && hash, name, regno, cid, hero ? 'female' : gender, `${joined - 18}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`, phone(), `${name.toLowerCase().replace(' ', '.')}@example.com`, `${int(1, 180)} ${pick(STREETS)}`, last ? sha('TRYCAMPUS') : null, last ? now + 3650 * DAY : null, now - int(60, 90) * DAY));
        students.push({ id: sid, class: cid, ci, active: Boolean(username), hero });
      }
      for (const [code, name, who] of subjects) {
        const sub = id(run('INSERT INTO subjects (class_id, code, name, staff_id) VALUES (?, ?, ?, ?)', cid, code, name, staff[who]));
        TOPICS[code].forEach(([title, comment], i) => {
          const f = files[code][i], n = TOPICS[code].length, created = now - ((n - 1 - i) * 9 + rnd() * 5) * DAY - 2 * HOUR, closes = morning + (i === n - 1 && rnd() < 0.7 ? int(1, 6) : -int(1, 4)) * DAY + 17 * HOUR;
          run('INSERT INTO notes (subject_id, uploader_id, title, comment, file_key, file_name, size, pages, closes_at, downloads, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', sub, staff[who], title, comment, f.key, `${title.replace(/[^\w ]/g, '')}.pdf`, f.size, f.pages, Math.max(closes, created + HOUR), int(6, size), created);
        });
      }
    });
    const active = students.filter((s) => s.active), hero = students.find((s) => s.hero);

    MENU.forEach(([name, cat, veg, price, img, ok]) => run('INSERT INTO menu_items (name, category, veg, price, image, available) VALUES (?, ?, ?, ?, ?, ?)', name, cat, veg, price, `demo:${img}.webp`, ok));
    const menu = all('SELECT * FROM menu_items WHERE available = 1'), eaters = [...active, { id: staff.lecturer }, { id: staff.hod }, { id: staff['l.moreau'] }];
    const order = (user, at, status, method = rnd() < 0.6 ? 'cash' : 'online', lines = some(menu, int(1, 3)).map((m) => [m, int(1, 2)])) => {
      const amount = lines.reduce((a, [m, q]) => a + m.price * q, 0), paid = status === 'collected' || (method === 'online' && !['unpaid', 'cancelled'].includes(status)) ? 1 : 0;
      const oid = id(run('INSERT INTO food_orders (code, user_id, amount, pay_method, paid, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', uniqueCode('food_orders'), user, amount, method, paid, status, at));
      lines.forEach(([m, q], i) => run('INSERT INTO food_order_items VALUES (?, ?, ?, ?, ?)', oid, i, m.name, m.price, q));
      if (method === 'online') run('INSERT INTO payments VALUES (?, ?, ?, ?, ?, ?, ?)', sha(`food${oid}`).slice(0, 24), user, 'food', oid, amount, paid ? 'paid' : 'failed', at);
    };
    const past = [];
    for (let d = 20; d >= 1; d--) for (let n = int(7, 17); n > 0; n--) past.push(morning - d * DAY + 8 * HOUR + rnd() * 9 * HOUR);
    past.sort((a, b) => a - b).forEach((at) => order(pick(eaters).id, at, rnd() < 0.95 ? 'collected' : 'cancelled'));
    [3, 9].forEach((d) => order(hero.id, morning - d * DAY + 12.5 * HOUR, 'collected'));
    for (let i = 0; i < 6; i++) order(pick(active).id, now - (95 - i * 8) * 6e4, 'collected');
    for (let i = 0; i < 4; i++) order(pick(active).id, now - (42 - i * 5) * 6e4, 'ready');
    for (let i = 0; i < 6; i++) order(pick(active).id, now - (20 - i * 3) * 6e4, 'queued');
    const dish = (n) => menu.find((m) => m.name === n);
    order(hero.id, now - 12 * 6e4, 'queued', 'online', [[dish('Vegetable biryani'), 1], [dish('Fresh orange juice'), 1]]);

    const s = settings(), byClass = new Map(all('SELECT n.id, n.title, n.pages, n.closes_at, n.created_at, s.class_id FROM notes n JOIN subjects s ON s.id = n.subject_id').map((n) => [n.id, n]));
    const print = (user, n, status, method = rnd() < 0.7 ? 'cash' : 'online') => {
      const color = rnd() < 0.2 ? 1 : 0, layout = pick(['single', 'double', 'double', 'compact']), copies = rnd() < 0.85 ? 1 : 2, amount = printPrice(s, n.pages, color, layout) * copies, at = n.created_at + rnd() * (Math.min(now, n.closes_at) - n.created_at), paid = status === 'collected' || method === 'online' ? 1 : 0;
      const pid = id(run('INSERT INTO print_orders (code, note_id, title, user_id, pages, copies, color, layout, amount, pay_method, paid, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', uniqueCode('print_orders'), n.id, n.title, user, n.pages, copies, color, layout, amount, method, paid, status, at));
      if (method === 'online') run('INSERT INTO payments VALUES (?, ?, ?, ?, ?, ?, ?)', sha(`print${pid}`).slice(0, 24), user, 'print', pid, amount, 'paid', at);
    };
    for (const n of byClass.values()) {
      const closed = n.closes_at <= now, age = (now - n.closes_at) / DAY, mates = active.filter((x) => x.class === n.class_id);
      for (const m of some(mates, int(3, 9))) print(m.id, n, !closed || age < 1.2 ? 'queued' : rnd() < 0.8 ? 'collected' : 'ready');
    }
    if (!get("SELECT 1 FROM print_orders WHERE user_id = ? AND status = 'ready'", hero.id)) print(hero.id, [...byClass.values()].filter((n) => n.class_id === hero.class).sort((a, b) => a.closes_at - b.closes_at)[0], 'ready', 'cash');

    COMPLAINTS.forEach(([type, who, subject, body, status, reply, anon, ago], i) => {
      const target = who && staff[who], from = i === 0 || i === 8 ? hero : type === 'staff' ? pick(active.filter((x) => get('SELECT 1 FROM subjects WHERE class_id = ? AND staff_id = ?', x.class, target))) : pick(active), at = now - ago * DAY - rnd() * 5 * HOUR;
      run('INSERT INTO complaints (code, student_id, anonymous, type, staff_id, department_id, subject, body, status, response, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', uniqueCode('complaints'), from.id, anon, type, target, who && get('SELECT department_id AS d FROM users WHERE id = ?', target).d, subject, body, status, reply, at, reply ? Math.min(now, at + 1.5 * DAY) : at);
    });

    const election = (title, cls, from, to, votes) => {
      const eid = id(run('INSERT INTO elections (title, class_id, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?)', title, cls, from, to, from - 7 * DAY)), mates = active.filter((x) => x.class === cls && !x.hero), text = some(STATEMENTS, 4);
      const c = some(mates, 4).map((m, i) => id(run('INSERT INTO candidates (election_id, student_id, statement, approved) VALUES (?, ?, ?, ?)', eid, m.id, text[i], votes == null && i > 1 ? 0 : i < 3 ? 1 : 0)));
      if (votes == null) return;
      run('DELETE FROM candidates WHERE id = ?', c[3]);
      for (const m of mates) if (rnd() < votes) { run('INSERT INTO ballots VALUES (?, ?)', eid, m.id); run('UPDATE candidates SET votes = votes + 1 WHERE id = ?', c[[0, 0, 0, 1, 1, 2][int(0, 5)]]); }
    };
    const cls = (i) => students.find((x) => x.ci === i).class;
    election('Class representative', cls(0), now - 5 * HOUR, now + 3 * DAY, 0.45);
    election('Cultural committee member', cls(0), now - 32 * DAY, now - 31 * DAY, 0.9);
    election('Class representative', cls(2), morning + 5 * DAY + 9 * HOUR, morning + 5 * DAY + 17 * HOUR, null);
    election('Class representative', cls(3), now - 12 * DAY, now - 11 * DAY, 0.85);
  });
}
