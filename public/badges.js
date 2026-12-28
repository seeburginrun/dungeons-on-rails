// Badges: what each player and the Dungeon Master has learned and done. The game works out who has which.
import { CONCEPTS } from './concepts.js';
import { LESSONS } from './lessons.js';

/** Each has a key, a title, how to get it, and what is on the medal: a picture of an item, or a few letters when there is none. */
export const HERO_BADGES = [
  ['learn-1', 'First idea', 'Learn your first big idea of D&D.', '1'],
  ['learn-5', 'Quick learner', 'Learn 5 big ideas.', '5'],
  ['learn-all', 'Rules master', `Learn all ${CONCEPTS.length} big ideas.`, 'All'],
  ['hit', 'First hit', 'Hit a monster.', 'Hit', 'longsword'],
  ['twenty', 'Natural 20', 'Roll a 20 on the d20.', '20'],
  ['idea', 'Big thinker', 'Try an idea of your own.', '?', 'lantern'],
  ['friend', 'Friend maker', 'Turn a monster into a friend.', 'Hi', 'cheese'],
  ['healer', 'Healer', 'Heal somebody else.', '+', 'healing-potion'],
  ['cheer', 'Good sport', 'Cheer for somebody on their turn.', 'Yay', 'whistle'],
  ['star', 'Shining star', 'Get a star from the Dungeon Master.', 'Star', 'gem'],
  ['chest', 'Treasure hunter', 'Look inside a chest or a barrel.', 'Box', 'gold-coins'],
  ['find', 'Sharp eyes', 'Find something small that twinkles on a map.', 'Eye', 'mirror'],
  ['back', 'Back on your feet', 'Wake up after being out cold.', 'Up', 'torch'],
  ['dice', 'Real dice', 'Roll a real die on the table, and type in the number.', 'd20'],
  ['level', 'Going up', 'Go up a level.', 'Up', 'crown'],
  ['story', 'Hero of the story', 'Finish a story.', 'End', 'book'],
  ['rails', 'Off the rails', 'Play D&D with paper, pencils and dice, and no screens.', 'Yes!', 'parchment'],
];
/** The last part says that a badge is for learning. A Dungeon Master who already knows how does not see those. */
export const DM_BADGES = [
  ['read-1', 'First lesson', 'Read a lesson and press Got it.', '1', null, true],
  ['read-10', 'Good student', 'Read 10 lessons.', '10', null, true],
  ['read-all', 'Every lesson', `Read all ${Object.keys(LESSONS).length} lessons.`, 'All', null, true],
  ['practice', 'Dress rehearsal', 'Practise on your own, with pretend players.', 'Try', 'hat', true],
  ['run', 'Storyteller', 'Run a ready-made story to its end.', 'Run', 'book', true],
  ['change', 'Story changer', 'Change one thing in a story.', 'Edit', 'crowbar', true],
  ['write', 'Story writer', 'Write a scene of your own.', 'Own', 'parchment', true],
  ['fight', 'First fight', 'Run a fight that the heroes win.', 'Win', 'shield'],
  ['yes', 'Yes, and', 'Say yes to a player’s own idea.', 'Yes', 'lantern'],
  ['peace', 'No swords needed', 'Let the heroes make a friend.', 'Hi', 'cheese'],
  ['star', 'Good eye', 'Give a player a star.', 'Star', 'gem'],
  ['letter', 'Letter writer', 'Send the players a letter or a clue.', 'Post', 'parchment'],
  ['story', 'The end', 'Finish a story together.', 'End', 'crown'],
  ['teach-5', 'Teacher', 'Teach one player 5 big ideas.', '5'],
  ['teach-all', 'Master teacher', `Teach one player all ${CONCEPTS.length} big ideas.`, 'All'],
  ['rails', 'Off the rails', 'Run a game with paper, pencils and dice, and no screens.', 'Yes!', 'parchment'],
];

/** The shelves of the trophy cabinet. Every badge stands on one of them. */
export const HERO_SHELVES = [['Learning the game', ['learn-1', 'learn-5', 'learn-all', 'dice', 'level']], ['In a fight', ['hit', 'twenty', 'healer', 'back']], ['Being a good friend', ['friend', 'cheer', 'star', 'idea']], ['Adventures', ['chest', 'find', 'story', 'rails']]];
export const DM_SHELVES = [['Lessons', ['read-1', 'read-10', 'read-all', 'practice']], ['Stories', ['run', 'change', 'write', 'story']], ['At the table', ['fight', 'yes', 'peace', 'star', 'letter']], ['Teaching', ['teach-5', 'teach-all', 'rails']]];
/** Badges you count up to: how many ideas, or lessons, each one takes. */
export const GOALS = { 'learn-1': 1, 'learn-5': 5, 'learn-all': CONCEPTS.length, 'read-1': 1, 'read-10': 10, 'read-all': Object.keys(LESSONS).length };
const upTo = (n, kind) => Object.keys(GOALS).filter((k) => k.startsWith(kind) && n >= GOALS[k]);
/** The badges one hero has. */
export const heroBadges = (h) => [...upTo(h.learned?.length ?? 0, 'learn'), ...(h.badges ?? [])];
/** The badges the Dungeon Master has. c is game.coach. */
export const dmBadges = (c = {}) => [...upTo(c.read?.length ?? 0, 'read'), ...(c.path ?? []), ...(c.deeds ?? [])];

/** How the Dungeon Master makes each big idea happen. The first ones are the best to start with. The last two are up to the dice. */
export const TEACH = {
  roleplay: 'Put somebody harmless on the map, such as a lost rat. Speak as the rat, and ask the player a question.',
  check: 'Wait until a player tries something that could go wrong. Then ask for a roll.',
  advantage: 'Let one hero help another. When you ask for the roll, set the luck to two dice, keep the higher.',
  initiative: 'Start a fight with one easy monster. Everyone rolls to see who goes first.',
  armour: 'It turns up the first time they attack. Tell them the number they have to reach.',
  star: 'Give a star when somebody plays their hero well or makes the whole table laugh.',
  save: 'Drop something on them, such as a loose rock or a bucket of slime. Ask for a Dexterity save.',
  friends: 'Give a monster a reason to talk. When a player wins it over, make it a friend.',
  rest: 'Offer a short rest after a hard fight.',
  slots: 'It turns up when somebody casts a spell that is not a cantrip. Ask if it is worth saving the slot for later.',
  disadvantage: 'Put something in the way, such as the dark or a wobbly bridge. Ask for the roll with two dice, keep the lower.',
  down: 'Do not plan this one. When a hero drops to 0 HP, tell the player that their hero is asleep, not dead.',
  crit: 'This one is luck. Make a fuss when it comes.',
};
/** What a player needs to know before a night without screens. */
export const CORE = ['roleplay', 'check', 'initiative', 'armour', 'advantage', 'rest'];
/** How many are ready to play without screens. Someone whose tips are off knows the game already. */
export const readyFor = (heroes, learner) => heroes.filter((h) => !learner(h) || CORE.every((k) => h.learned?.includes(k))).length;
/** What to teach next: [{ key, title, how, who: names }], best first. */
export const teachNext = (heroes) => Object.entries(TEACH).filter(([k]) => !['down', 'crit'].includes(k)).map(([key, how]) => ({ key, how, title: CONCEPTS.find(([k]) => k === key)[1], who: heroes.filter((h) => !h.learned?.includes(key)).map((h) => h.name) })).filter((x) => x.who.length);
