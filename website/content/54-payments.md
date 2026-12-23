---
title: Take real payments
nav: Real payments
summary: What a developer must add before money can move.
group: Host it online
description: The college management system includes a clearly labelled demo payment page. How a developer can replace it with a real payment gateway safely.
---
The portal can’t take real online payments as it comes. The payment page is a demo and says so. Cash on collection works fully.

> **Warning.** Don’t change the wording on the demo page to make it look real. People would believe that they had paid.

## What to do

You need a developer and an account with a payment provider.

1. In `src/payments.js`, change `startPayment()` so that it creates an order with your provider for the same amount.
2. Send the customer to the provider’s own payment page. Never ask for card details inside the portal.
3. Add a route that receives the provider’s message about the payment, often called a webhook. Check its signature.
4. Check that the amount and currency match the row in the `payments` table. Only then call `settlePayment()`.
5. Remove the demo buttons in `src/routes/pay.js`.
6. Keep the provider’s secret keys in environment variables, never in the code.

Test with the provider’s test mode first. Also decide how refunds work: the portal doesn’t handle them.
