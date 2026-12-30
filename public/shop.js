// A shop: the Game Master says what is on the shelf, and the players spend their gold.
import { html, useState } from './vendor/preact-htm.js';
import { act, Dialog, NumberField, Thing, toast } from './ui.js';
import { Magic, MagicPicker } from './library.js';

/** What a village shop has, with the prices from the 5E rules in whole gold coins. */
const COMMON = [['Healing Potion', 50, 3], ['Rope', 1, 5], ['Torch', 1, 20], ['Bread and cheese for a day', 1, 20], ['Lantern', 5, 3], ['Crowbar', 2, 2], ['Healer’s Kit', 5, 2], ['Dagger', 2, 4], ['Shortsword', 10, 2], ['Longsword', 15, 2], ['Shortbow', 25, 1], ['Leather Armor', 10, 2]].map(([name, price, qty]) => ({ name, price, qty }));
/** What a magic item costs, from common to legendary. Nobody sells an artifact. */
const MAGIC = [100, 400, 4000, 40000, 200000];

/** The shelf, for one hero. */
export function ShopFront({ shop, hero: h, brief, onClose }) {
  const buy = async (g) => { if (await act('buy', { hero: h.id, good: g.name })) toast(`${g.name} is in ${h.name}’s bag.`); };
  return html`<${Dialog} title=${shop.name} onClose=${onClose}><div class="stack"><p role="status">${h.name} has <strong>${h.gold} gold</strong>.</p>
    ${shop.goods.length ? html`<ul class="gear">${shop.goods.map((g) => html`<li key=${g.name}><${Thing} name=${g.name} /><div><span>${g.name}</span><span class="skill-help">${g.qty ? `${g.price} gold each, ${g.qty} left` : 'Sold out'}</span><${Magic} name=${g.name} brief=${brief} /></div><button type="button" class="btn" disabled=${!g.qty || h.gold < g.price} aria-label=${`Buy ${g.name} for ${g.price} gold`} onClick=${() => buy(g)}>${g.qty && h.gold < g.price ? 'Too dear' : 'Buy'}</button></li>`)}</ul>` : html`<p class="muted">The shelves are empty.</p>`}
    <p class="muted">Want a better price, or something else? Ask the shopkeeper, out loud.</p></div></${Dialog}>`;
}

/** The part of the Things tab that opens the box. */
export const ShopBlock = ({ game, open }) => html`<section class="block"><h2>A shop</h2><p>${game.shop?.open ? `${game.shop.name} is open. The players can buy things on their screens.` : 'Pick what it sells, and the players spend their gold.'}</p><button type="button" class="btn" onClick=${open}>${game.shop ? 'Look after the shop' : 'Set up a shop'}</button></section>`;

/** Where the Game Master fills the shelf. */
export function ShopKeeper({ game, teach, onClose }) {
  const shop = game.shop ?? { name: 'The shop', goods: [], open: false }, [item, setItem] = useState(''), [price, setPrice] = useState('5'), put = (...goods) => act('shop', { goods });
  const add = async (e) => { e.preventDefault(); if (!item.trim()) return toast('Type what it sells.'); if (await put({ name: item, price: Number(price), qty: 3 })) setItem(''); };
  return html`<${Dialog} title="A shop" wide onClose=${onClose}><div class="stack">
    ${teach && html`<p class="lesson"><strong>Be the shopkeeper</strong> Give them a name, a habit and an opinion about the heroes. Let the players ask for a better price: a good reason is worth a tenth off, and so is a good roll. Shops buy things for half of what they cost new. Close the shop when the talking stops, and get back to the story.</p>`}
    <label class="field"><span>What is it called?</span><input name="shop-name" autocomplete="off" maxlength="40" value=${shop.name} onChange=${(e) => act('shop', { name: e.target.value })} /></label>
    ${shop.goods.length > 0 ? html`<ul class="gear shelf-goods">${shop.goods.map((g) => html`<li key=${g.name}><${Thing} name=${g.name} /><div><span>${g.name}</span><${Magic} name=${g.name} /></div><${NumberField} label="Price in gold" value=${g.price} onSave=${(n) => put({ ...g, price: n })} /><${NumberField} label="How many" max=${99} value=${g.qty} onSave=${(n) => put({ ...g, qty: n })} /><button type="button" class="btn btn--quiet" aria-label=${`Take ${g.name} off the shelf`} onClick=${() => act('shop', { drop: g.name })}>Take off</button></li>`)}</ul>` : html`<p class="muted">Nothing on the shelf yet.</p>`}
    <form class="row" onSubmit=${add}><label class="field"><span>Something else to sell</span><input name="good" autocomplete="off" maxlength="60" value=${item} onInput=${(e) => setItem(e.target.value)} /></label><label class="field field--num"><span>Price in gold</span><input type="number" inputmode="numeric" name="good-price" autocomplete="off" min="0" max="999999" required value=${price} onInput=${(e) => setPrice(e.target.value)} /></label><button type="submit" class="btn">Add it</button></form>
    <button type="button" class="btn" data-tip="Potions, rope, torches and a few weapons, at the prices in the 5E rules." onClick=${() => put(...COMMON.filter((c) => !shop.goods.some((g) => g.name === c.name)))}>Fill it with everyday things</button>
    <${MagicPicker} verb="Sell it" onPick=${async (i) => { if (i.rare >= MAGIC.length) return toast('Nobody would sell that. Hide it at the end of a story instead.'); if (await put({ name: i.name, price: MAGIC[i.rare], qty: 1 })) toast(`${i.name} is on the shelf for ${MAGIC[i.rare]} gold.`); }} />
    <div class="row"><button type="button" class="btn btn--primary" disabled=${!shop.open && !shop.goods.length} onClick=${() => act('shop', { open: !shop.open })}>${shop.open ? 'Close the shop' : 'Open the shop'}</button></div></div></${Dialog}>`;
}
