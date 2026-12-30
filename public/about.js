// What DoR is, where it lives, and whose work is in it.
import { html } from './vendor/preact-htm.js';
import { Dialog, Logo } from './ui.js';

export const HOME = 'https://github.com/seeburginrun/dungeons-on-rails';
const Out = ({ to, children }) => html`<a href=${to} target="_blank" rel="noreferrer">${children}</a>`;

export const About = ({ version, onClose }) => html`<${Dialog} title="About DoR" onClose=${onClose}><div class="stack about">
  <div class="about-head"><${Logo} size=${88} /><div><strong class="about-name">Dungeons on Rails</strong><p>Learn roleplaying on rails, then play it with paper and dice.</p>${version && html`<p class="muted">Version ${version}</p>`}</div></div>
  <a class="btn" href=${HOME} target="_blank" rel="noreferrer">DoR on GitHub</a>
  <h3>The rules</h3><p>This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <${Out} to="https://www.dndbeyond.com/srd">dndbeyond.com/srd</${Out}>. The SRD 5.2.1 is licensed under the <${Out} to="https://creativecommons.org/licenses/by/4.0/legalcode">Creative Commons Attribution 4.0 International License</${Out}>. DoR shortened and reformatted it, using data from <${Out} to="https://github.com/5e-bits/5e-database">5e-database</${Out}> (MIT) and magic items from <${Out} to="https://open5e.com">Open5e</${Out}>.</p>
  <p>DoR is not affiliated with Wizards of the Coast, Open5e, Kobold Press or EN Publishing, and none of them has approved it.</p>
  <p>Books you add from Open5e keep their own licences. The list of books shows each one.</p>
  <h3>What you may do with DoR</h3><p>The code is under the MIT licence. The adventures and pictures are under <${Out} to="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</${Out}>: use, change and share them, and say they came from DoR.</p>
  <h3>The pictures</h3><p>ChatGPT painted the monsters, heroes, items, spells and maps from prompts written for DoR. The small icons are by Delapouite, Lorc, Kier Heyl, Cathelineau, Carl Olsen, Sparker, Caro Asercion, DarkZaitzev, Skoll, Sbed and Faithtoken, from <${Out} to="https://game-icons.net">game-icons.net</${Out}>, under <${Out} to="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</${Out}>, recoloured.</p>
  <h3>The rest</h3><p>Preact (MIT) and htm (Apache 2.0) run the screens. The lettering is Alegreya, Bitter and Grenze Gotisch (SIL Open Font License).</p></div></${Dialog}>`;
