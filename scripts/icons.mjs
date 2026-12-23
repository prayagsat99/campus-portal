// Rebuilds public/icons.svg from lucide-static:  node scripts/icons.mjs <path-to-lucide-static>
import { readFileSync, writeFileSync } from 'node:fs';
const names = 'layout-dashboard users user graduation-cap briefcase book-open file-text printer utensils shopping-cart receipt message-square vote settings log-out menu x plus search download upload check chevron-right chevron-left circle-alert circle-check info trash-2 pencil key-round clock credit-card qr-code building-2 user-plus arrow-left calendar shield eye-off lock toggle-right power'.split(' ');
const dir = process.argv[2];
const out = names.map((n) => {
  const body = readFileSync(`${dir}/icons/${n}.svg`, 'utf8').replace(/<!--[\s\S]*?-->/g, '').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/\s+/g, ' ').trim();
  return `<symbol id="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</symbol>`;
});
writeFileSync('public/icons.svg', `<svg xmlns="http://www.w3.org/2000/svg">${out.join('')}</svg>\n`);
