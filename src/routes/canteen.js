import qrcode from 'qrcode-generator';
import { route, notFound } from '../http.js';
import { html, raw } from '../html.js';
import { all, get, run, val, tx } from '../db.js';
import { config } from '../config.js';
import { page, head, field, button, link, errorNote, post, table, empty, status, badge, check, icon, mediaUrl, note, pager, pageOf, PAGE, tabs } from '../ui.js';
import { saveImage, remove } from '../storage.js';
import { uniqueCode, cleanCode } from '../auth.js';
import { onlineEnabled, startPayment, payLink } from '../payments.js';
import { payChoice, codeForm, collectLabel } from './notes.js';
import { dateTime, money, plural, toMajor, toMinor } from '../format.js';

const EATER = { roles: ['student', 'staff'], module: 'canteen' }, KITCHEN = { roles: ['canteen', 'admin'], module: 'canteen' };
const MAX = 10;
const picture = (i) => i.image ? html`<img src="${mediaUrl(i.image)}" alt="" width="480" height="360" loading="lazy" decoding="async">` : html`<div class="ph">${icon('utensils')}</div>`;
const diet = (i) => html`<span class="diet ${i.veg ? '' : 'non'}">${i.veg ? 'Veg' : 'Non-veg'}</span>`;
const cart = (u) => all('SELECT i.*, c.qty FROM cart_items c JOIN menu_items i ON i.id = c.item_id WHERE c.user_id = ? ORDER BY i.name', u.id);
const sum = (rows) => rows.reduce((a, i) => a + i.price * i.qty, 0);
const qtySelect = (id, value, label) => html`<label class="sr" for="${id}">${label}</label><select id="${id}" name="qty">${Array.from({ length: MAX }, (_, n) => html`<option${n + 1 === value ? raw(' selected') : ''}>${n + 1}</option>`)}</select>`;

route('GET', '/canteen', EATER, (ctx) => {
  const items = all('SELECT * FROM menu_items ORDER BY category, available DESC, name'), basket = cart(ctx.user), inCart = new Map(basket.map((b) => [b.id, b.qty])), diets = ctx.query.get('diet') === 'veg';
  const groups = Map.groupBy(items.filter((i) => !diets || i.veg), (i) => i.category);
  return page(ctx, 'Canteen', html`${head('Canteen', { sub: 'Order ahead, then collect with your pickup code.', actions: link('/orders', 'My orders', { ic: 'receipt' }) })}${tabs([['/canteen', 'Everything', 'all'], ['/canteen?diet=veg', 'Vegetarian', 'veg']], diets ? 'veg' : 'all')}
${groups.size ? [...groups].map(([cat, list]) => html`<section class="menu-sec"><h2>${cat}</h2><div class="menu">${list.map((i) => html`<article class="dish${i.available ? '' : ' off'}" id="item-${i.id}">${picture(i)}<div class="dish-body"><div><h3>${i.name}</h3><div class="dish-meta">${diet(i)}<span class="price">${money(i.price)}</span></div></div>
${i.available ? post(`/cart/${i.id}${diets ? '?diet=veg' : ''}`, html`${qtySelect(`q${i.id}`, 1, `Quantity of ${i.name}`)}${button(inCart.has(i.id) ? `Add more (${inCart.get(i.id)})` : 'Add', { ic: 'plus' })}`, 'qty') : badge('Sold out today')}</div></article>`)}</div></section>`) : empty('utensils', 'The menu is empty', 'Check back later.')}
${basket.length > 0 && html`<div class="cart-bar"><span><b>${money(sum(basket))}</b> for ${plural(basket.reduce((a, b) => a + b.qty, 0), 'item')}</span>${link('/cart', 'View cart', { ic: 'shopping-cart' })}</div>`}`);
});
route('POST', '/cart/:id', EATER, (ctx) => {
  const id = Number(ctx.params.id) || 0, qty = Number(ctx.f('qty')), to = ctx.query.get('from') === 'cart' ? '/cart' : `/canteen${ctx.query.get('diet') === 'veg' ? '?diet=veg' : ''}#item-${id}`;
  if (!Number.isInteger(qty) || qty < 0 || qty > MAX) return ctx.go(to, `Choose between 1 and ${MAX}.`, 'error');
  if (qty === 0) { run('DELETE FROM cart_items WHERE user_id = ? AND item_id = ?', ctx.user.id, id); return ctx.go(to); }
  if (!get('SELECT 1 FROM menu_items WHERE id = ? AND available = 1', id)) return ctx.go(to, 'That item is sold out.', 'error');
  run(`INSERT INTO cart_items VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET qty = ${to === '/cart' ? 'excluded.qty' : `min(${MAX}, qty + excluded.qty)`}`, ctx.user.id, id, qty);
  return ctx.go(to);
});
route('GET', '/cart', EATER, (ctx) => {
  const rows = cart(ctx.user), off = rows.some((r) => !r.available);
  return page(ctx, 'Cart', html`${head('Your cart', { back: ['/canteen', 'Canteen'] })}${rows.length ? html`<div class="split"><section class="card"><ul class="rows">${rows.map((i) => html`<li><div><b>${i.name}</b><small>${money(i.price)} each</small>${!i.available && badge('Sold out, please remove', 'bad')}</div><div class="actions">${i.available ? html`<form method="post" action="/cart/${i.id}?from=cart" class="qty"><label class="sr" for="c${i.id}">Quantity of ${i.name}</label><select id="c${i.id}" name="qty" data-submit>${Array.from({ length: MAX }, (_, n) => html`<option${n + 1 === i.qty ? raw(' selected') : ''}>${n + 1}</option>`)}</select><noscript>${button('Update')}</noscript></form>` : ''}<b class="num">${money(i.price * i.qty)}</b><form method="post" action="/cart/${i.id}?from=cart"><button class="btn quiet square" name="qty" value="0" aria-label="Remove ${i.name}">${icon('trash-2')}</button></form></div></li>`)}</ul><p class="total"><span>Total</span><span class="num">${money(sum(rows))}</span></p></section>
<form method="post" action="/checkout" class="card form"><h2>Place your order</h2>${payChoice()}<input type="hidden" name="total" value="${sum(rows)}">${off && note('bad', html`<p>Remove sold-out items to continue.</p>`)}<button class="btn primary wide"${off ? raw(' disabled') : ''}>Place order</button></form></div>` : empty('shopping-cart', 'Your cart is empty', 'Pick something from the menu to get started.', link('/canteen', 'See the menu', { kind: 'primary' }))}`);
});
route('POST', '/checkout', EATER, (ctx) => {
  const online = ctx.f('pay') === 'online';
  if (online && !onlineEnabled()) return ctx.go('/cart', 'Online payment is switched off. Choose cash.', 'error');
  // Prices always come from the menu. The posted total is only used to notice a change since the cart was shown.
  const out = tx(() => {
    const rows = cart(ctx.user), amount = sum(rows);
    if (!rows.length) return { error: 'Your cart is empty.' };
    if (rows.some((r) => !r.available)) return { error: 'Something in your cart has sold out. Remove it to continue.' };
    if (Number(ctx.f('total')) !== amount) return { error: `Prices changed while you were ordering. The new total is ${money(amount)}.` };
    const code = uniqueCode('food_orders');
    const id = Number(run('INSERT INTO food_orders (code, user_id, amount, pay_method, status, created_at) VALUES (?, ?, ?, ?, ?, ?)', code, ctx.user.id, amount, online ? 'online' : 'cash', online ? 'unpaid' : 'queued', Date.now()).lastInsertRowid);
    rows.forEach((r, n) => run('INSERT INTO food_order_items VALUES (?, ?, ?, ?, ?)', id, n, r.name, r.price, r.qty));
    run('DELETE FROM cart_items WHERE user_id = ?', ctx.user.id);
    return { to: online ? startPayment('food', { id, user_id: ctx.user.id, amount }) : `/orders/${code}`, online };
  });
  return out.error ? ctx.go('/cart', out.error, 'error') : out.online ? ctx.go(out.to) : ctx.go(out.to, 'Order placed. We’re preparing it now.');
});

const itemsOf = (ids) => Map.groupBy(all('SELECT * FROM food_order_items WHERE order_id IN (SELECT value FROM json_each(?)) ORDER BY order_id, line', JSON.stringify(ids)), (i) => i.order_id);
const summary = (items = []) => items.map((i) => `${i.qty} × ${i.name}`).join(', ');
route('GET', '/orders', EATER, (ctx) => {
  const total = val('SELECT count(*) FROM food_orders WHERE user_id = ?', ctx.user.id), rows = all('SELECT * FROM food_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', ctx.user.id, PAGE, (pageOf(ctx) - 1) * PAGE), items = itemsOf(rows.map((r) => r.id));
  return page(ctx, 'My orders', html`${head('My orders', { actions: link('/canteen', 'Order food', { kind: 'primary', ic: 'utensils' }) })}${rows.length ? html`${table([['Order', (o) => html`<a class="code" href="/orders/${o.code}">${o.code}</a>`, { main: true }], ['Items', (o) => summary(items.get(o.id))], ['Placed', (o) => html`<span class="nowrap">${dateTime(o.created_at)}</span>`], ['Total', (o) => money(o.amount), { num: true }], ['Status', (o) => status(o.status)]], rows, 'My canteen orders')}${pager(ctx, total)}` : empty('receipt', 'No orders yet', 'Your canteen orders will show up here.', link('/canteen', 'See the menu', { kind: 'primary' }))}`);
});
const KITCHEN_ROLES = ['canteen', 'admin'];
function qr(ctx, code) {
  const q = qrcode(0, 'M'), base = config.publicUrl || `${ctx.res.hasHeader('strict-transport-security') ? 'https' : 'http'}://${ctx.req.headers.host}`;
  q.addData(`${base}/orders/${code}`); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return html`<svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code for order ${code}" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
route('GET', '/orders/:code', { module: 'canteen' }, (ctx) => {
  const code = cleanCode(ctx.params.code);
  // Canteen staff who scan a customer's QR code land here and go straight to the order.
  if (KITCHEN_ROLES.includes(ctx.user.role)) return ctx.go(`/kitchen?code=${code}`);
  const o = get('SELECT * FROM food_orders WHERE code = ? AND user_id = ?', code, ctx.user.id) ?? notFound('We couldn’t find that order.'), items = itemsOf([o.id]).get(o.id), pay = o.status === 'unpaid' && onlineEnabled() && payLink('food', o.id);
  return page(ctx, `Order ${o.code}`, html`${head('Your order', { back: ['/orders', 'My orders'] })}<article class="ticket"><div class="ticket-code">${['queued', 'ready'].includes(o.status) && qr(ctx, o.code)}<p class="code">${o.code}</p>${status(o.status)}</div><div class="ticket-info"><p>${{ unpaid: 'Finish the payment to send this order to the kitchen.', queued: 'The kitchen is preparing your food. Show this code when you collect it.', ready: 'Your food is ready. Show this code at the counter.', collected: 'Collected. Enjoy your meal!', cancelled: 'This order was cancelled.' }[o.status]}</p>
<div><ul class="rows">${items.map((i) => html`<li><span>${i.qty} × ${i.name}</span><span class="num">${money(i.price * i.qty)}</span></li>`)}</ul><p class="total"><span>Total</span><span class="num">${money(o.amount)}</span></p></div><p class="soft">Placed ${dateTime(o.created_at)}. ${o.paid ? o.pay_method === 'online' ? 'Paid online (demo).' : 'Paid in cash.' : o.pay_method === 'cash' && o.status !== 'cancelled' ? 'Pay in cash when you collect.' : ''}</p>
${!o.paid && ['unpaid', 'queued'].includes(o.status) && html`<div class="actions">${pay && link(pay, 'Pay now', { kind: 'primary', ic: 'credit-card' })}${post(`/orders/${o.code}/cancel`, button('Cancel order', { confirm: 'Cancel this order?', danger: true }))}</div>`}</div></article>`);
});
route('POST', '/orders/:code/cancel', EATER, (ctx) => { const c = cleanCode(ctx.params.code); return run("UPDATE food_orders SET status = 'cancelled' WHERE code = ? AND user_id = ? AND paid = 0 AND status IN ('unpaid','queued')", c, ctx.user.id).changes ? ctx.go(`/orders/${c}`, 'Order cancelled.') : ctx.go(`/orders/${c}`, 'This order can’t be cancelled any more.', 'error'); });

// ---- Kitchen
route('GET', '/kitchen', KITCHEN, (ctx) => {
  const code = cleanCode(ctx.query.get('code')), Q = 'SELECT o.*, u.name AS customer FROM food_orders o JOIN users u ON u.id = o.user_id';
  const found = code && get(`${Q} WHERE o.code = ?`, code), live = all(`${Q} WHERE o.status IN ('queued','ready') ORDER BY o.created_at LIMIT 200`), items = itemsOf([...live, ...(found ? [found] : [])].map((o) => o.id));
  const card = (o) => html`<article class="card"><div class="card-head"><h3 class="code">${o.code}</h3>${status(o.status)}</div><p class="soft">${o.customer}, ${dateTime(o.created_at)}</p><ul>${items.get(o.id)?.map((i) => html`<li><b class="num">${i.qty} ×</b> ${i.name}</li>`)}</ul>${o.status === 'queued' ? post(`/kitchen/${o.id}`, button('Mark as ready', { name: 'to', value: 'ready', kind: 'wide', ic: 'check' })) : o.status === 'ready' ? post(`/kitchen/${o.id}`, button(collectLabel(o), { name: 'to', value: 'collected', kind: 'primary wide' })) : ''}</article>`;
  const group = (s) => live.filter((o) => o.status === s);
  return page(ctx, 'Canteen orders', html`${head('Canteen orders', { sub: 'Oldest orders first.', actions: link('/kitchen', 'Refresh') })}<div class="stack"><section class="card">${codeForm('/kitchen', 'Pickup code')}${code && !found && note('bad', html`<p>No order has the code ${code}.</p>`)}${found && html`<div class="queue">${card(found)}</div>`}</section>
${live.length ? [['queued', 'To prepare'], ['ready', 'Waiting to be collected']].map(([s, l]) => group(s).length > 0 && html`<section class="stack"><h2>${l} (${group(s).length})</h2><div class="queue">${group(s).map(card)}</div></section>`) : empty('receipt', 'No open orders', 'New orders appear here. Refresh to check.')}</div>`);
});
route('POST', '/kitchen/:id', KITCHEN, (ctx) => {
  const id = Number(ctx.params.id) || 0, ok = ctx.f('to') === 'ready' ? run("UPDATE food_orders SET status = 'ready' WHERE id = ? AND status = 'queued'", id).changes : run("UPDATE food_orders SET status = 'collected', paid = 1 WHERE id = ? AND status = 'ready'", id).changes;
  return ok ? ctx.go('/kitchen', ctx.f('to') === 'ready' ? 'Order is ready to collect.' : 'Order handed over.') : ctx.go('/kitchen', 'That order has already moved on.', 'error');
});

// ---- Menu
route('GET', '/menu', KITCHEN, (ctx) => {
  const rows = all('SELECT * FROM menu_items ORDER BY category, name');
  return page(ctx, 'Menu', html`${head('Menu', { sub: plural(rows.length, 'item'), actions: link('/menu/new', 'Add item', { kind: 'primary', ic: 'plus' }) })}${rows.length ? table([['Item', (i) => html`<a href="/menu/${i.id}">${i.name}</a><small>${i.category}</small>`, { main: true }], ['Diet', diet], ['Price', (i) => money(i.price), { num: true }], ['Today', (i) => i.available ? badge('Available', 'good') : badge('Sold out', 'warn')], ['Actions', (i) => html`<div class="actions">${post(`/menu/${i.id}/toggle`, button(i.available ? 'Mark sold out' : 'Mark available', { kind: 'small' }))}${link(`/menu/${i.id}`, 'Edit', { kind: 'small' })}</div>`, { act: true }]], rows, 'Menu items') : empty('utensils', 'No items yet', 'Add the food you serve.', link('/menu/new', 'Add item', { kind: 'primary' }))}`);
});
const itemForm = (ctx, v, errors, id) => page(ctx, id ? 'Edit item' : 'Add item', html`${head(id ? 'Edit item' : 'Add item', { back: ['/menu', 'Menu'] })}${errorNote(errors)}<div class="stack"><form method="post" action="${id ? `/menu/${id}` : '/menu/new'}" enctype="multipart/form-data" class="card form"><div class="grid2">${field({ name: 'name', label: 'Name', value: v.name, error: errors?.name, attrs: { required: true, maxlength: 60 } })}${field({ name: 'category', label: 'Category', value: v.category, error: errors?.category, attrs: { required: true, maxlength: 30, list: 'cats' } })}<datalist id="cats">${all('SELECT DISTINCT category FROM menu_items ORDER BY category').map((c) => html`<option value="${c.category}">`)}</datalist>
${field({ name: 'price', label: `Price (${ctx.settings.currency})`, value: v.price, error: errors?.price, attrs: { required: true, inputmode: 'decimal' } })}${field({ name: 'veg', label: 'Diet', value: v.veg, options: [[1, 'Vegetarian'], [0, 'Non-vegetarian']] })}</div>${v.image && html`<img src="${mediaUrl(v.image)}" alt="Current picture" width="160" height="120">`}${field({ name: 'image', label: 'Picture', type: 'file', error: errors?.image, hint: 'JPG, PNG or WebP. Large pictures are shrunk for you.', attrs: { accept: 'image/png,image/jpeg,image/webp', 'data-shrink': 640 } })}${check({ name: 'available', label: 'Available today', checked: v.available })}<div class="actions">${button(id ? 'Save changes' : 'Add item', { kind: 'primary' })}</div></form>${id && post(`/menu/${id}/delete`, button('Delete item', { danger: true, ic: 'trash-2', confirm: `Delete ${v.name} from the menu?` }))}</div>`);
const item = (ctx) => get('SELECT * FROM menu_items WHERE id = ?', Number(ctx.params.id) || 0) ?? notFound('We couldn’t find that item.');
async function saveItem(ctx, old) {
  const v = { name: ctx.f('name', 60), category: ctx.f('category', 30), price: ctx.f('price', 12), veg: ctx.f('veg') === '0' ? 0 : 1, available: ctx.f('available') ? 1 : 0, image: old?.image ?? null }, e = {}, price = toMinor(v.price);
  if (!v.name) e.name = 'Enter a name.'; if (!v.category) e.category = 'Enter a category.';
  if (!(price > 0)) e.price = 'Enter a price, such as 45 or 45.50.';
  const img = Object.keys(e).length ? {} : await saveImage(ctx.form.get('image')); if (img.error) e.image = img.error;
  if (Object.keys(e).length) return { status: 422, body: itemForm(ctx, v, e, old?.id) };
  const args = [v.name, v.category, price, v.veg, v.available, img.key ?? v.image];
  if (old) { run('UPDATE menu_items SET name = ?, category = ?, price = ?, veg = ?, available = ?, image = ? WHERE id = ?', ...args, old.id); if (img.key) remove(old.image); } else run('INSERT INTO menu_items (name, category, price, veg, available, image) VALUES (?, ?, ?, ?, ?, ?)', ...args);
  return ctx.go('/menu', `${v.name} is saved.`);
}
route('GET', '/menu/new', KITCHEN, (ctx) => itemForm(ctx, { veg: 1, available: 1 }));
route('POST', '/menu/new', { ...KITCHEN, upload: true }, (ctx) => saveItem(ctx));
route('GET', '/menu/:id', KITCHEN, (ctx) => { const i = item(ctx); return itemForm(ctx, { ...i, price: toMajor(i.price) }, null, i.id); });
route('POST', '/menu/:id', { ...KITCHEN, upload: true }, (ctx) => saveItem(ctx, item(ctx)));
route('POST', '/menu/:id/toggle', KITCHEN, (ctx) => { const i = item(ctx); run('UPDATE menu_items SET available = 1 - available WHERE id = ?', i.id); return ctx.go('/menu', `${i.name} is ${i.available ? 'sold out' : 'available'}.`); });
route('POST', '/menu/:id/delete', KITCHEN, (ctx) => { const i = item(ctx); run('DELETE FROM menu_items WHERE id = ?', i.id); remove(i.image); return ctx.go('/menu', `${i.name} is deleted.`); });
