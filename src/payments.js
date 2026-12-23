/*
 * DEMO PAYMENTS. NOT CONNECTED TO A REAL PAYMENT GATEWAY.
 *
 * Nothing here moves money. To take real payments, replace the /pay routes in
 * src/routes/pay.js with your provider's hosted checkout:
 *   1. In startPayment(), create an order with the provider for `amount` (already in minor units).
 *   2. Send the customer to the provider's page. Never collect card details in this app.
 *   3. Call settlePayment(id) ONLY from the provider's webhook, after verifying its signature
 *      and checking that the paid amount and currency match the payments row.
 */
import { randomBytes } from 'node:crypto';
import { get, run, tx, settings } from './db.js';

export const onlineEnabled = () => settings().online_payments === 'demo';
const TABLE = { food: 'food_orders', print: 'print_orders' };

/** Call inside the transaction that creates the order. Returns the page to send the customer to. */
export function startPayment(kind, order) {
  const id = randomBytes(12).toString('hex');
  run("INSERT INTO payments (id, user_id, kind, order_id, amount, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)", id, order.user_id, kind, order.id, order.amount, Date.now());
  return `/pay/${id}`;
}
/** Marks a payment and its order as paid. Safe to call twice; returns false if there was nothing to do. */
export const settlePayment = (id) => tx(() => {
  const p = get('SELECT * FROM payments WHERE id = ?', id);
  if (!p || p.status === 'paid') return false;
  if (!run(`UPDATE ${TABLE[p.kind]} SET paid = 1, status = 'queued' WHERE id = ? AND status = 'unpaid'`, p.order_id).changes) return false;
  run("UPDATE payments SET status = 'paid' WHERE id = ?", id);
  return true;
});
export const orderOf = (p) => get(`SELECT * FROM ${TABLE[p.kind]} WHERE id = ?`, p.order_id);
export const payLink = (kind, orderId) => { const p = get("SELECT id FROM payments WHERE kind = ? AND order_id = ? AND status <> 'paid'", kind, orderId); return p && `/pay/${p.id}`; };
