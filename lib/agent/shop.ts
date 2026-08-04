/** Env-driven shop facts for the natural-language sales assistant */

export function shopName(): string {
  return process.env.SHOP_NAME || 'WhatsApp Fashion Shop';
}

export function shopUpi(): string {
  return process.env.SHOP_UPI_ID || 'shop@upi';
}

export function shopCity(): string {
  return (process.env.SHOP_CITY || '').trim();
}

export function shopDeliveryNote(): string {
  return (
    process.env.SHOP_DELIVERY_NOTE ||
    'COD available across India; typical delivery 3–5 working days after confirmation.'
  );
}

export function shopPolicyNote(): string {
  return (
    process.env.SHOP_POLICY_NOTE ||
    'Sizes/exchange: message us on this number after delivery within 2 days (as tagged).'
  );
}

export function getShopFactsBlock(): string {
  const city = shopCity();
  return [
    `Shop: ${shopName()}`,
    city ? `City: ${city}` : null,
    `UPI: ${shopUpi()}`,
    `Delivery: ${shopDeliveryNote()}`,
    `Policy: ${shopPolicyNote()}`,
    'Currency: INR (₹)',
    'Payment: UPI or COD at checkout',
  ]
    .filter(Boolean)
    .join('\n');
}

export function shopInfoMessage(): string {
  const city = shopCity();
  return [
    `🏪 *${shopName()}*`,
    city ? `📍 ${city}` : null,
    '',
    `💳 *UPI:* \`${shopUpi()}\``,
    `📦 *Delivery:* ${shopDeliveryNote()}`,
    `🔁 *Policy:* ${shopPolicyNote()}`,
    '',
    '_Shopping: *catalog* | product code | *cart* | *checkout*_',
  ]
    .filter((line) => line !== null)
    .join('\n');
}
