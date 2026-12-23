// The home, download, demo and "not found" pages.
import { stepArt } from './art.mjs';
import { campus } from './campus.mjs';

// uses: what each role does with each module, in the order of FEATURES. m = runs it, u = uses it, - = not part of the job.
export const ROLES = [
  { id: 'student', icon: 'graduation-cap', name: 'Student', uses: 'uuuuu-', doc: 'docs/student-sign-in/', text: 'Opens notes, orders prints and food, sends complaints, stands and votes in class elections.' },
  { id: 'admin', icon: 'settings', name: 'Administrator', uses: 'mmmmmm', doc: 'docs/start-fresh/', text: 'Sets the name, logo and colours, switches modules on or off, and manages every account.' },
  { id: 'lecturer', icon: 'book-open', name: 'Lecturer', uses: 'm-u-mu', doc: 'docs/lecturer-notes/', text: 'Shares notes with each class, sees downloads, and runs elections for the class they guide.' },
  { id: 'hod', icon: 'briefcase', name: 'Head of department', uses: 'm-ummm', doc: 'docs/hod/', text: 'Looks after one department: its classes, subjects, students and staff complaints.' },
  { id: 'principal', icon: 'building-2', name: 'Principal', uses: 'u-umuu', doc: 'docs/complaints-staff/', text: 'Sees students, classes, notes and complaints across the whole college.' },
  { id: 'canteen', icon: 'utensils', name: 'Canteen', uses: '--m---', doc: 'docs/canteen-desk/', text: 'Works through the order queue, checks pickup codes and keeps the menu up to date.' },
  { id: 'print', icon: 'printer', name: 'Print desk', uses: '-m----', doc: 'docs/print-desk/', text: 'Prints each set of notes in one batch, then hands copies over by collection code.' },
  { id: 'facilities', icon: 'wrench', name: 'Facilities', uses: '--um--', doc: 'docs/complaints-staff/', text: 'Receives complaints about rooms, equipment and maintenance, and replies to them.' },
];
export const FEATURES = [
  { id: 'notes', icon: 'book-open', how: 'How sharing notes works', name: 'Notes', doc: 'docs/lecturer-notes/', short: 'Upload once, the class can open it', text: 'Lecturers upload PDF, Word or ZIP files. Students see only the notes for their own class.' },
  { id: 'printing', icon: 'printer', how: 'How printing works', name: 'Printing', doc: 'docs/student-notes/', short: 'Order copies, pick the layout', text: 'Students choose the layout and colour, and the price is worked out for them.' },
  { id: 'canteen', icon: 'utensils', how: 'How the canteen works', name: 'Canteen', doc: 'docs/student-canteen/', short: 'Order food, collect with a code', text: 'A menu with pictures, a cart and a QR pickup code. The kitchen sees the oldest order first.' },
  { id: 'complaints', icon: 'message-square', how: 'How complaints work', name: 'Complaints', doc: 'docs/student-complaints/', short: 'Sent to the right person', text: 'Sent by name or anonymously. Nobody can see a complaint about themselves.' },
  { id: 'elections', icon: 'vote', how: 'How elections work', name: 'Class elections', doc: 'docs/student-elections/', short: 'Stand, vote in secret, see results', text: 'Nominations, approval, one vote each. The database records who voted, never for whom.' },
  { id: 'people', icon: 'users', how: 'How to add a class', name: 'People and classes', doc: 'docs/students/', short: 'Import a whole class at once', text: 'Departments, classes, subjects, staff and students, typed in or imported from a file.' },
];
export const ROADMAP = [
  { title: 'Run it', icon: 'download', doc: 'docs/first-look/', text: 'Install it and sign in as every role.' },
  { title: 'Understand it', icon: 'database', doc: 'docs/how-it-works/', text: 'Read the architecture and the ER diagram.' },
  { title: 'Pick your part', icon: 'bulb', doc: 'docs/project-ideas/', text: 'Choose one extension and agree it with your guide.' },
  { title: 'Build it', icon: 'code', doc: 'docs/change-the-code/', text: 'Follow the tutorial, then write your own code.' },
  { title: 'Write it up', icon: 'file-text', doc: 'docs/mini-project/#report-outline', text: 'Use the report outline and your screenshots.' },
  { title: 'Face the viva', icon: 'message-square', doc: 'docs/viva-questions/', text: 'Practise with questions and answers.' },
];
export const DONATE_FOR = [['globe', 'Hosting for the website and demo'], ['wrench', 'Fixes and new features'], ['book-open', 'A manual that stays up to date']];
const EFFORT = [
  ['Easy', 'A few days', 'docs/project-ideas/#easy-a-few-days', ['Notice board', 'Event calendar', 'Lost and found']],
  ['Medium', 'Two to four weeks', 'docs/project-ideas/#medium-two-to-four-weeks', ['Attendance', 'Timetable', 'Internal marks', 'Library']],
  ['Hard', 'A full semester', 'docs/project-ideas/#hard-a-full-semester', ['Fees', 'Phone app', 'E-mail alerts', 'Several colleges']],
];
const LEVEL = { m: ['Runs it', 'circle-check'], u: ['Uses it', 'user'], '-': ['Not used', ''] };
const QA = [
  ['Is it really free?', 'Yes. The full source code is free under the MIT licence. You can use it, change it and share it, for study or for a real college.'],
  ['Do I need XAMPP, MySQL or PHP?', 'No. It needs only Node.js. The SQLite database is one file that the portal creates by itself on the first start.'],
  ['Can I submit it as my college mini project?', 'Yes, that is what it is made for. Use the project guide and the manual to learn how it works, then add your own layers on top: a new name and look, a new module, your own tests. The guide has extension ideas, a coding tutorial, an ER diagram and viva questions.'],
  ['Can I put my own name and logo on it?', 'Yes. It is white label: change the name, tagline, logo, colour and currency from the Settings page, without code. You can also switch off modules you don’t need.'],
  ['Can you build something for me?', 'Yes. I take on custom web apps and paid projects, including documentation. Send your requirements from the contact page.'],
  ['Is there real data in it?', 'No. Every person, order and complaint in the demo is made up. One button deletes all of it when you want to start with your own data.'],
  ['Can it take real payments?', 'Not as it comes. Online payment is a labelled demo and no money moves. Cash on collection works. The manual explains how a developer can connect a payment provider.'],
  ['Can a real college use it?', 'Yes, for one college on one server. Start fresh, use HTTPS, and keep backups. The manual covers each step.'],
  ['Who is responsible if something goes wrong?', 'Whoever runs the copy. The software is free and comes as it is, without a guarantee, so a college that uses it is responsible for its own server, data, backups and decisions. The terms page explains this in plain words.'],
];
const BRANDS = [['Green', 1], ['Blue', 2], ['Maroon', 3], ['Brown', 4], ['Purple', 5], ['Charcoal', 6]];
const brandSection = (s, up, icon) => `<section class="band" id="brand"><div class="wrap"><h2>Make it your own</h2><p class="intro">The portal is white label. Put your college or project name on it, add your logo and pick a colour, all from the Settings page and without code. Try it here:</p>
<div class="maker"><div class="controls"><label for="mk-name">College or project name</label><input id="mk-name" type="text" maxlength="40" autocomplete="off" placeholder="Your college name">
<fieldset><legend>Colour</legend>${BRANDS.map(([n, i]) => `<label class="sw b${i}"><input type="radio" name="mk-colour" id="mk-b${i}"${i === 2 ? ' checked' : ''}><span class="sr">${n}</span></label>`).join('')}</fieldset>
<fieldset><legend>Modules</legend>${FEATURES.slice(0, 5).map((f) => `<label class="tog"><input type="checkbox" id="mk-${f.id}" checked>${f.name.replace('Class e', 'E')}</label>`).join('')}</fieldset></div>
<div class="mock" role="img" aria-label="Small preview of the portal with your name, colour and modules"><div class="mock-side"><p class="mock-brand"><span class="mock-logo" id="mk-logo">YC</span><b id="mk-out">Your College</b></p><ul><li class="on">${icon('layout-dashboard', up)}Home</li>${FEATURES.slice(0, 5).map((f) => `<li class="mk-${f.id}">${icon(f.icon, up)}${f.name.replace('Class e', 'E')}</li>`).join('')}</ul></div>
<div class="mock-main"><p class="mock-hi">Welcome to <span id="mk-hi">Your College</span></p><div class="mock-card"><i></i><i></i><i></i></div><div class="mock-card"><i></i><i></i></div><span class="mock-btn">Open notes</span></div></div></div>
<ul class="ticks own">${['Name and tagline', 'Logo', 'Brand colour', 'Currency, dates and time zone', 'Modules on or off', 'Your own people and classes'].map((t) => `<li>${icon('check', up)}${t}</li>`).join('')}</ul>
<div class="btns"><a class="btn" href="${up}docs/branding/">How to rebrand it</a><a class="btn" href="${up}docs/start-fresh/">Start with your own data</a></div></div></section>`;
const HIRE = [['monitor', 'Custom web apps', 'Planned, designed and built for your college, business or idea.'], ['briefcase', 'Paid projects', 'Your own requirements, or this portal extended to fit them.'], ['file-text', 'Documentation', 'Setup guides, user manuals and technical documents for the work.']];
const mail = (s, subject, lines) => `mailto:${s.contactEmail}?subject=${encodeURIComponent(`[${s.name}] ${subject}`)}&amp;body=${encodeURIComponent(lines.join('\r\n\r\n\r\n'))}`;
// The contact form works on Netlify, which reads it from the page and emails each message. See contactForm in the README.
const TOPICS = ['Doubt', 'Module request', 'Support', 'Custom work or paid project', 'Something else'];
const writeForm = (s, up, icon) => `<section class="write" id="write"><h2>Write to me</h2><p>You don’t need an email app. I’ll answer to the address you give.</p>
<form name="contact" method="post" action="${up}contact/sent/" data-netlify="true" netlify-honeypot="company-site">
<input type="hidden" name="form-name" value="contact"><input type="hidden" name="subject" data-remove-prefix value="[${s.name}] New message from the website">
<p class="hp" aria-hidden="true"><label>Leave this empty <input name="company-site" tabindex="-1" autocomplete="off"></label></p>
<div class="two"><p><label for="w-name">Your name</label><input id="w-name" name="name" autocomplete="name" maxlength="80" required></p>
<p><label for="w-email">Your email address</label><input id="w-email" name="email" type="email" autocomplete="email" maxlength="160" required></p></div>
<p><label for="w-topic">What is it about?</label><select id="w-topic" name="topic">${TOPICS.map((t) => `<option>${t}</option>`).join('')}</select></p>
<p><label for="w-message">Your message</label><span class="hint" id="w-hint">For a doubt, say what you tried and what happened. For a module or paid work, say who will use it, what it should do and when you need it.</span><textarea id="w-message" name="message" rows="7" maxlength="5000" aria-describedby="w-hint" required></textarea></p>
<p class="tiny">Please never send passwords, activation codes or real student records. The <a href="${up}privacy/#when-you-write-to-me">privacy page</a> says what happens to your message.</p>
<button class="btn primary">${icon('mail', up)}Send message</button></form></section>`;
export const sent = ({ site: s, icon }) => ({
  title: `Message sent | ${s.name}`, description: `Your message to the developer of ${s.name}, the free college management system, was sent. You will get an answer by email.`, index: false,
  body: (up) => `<main id="main" class="wrap page"><h1>Thank you, your message was sent</h1><p class="lead">I’ll answer to the email address you gave, as soon as I can. If you don’t see an answer, check your spam folder too.</p><p class="btns"><a class="btn primary" href="${up}docs/">Open the manual</a><a class="btn" href="${up}">Back to the home page</a></p></main>`,
});
const hire = (s, up, icon, h = 'h2') => `<div class="hire" id="custom-work"><div><${h}>Need something built for you?</${h}><p>I take on custom web apps and paid projects, documentation included. Tell me what you need.</p>${s.contactForm ? `<a class="btn primary" href="${up}contact/?topic=3#write" data-topic="3">${icon('mail', up)}Tell me what you need</a></div>` : `<a class="btn primary" href="${mail(s, 'Custom work', ['What I need built:', 'Who will use it:', 'Documentation needed:', 'When I need it:', 'Budget, if you have one:'])}">${icon('mail', up)}Tell me what you need</a></div>`}
<ul>${HIRE.map(([i, t, d]) => `<li>${icon(i, up)}<span><b>${t}</b>${d}</span></li>`).join('')}</ul></div>`;
const demoBtn = (s, up, cls = '') => s.demoUrl ? `<a class="btn ${cls}" href="${s.demoUrl}" rel="noopener">Try the live demo</a>` : `<a class="btn ${cls}" href="${up}demo/">Live demo: coming soon</a>`;

export const home = ({ site: s, shot, icon, scene, out }) => ({
  title: `Free College Management System in Node.js with Source Code | ${s.name}`,
  description: 'Download a free college management system project in Node.js and SQLite, with full source code, eight user roles, demo data, ER diagram and a step-by-step manual.',
  data: [(url) => ({ '@type': 'WebSite', name: s.name, url }), (url) => ({ '@type': 'SoftwareApplication', name: s.name, url, description: 'Free, open source college management system: notes, printing, canteen, complaints and class elections.', applicationCategory: 'EducationalApplication', operatingSystem: 'Windows, macOS, Linux', softwareVersion: s.version, dateModified: s.updated, license: 'https://opensource.org/license/mit', downloadUrl: `${s.siteUrl}/downloads/${s.zip}`, screenshot: `${s.siteUrl}/shots/role-admin.webp`, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } })],
  body: (up) => `<main id="main">
<div class="hero"><div class="wrap"><div class="hero-top"><div><h1>Free college management system with full source code</h1>
<p class="lead">${s.name} handles notes, printing, canteen orders, complaints and class elections. It is built with Node.js and SQLite, comes filled with demo data, and starts with a double-click. Add your own name, logo and colours to make it yours.</p>
<div class="btns"><a class="btn primary" href="${up}download/">Download free (${s.zipSize})</a>${demoBtn(s, up)}</div>
<p class="fine">Windows, Mac and Linux. MIT licence. No sign-up.</p></div>
${campus(up)}</div>
<fieldset class="roles"><legend>See the portal as each person sees it</legend><div class="pick">${ROLES.map((r, i) => `<input type="radio" name="role" id="r${i + 1}"${i ? '' : ' checked'}>`).join('')}${ROLES.map((r, i) => `<label for="r${i + 1}">${icon(r.icon, up)}${r.name}</label>`).join('')}</div>
${ROLES.map((r, i) => `<div class="view v${i + 1}"><p>${r.text}</p>${shot(`role-${r.id}`, `${r.name} screen in ${s.name}`, up, i ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"')}</div>`).join('')}</fieldset></div></div>

<section class="band" id="features"><div class="wrap"><h2>What’s inside</h2><p class="intro">Six working parts, all joined up. The administrator can switch off any of the first five, so a smaller project can use only what it needs.</p>
<div class="panels">${FEATURES.map((f) => `<section class="feature c-${f.id}" id="${f.id}"><h3>${icon(f.icon, up, 'chip')}${f.name}</h3><div class="art">${scene(f.id, up)}</div><p>${f.text}</p><a href="${up}${f.doc}">${f.how}</a></section>`).join('')}</div></div></section>

${brandSection(s, up, icon)}

<section class="guide" id="project"><div class="wrap"><h2>Turn it into your mini project</h2><p class="intro">Six stops from the first run to the viva. Each one opens the guide you need, and the code is small enough to explain: about 25 files and one library.</p>
<ol class="road">${ROADMAP.map((x) => `<li><a href="${up}${x.doc}">${icon(x.icon, up)}<b>${x.title}</b></a><p>${x.text}</p></li>`).join('')}</ol>
<div class="split"><div><h3>Ready for you</h3><ul class="ticks">${[['ER diagram and every table', 'docs/database/'], ['Architecture, explained simply', 'docs/how-it-works/'], ['Facts for your report', 'docs/mini-project/#facts-for-your-report'], ['Viva questions with answers', 'docs/viva-questions/'], ['A coding tutorial', 'docs/change-the-code/']].map(([t, h]) => `<li>${icon('check', up)}<a href="${up}${h}">${t}</a></li>`).join('')}</ul></div>
<div><h3>Yours to add</h3><ul class="ticks add">${['One or two features of your own', 'A test for each one', 'Your own screenshots', 'The report, in your own words', 'Your own name, logo and colours'].map((t) => `<li>${icon('plus', up)}${t}</li>`).join('')}</ul></div>
<div class="effort"><h3>How much time do you have?</h3>${EFFORT.map(([n, t, h, ideas], i) => `<div class="e${i + 1}"><a href="${up}${h}">${n}<span>${t}</span></a><p>${ideas.join(', ')}</p></div>`).join('')}</div></div>
<div class="btns"><a class="btn primary" href="${up}docs/mini-project/">Open the project guide</a><a class="btn" href="${up}docs/database/">See the ER diagram</a></div></div></section>

<section class="band"><div class="wrap"><h2>Running on your computer in three steps</h2>
<ol class="steps"><li>${stepArt(0)}<h3>Install Node.js</h3><p>Get the LTS version from <a href="https://nodejs.org/en/download" rel="noopener">nodejs.org</a>. It is the only thing you need to install.</p></li><li>${stepArt(1)}<h3>Download and unzip</h3><p>Get the <a href="${up}download/">portal zip</a> and extract it to any folder. Everything it needs is inside.</p></li><li>${stepArt(2)}<h3>Double-click to start</h3><p>Open <b>start-windows.bat</b>, or <b>start-mac-linux.command</b>. Your browser opens on the sign-in page.</p></li></ol>
<p class="intro">Need more detail? Follow the pictures for <a href="${up}docs/install-windows/">Windows</a> or <a href="${up}docs/install-mac-linux/">Mac and Linux</a>.</p></div></section>

<section class="band"><div class="wrap"><h2>Who does what</h2><p class="intro">Eight kinds of people sign in. Each one sees only the parts that belong to their job.</p>
<ul class="key"><li><span class="dot m">${icon('circle-check', up)}</span>Runs it</li><li><span class="dot u">${icon('user', up)}</span>Uses it</li></ul>
<div class="scroll" tabindex="0" role="group" aria-label="Table of roles and modules"><table class="matrix"><thead><tr><th scope="col">Role</th>${FEATURES.map((f) => `<th scope="col" class="c-${f.id}">${icon(f.icon, up, 'chip')}${f.name.replace('Class e', 'E').replace(' and classes', '')}</th>`).join('')}</tr></thead><tbody>${ROLES.map((r) => `<tr><th scope="row"><a href="${up}${r.doc}">${icon(r.icon, up)}${r.name}</a></th>${[...r.uses].map((u, i) => `<td class="c-${FEATURES[i].id}"><span class="dot ${u === '-' ? 'none' : u}">${LEVEL[u][1] && icon(LEVEL[u][1], up)}<span class="sr">${LEVEL[u][0]}</span></span></td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="intro">Lecturers run elections for the class they guide. The manual has <a href="${up}docs/permissions/">every rule in detail</a>.</p></div></section>

<section class="band"><div class="wrap pair"><div><h2>Made for the phone in your pocket</h2><p>Students can do everything from a phone browser. There is no app to install.</p>
<div class="btns"><a class="btn" href="${up}docs/student-sign-in/">Read the student guide</a></div></div>
<ol class="phones">${[['phone-home', 'Student home page on a phone', 'See what’s new'], ['phone-canteen', 'Canteen menu on a phone', 'Order lunch'], ['phone-order', 'Pickup code for a canteen order on a phone', 'Show the code']].map(([n, a, t]) => `<li><b>${t}</b>${shot(n, a, up)}</li>`).join('')}</ol></div></section>

<section class="band"><div class="wrap"><h2>How it fits together</h2><p class="intro">Three layers, no framework and nothing hidden. Draw this in a viva and you have explained the whole system.</p>
<ol class="stack"><li class="c-printing">${icon('monitor', up, 'chip')}<h3>Browser</h3><p>Plain HTML, CSS and a little JavaScript</p></li><li class="c-notes">${icon('shield', up, 'chip')}<h3>Node.js server</h3><p>Checks who you are and what you may do, then builds the page</p></li><li class="c-canteen">${icon('database', up, 'chip')}<h3>SQLite database</h3><p>One file, created on the first start</p></li></ol>
<div class="split facts"><div><h3>Protected against</h3><ul class="ticks">${['Stolen passwords: they are hashed', 'SQL and script injection', 'Forged forms', 'Password guessing: sign-in attempts are limited', 'Unsafe uploads: files are checked'].map((t) => `<li>${icon('shield', up)}${t}</li>`).join('')}</ul></div>
<div><h3>Yours to change in Settings</h3><ul class="ticks">${['Name and logo', 'Brand colour', 'Currency', 'Date style and time zone', 'Modules on or off'].map((t) => `<li>${icon('check', up)}${t}</li>`).join('')}</ul></div>
<div><h3>Not included</h3><ul class="ticks add">${['Attendance', 'Exam marks', 'Fees', 'Timetables'].map((t) => `<li>${icon('plus', up)}${t}</li>`).join('')}</ul><p>They make good extensions for your own project.</p></div></div></div></section>

${s.contactEmail ? `<section class="band"><div class="wrap">${hire(s, up, icon)}</div></section>` : ''}

<section class="band"><div class="wrap"><h2>Questions people ask</h2><div class="qa">${QA.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>${s.contactEmail ? `<p class="stuck">${icon('mail', up)}<span>Your question isn’t here? <a href="${up}contact/">Ask a doubt or request a module</a>.</span></p>` : ''}</div></section>
${s.donateUrl ? `<section class="band" id="support"><div class="wrap"><div class="support"><div><h2>Did it help you?</h2><p>${s.name} grew out of a student’s own college project. It is free and stays free. If it saved you time, a donation of any size helps the next student. Nothing is locked if you don’t.</p><p>Feel free to contribute, so that we can keep all the systems up and running smoothly.${s.sourceUrl ? ` You can also <a href="${s.sourceUrl}" ${out}>help with the code</a>.` : ''}</p></div><ul class="ticks">${DONATE_FOR.map(([i, t]) => `<li>${icon(i, up)}${t}</li>`).join('')}</ul><div class="btns"><a class="btn primary" href="${s.donateUrl}" ${out} data-paid>${icon('heart', up)}Donate with PayPal</a>${s.developerUrl ? `<a class="btn" href="${s.developerUrl}" ${out}>${icon('github', up)}Developer on GitHub</a>` : ''}</div></div></div></section>` : ''}</main>`,
});

export const download = ({ site: s, render }, crumbs) => ({
  title: `Download Free College Management System Source Code | ${s.name}`,
  description: `Download ${s.name} ${s.version}, a free college management system in Node.js and SQLite. One ${s.zipSize} zip for Windows, Mac and Linux with source code and demo data.`,
  data: [crumbs([['Home', ''], ['Download', 'download/']])],
  body: (up) => `<main id="main" class="wrap page"><h1>Download ${s.name}</h1><p class="lead">One zip with the full source code, demo data and starters for Windows, Mac and Linux. No account or email needed.</p>
<div class="get"><h2>Version ${s.version}</h2><div class="btns"><a class="btn primary" href="${up}downloads/${s.zip}" download data-got>Download the zip (${s.zipSize})</a>${s.sourceUrl ? `<a class="btn" href="${s.sourceUrl}" rel="noopener">View the source code</a>` : ''}</div><p>You also need <a href="https://nodejs.org/en/download" rel="noopener">Node.js</a> 22.13 or newer. Choose the LTS version.</p><p>Free to use under the MIT licence, without a guarantee. See the <a href="${up}terms/">terms and disclaimer</a>.</p><p class="sum">SHA-256: ${s.sha}</p></div>
<ol class="steps">${['Install Node.js', 'Extract the zip', 'Double-click to start'].map((t, i) => `<li>${stepArt(i)}<h2>${t}</h2></li>`).join('')}</ol>
<div class="oses"><section><h2>Windows</h2><ol><li>Install Node.js.</li><li>Right-click the zip and choose <b>Extract All</b>.</li><li>Open the <b>campus-portal</b> folder and double-click <b>start-windows.bat</b>.</li></ol><p><a href="${up}docs/install-windows/">Windows guide</a></p></section>
<section><h2>Mac and Linux</h2><ol><li>Install Node.js.</li><li>Unzip the file and open a terminal in the <b>campus-portal</b> folder.</li><li>Run the starter:</li></ol><pre><code>sh start-mac-linux.command</code></pre><p><a href="${up}docs/install-mac-linux/">Mac and Linux guide</a></p></section>
<section><h2>Check the file (optional)</h2><p>To be sure the download is complete, compare its SHA-256 with the value above. In PowerShell:</p><pre><code>Get-FileHash ${s.zip}</code></pre><p>On Mac or Linux:</p><pre><code>shasum -a 256 ${s.zip}</code></pre></section>
<section><h2>What to do next</h2><p>Take the <a href="${up}docs/first-look/">first look</a>, then <a href="${up}docs/start-fresh/">make it your own</a>. For coursework, open the <a href="${up}docs/mini-project/">project guide</a>.</p></section></div></main>`,
});

const look = (id) => ROLES.find((r) => r.id === id).icon;
const WALKS = [
  ['student', 'Student', 'student', ['Open <b>Notes</b>, choose a title and select <b>Download</b>.', 'On the same page, choose a layout and select <b>Order print</b>.', 'Open <b>Canteen</b>, add two items, then place the order.', 'Open <b>Elections</b> and vote for a class representative.'], 'docs/student-notes/'],
  ['lecturer', 'Lecturer', 'lecturer', ['Open <b>Notes</b> and select <b>Upload notes</b>.', 'Choose a class, add a small PDF and save.', 'Open <b>Elections</b> to see nominations and results.'], 'docs/lecturer-notes/'],
  ['admin', 'Administrator', 'admin', ['Open <b>Settings</b>, change the name and brand colour, and save.', 'Open <b>Modules</b> and switch one off. It disappears from the menu.', 'Open <b>Students</b>, tick someone “Not activated” and issue a code.'], 'docs/branding/'],
  ['canteen', 'Canteen', 'canteen', ['Open <b>Canteen orders</b> and mark the oldest one as ready.', 'Type its pickup code to find it again.', 'Open <b>Menu</b> and mark a dish as sold out.'], 'docs/canteen-desk/'],
  ['print', 'Print desk', 'print', ['Open a set of notes that says “Closed, ready to print”.', 'Check how many copies of each kind are needed.', 'Select <b>Mark all as printed</b>.'], 'docs/print-desk/'],
  ['principal', 'Principal', 'principal', ['Open <b>Complaints</b> and choose the oldest one.', 'Set it to <b>In review</b> and write a reply.', 'Sign in as the student who sent it to see the reply arrive.'], 'docs/complaints-staff/'],
  ['hod', 'Head of department', 'hod', ['Open <b>Classes &amp; subjects</b> and change who teaches a subject.', 'Open <b>Elections</b> and approve a nomination.'], 'docs/elections-staff/'],
  ['facilities', 'Facilities', 'facilities', ['Open <b>Complaints</b>. Only complaints about facilities are listed.', 'Reply to one and mark it as resolved.'], 'docs/complaints-staff/'],
];
export const demo = ({ site: s, shot, icon, out }, crumbs) => ({
  title: `Demo Accounts and Tour of the College Management System | ${s.name}`,
  description: 'Try the college management system as a student, lecturer, HOD, principal, administrator, canteen, print desk or facilities user. Demo logins and a short tour for each role.',
  data: [crumbs([['Home', ''], ['Demo', 'demo/']])],
  body: (up) => `<main id="main" class="wrap page"><h1>Try it as all eight people</h1><p class="lead">${s.demoUrl ? 'Open the live demo and choose a role on the sign-in page. You get a private copy, so change anything you like. It is deleted 30 minutes after you stop using it, or after 3 hours at the latest. Please don’t enter real personal details.' : 'Download the portal and choose a role on the sign-in page. Everyone in the demo is made up, so change anything you like.'}</p>
${s.demoUrl ? '' : `<div class="call soon"><p><b>The live demo is coming soon.</b> Soon you’ll be able to try the portal here without installing anything. Until then, download it and use the accounts below on your own computer.</p>${s.donateUrl ? `<p>Feel free to <a href="${s.donateUrl}" ${out} data-paid>contribute</a>, so that we can keep all the systems up and running smoothly.</p>` : ''}</div>`}
<p class="btns">${s.demoUrl ? `<a class="btn primary" href="${s.demoUrl}" rel="noopener">Open the live demo</a>` : ''}<a class="btn${s.demoUrl ? '' : ' primary'}" href="${up}download/">${s.demoUrl ? 'Download it instead' : 'Download it'}</a></p>
<div class="scroll"><table class="list"><thead><tr><th scope="col">Role</th><th scope="col">Username</th><th scope="col">Password</th></tr></thead><tbody>${WALKS.map((w) => `<tr><td><a class="role" href="#${w[0]}">${icon(look(w[0]), up)}${w[1]}</a></td><td><code>${w[2]}</code></td><td><code>demo1234</code></td></tr>`).join('')}</tbody></table></div>
<p class="lead">To try student sign-up, choose <b>Activate your account</b> and enter register number <code>DEMO100</code> with code <code>TRYCAMPUS</code>.</p>
${WALKS.map(([k, n, , steps, doc]) => `<section class="walk" id="${k}"><div><h2>${icon(look(k), up, 'chip')}${n}</h2><ol>${steps.map((x) => `<li>${x}</li>`).join('')}</ol><p><a href="${up}${doc}">Read this part of the manual</a></p></div><figure class="shot"><a href="${up}shots/role-${k}.webp" data-zoom>${shot(`role-${k}`, `${n} screen`, up)}</a></figure></section>`).join('')}</main>`,
});

// Each choice opens the visitor's mail app with a subject and a few questions, so the first message has what is needed to answer it.
const ASKS = [
  ['notes', 'info', 'Ask a doubt', 'Stuck on installing, using or understanding the code? Say what you tried and what happened.', 'Doubt', ['My question:', 'What I tried:', 'What happened (paste any message you see):', 'Windows, Mac or Linux:'], 'Email your doubt', ['Many answers are already in', 'docs/troubleshooting/', 'fixing common problems']],
  ['elections', 'plus', 'Ask for a module', 'Need attendance, a timetable, a library or something else? Describe who would use it and how.', 'Module request', ['The module I would like:', 'Who would use it:', 'What it should do:', 'When I need it, if there is a date:'], 'Email your request', ['Want to build it yourself? See the', 'docs/change-the-code/', 'coding tutorial']],
  ['canteen', 'mail', 'Get other support', 'Hosting, setting it up for a college, a security problem, a correction or anything else.', 'Support', ['How can I help you with this portal:', 'College or project (optional):'], 'Email for support', ['Going online? Start with the', 'docs/host-online/', 'hosting guide']],
];
export const contact = ({ site: s, icon }, crumbs) => ({
  title: `Contact: Doubts, New Modules and Custom Work | ${s.name}`,
  description: `Write to the developer of ${s.name}, the free college management system: ask a doubt, request a module, get support or order a custom web app.`,
  data: [crumbs([['Home', ''], ['Contact', 'contact/']])],
  body: (up) => `<main id="main" class="wrap page"><h1>How can I help?</h1><p class="lead">${s.contactForm ? 'Use the form, or choose a topic below to write from your own email app.' : 'Choose what you need. Your email app opens with a few short questions to fill in.'}</p>
${s.contactForm ? writeForm(s, up, icon) : ''}<div class="panels">${ASKS.map(([c, i, t, d, subject, lines, button, [a, h, l]]) => `<section class="feature c-${c}"><h2>${icon(i, up, 'chip')}${t}</h2><p>${d}</p><p class="hint">${a} <a href="${up}${h}">${l}</a>.</p><a class="btn solid" href="${mail(s, subject, lines)}">${icon('mail', up)}${button}</a></section>`).join('')}</div>
${hire(s, up, icon)}
<p class="lead">${s.contactForm ? 'You can also write to' : 'No email app on this device? Write to'} <b class="addr">${s.contactEmail}</b> <button type="button" class="linky" data-copy="${s.contactEmail}">Copy the address</button></p>
<p class="lead">Please never send passwords, activation codes or real student records. See the <a href="${up}privacy/">privacy page</a>.</p></main>`,
});

const LEGAL = {
  terms: ['Terms and disclaimer', 'Terms of Use and Disclaimer', 'The terms for using this free college management system, its demo and downloads: no guarantee, who is responsible for a copy, donations and custom work.'],
  privacy: ['Privacy', 'Privacy Policy', 'What happens to your information on this website and in the live demo: no tracking or analytics, temporary demo data, and how emails and donations are handled.'],
};
export const legal = ({ site: s, render }, crumbs, id, md) => ({
  title: `${LEGAL[id][1]} | ${s.name}`, description: LEGAL[id][2], data: [crumbs([['Home', ''], [LEGAL[id][0], `${id}/`]])],
  body: (up) => `<main id="main" class="wrap page legal"><article><h1>${LEGAL[id][0]}</h1>${render(md, up).html}${s.contactEmail ? `<h2>Questions</h2><p>Write to <a href="mailto:${s.contactEmail}">${s.contactEmail}</a>.</p>` : ''}<p>See also: ${id === 'terms' ? `<a href="${up}privacy/">Privacy</a>` : `<a href="${up}terms/">Terms and disclaimer</a>`}</p></article></main>`,
});

export const notFoundPage = ({ site: s }) => ({
  title: `Page not found | ${s.name}`, description: 'This page does not exist.',
  body: (up) => `<main id="main" class="wrap page"><h1>We couldn’t find that page</h1><p class="lead">The address may be mistyped, or the page may have moved.</p><p class="btns"><a class="btn primary" href="${up}">Go to the home page</a><a class="btn" href="${up}docs/">Open the manual</a></p></main>`,
});
