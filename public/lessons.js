// Short lessons for the Dungeon Master. Each one shows beside the step it is about, until they press Got it.
export const LESSONS = {
  start: ['Your job', 'You are not playing against the heroes. You describe the world, the players say what they do, and you say what happens. If everyone is having fun, you are doing it right.'],
  adventure: ['How much to prepare', 'Read one scene ahead, not the whole story. Know three things: who is here, what they want, and what goes wrong if nobody helps.'],
  read: ['Telling the story', 'Read it slowly, then stop. End on something the players can act on, and ask: what do you do? Then wait. A quiet moment means they are thinking.'],
  roll: ['When to ask for a roll', 'Ask only when it could go wrong, and when going wrong is interesting. If it is easy, say yes. If it is impossible, say so. Try 10 for easy, 15 for tricky and 20 for hard.'],
  waiting: ['After the roll', 'A low roll should change the story, not stop it. They open the lock, but it makes a loud noise. Say what the heroes see, not just pass or fail.'],
  map: ['Showing the map', 'The players see a map only when you show it. Set up the pieces first, hide any surprises, and then show it.'],
  place: ['Starting positions', 'Put the heroes by the way in, and ask who is in front. That gives them a choice before anything happens.'],
  trouble: ['Does it have to be a fight?', 'Monsters want something: food, treasure or to be left alone. Say what they are doing before anyone attacks. If the players talk, sneak or trick their way past, that counts as winning.'],
  start_fight: ['Why everyone rolls first', 'This roll is called initiative. The highest number goes first, and then you go round in that order until the fight ends. One trip round is a round, about six seconds in the story.'],
  first_turn: ['Setting the scene for a fight', 'Say where the enemies are and what they are doing. Point out one or two things to use, such as a table to hide behind or a rope to cut.'],
  hero_turn: ['A player’s turn', 'They can move and do one main thing, in any order. Ask what the hero does, not which rule they use. Then you pick the rule. If they are stuck, offer two choices.'],
  hero_did: ['Saying yes', 'When an idea is not in the rules, try: yes, and roll for it. Pick the ability that fits best, such as Strength to push or Charisma to persuade.'],
  hero_down: ['When a hero falls', 'At 0 HP a hero is out cold, not dead. On their turn they roll a death save: 10 or more is good. Three good ones and they are stable, three bad ones and they die. Any healing wakes them up. Use Ask for a roll to send it.'],
  attack: ['How an attack works', 'Roll a d20 and add the bonus. If the total is the hero’s armour or more, it hits. Then roll the damage. Say what it looks like: the rat leaps for your ankle.'],
  damage: ['Damage', 'Take the damage off their HP. A 20 on the die is a critical hit, so the damage dice are rolled twice. The app does the sums, so you can describe it.'],
  move: ['Moving monsters', 'A monster can move up to its speed and then attack. One square is 5 feet. Animals go for whoever is nearest. Clever enemies go for whoever is hurting them, or run away.'],
  cannot: ['A turn without an attack', 'A monster can do more than attack. It can hide, call for help, guard a door or run away. A monster that runs makes the world feel real, and can come back later.'],
  end_monster: ['Keeping fights fair', 'If the heroes are struggling, spread the attacks out, or let an enemy lose its nerve. If it is too easy, bring in one more. You can change this at any time, and nobody needs to know.'],
  half: ['Dodging damage', 'This is a saving throw. The target rolls a d20 to dodge or resist. For many spells a good roll means half damage. For most cantrips it means none.'],
  all_down: ['Losing is not the end', 'Losing a fight can be the best part of the story. The heroes wake up in a cell, lose their gear or owe someone a favour. Talk to the players if anyone is upset.'],
  won: ['After a fight', 'Ask the player who struck last how they did it. Then say what the heroes find. Give everyone a breather before the next scene.'],
  travel: ['Moving on', 'Ask what the heroes do on the way, or skip straight there. Both are fine. End a session just before something exciting, so everyone wants to come back.'],
  end: ['Finishing well', 'Ask each player for their favourite moment. Their answers tell you what to put in next time.'],
};

/** Coaching on what the Dungeon Master just said, when no AI is there to do it. */
export function coach(said) {
  const words = said.trim().split(/\s+/).length;
  if (words > 90) return 'That was a lot to take in. Try three sentences, then let them act.';
  if (/\b(you (?:all |both )?(decide|attack|run|walk|open|pick|feel (scared|angry|happy|sad)))\b/i.test(said)) return 'Say what happens around the heroes, and let the players decide what their heroes do and feel.';
  if (!/\?/.test(said)) return 'Good. Now finish with a question, such as: what do you do?';
  if (words < 8) return 'Add one thing they can see, hear or smell. It helps everyone picture it.';
  if (!/\b(hear|smell|see|sound|cold|warm|dark|light|bright|noise|smoke|wet|creak|whisper)/i.test(said)) return 'Nice. Next time, add a sound or a smell as well.';
  return 'That works well: something to picture, then a question. Now wait for them.';
}

const ask = (key, label, dc) => ({ key, label, dc });
/** What the built-in players say when the Dungeon Master mentions something: a pattern to look for, then lines like the ones below. */
export const TOPICS = [
  [/\b(door|gate|lock(ed)?|hatch)\b/i, [['Is it locked? I try the handle.', 'Decide now: open, stuck or locked. If it is locked, let them pick it or break it.', ask('skill:sleight-of-hand', 'Pick the lock', 15)], ['I put my ear against it.', 'Tell them one sound, even on a low roll.', ask('skill:perception', 'Listen at the door', 10)]]],
  [/\b(chest|treasure|gold|coins?|gems?|jewel\w*|box)\b/i, [['Shiny! I look inside, carefully.', 'If there is a trap, a good roll spots it. If there is not, let them enjoy the treasure.', ask('skill:investigation', 'Check it first', 15)], ['Who does it belong to?', 'A great question. Give it an owner, and you have your next adventure.']]],
  [/\b(trap|pit|spikes?|rope|bridge|cliff|climb|jump|river|water)\b/i, [['I want to get across. Can I jump it?', 'Say what happens if they miss before they roll. Then the choice is fair.', ask('skill:athletics', 'Jump across', 10)], ['Is there something I can use to get past?', 'Say yes to any sensible idea. Clever plans should work more often than dice.']]],
  [/\b(innkeeper|merchant|guard|villager|king|queen|child|woman|man|stranger|trader|farmer|friend|says|asks|tells)\b/i, [['Hello! What is your name?', 'Say the first name you think of, and write it in Notes. Give them one habit, such as a cough or a loud laugh.'], ['Do I believe them?', 'If they are lying, a good roll notices something odd. Do not say it is a lie: say their hands are shaking.', ask('skill:insight', 'Spot a lie', 15)], ['What do you need help with?', 'Have them want one thing, and be worried about one thing. That is all a character needs.']]],
  [/\b(monster|goblins?|rats?|dragon|wolf|wolves|bandits?|ogre|skeletons?|zombies?|spiders?|growl\w*|attack\w*)\b/i, [['Are they angry, or just scared?', 'Decide what they want. Hungry, guarding something and lost are all good answers.', ask('skill:insight', 'Read their mood', 10)], ['I get ready, but I do not attack yet.', 'Good. Show what the monsters do next. If someone attacks, press Start the fight.'], ['Can I throw them some food?', 'Reward it. Animals love food, and it might end the fight before it starts.', ask('skill:animal-handling', 'Calm it down', 10)]]],
  [/\b(noise|sound|hear|whisper\w*|footsteps?|scream|music|voice)\b/i, [['Where is it coming from?', 'Point to one direction. It gives them somewhere to go.', ask('skill:perception', 'Follow the sound', 10)], ['Quiet, everyone! I sneak closer.', 'Ask who else is coming. Then everyone who sneaks rolls.', ask('skill:stealth', 'Sneak closer', 15)]]],
  [/\b(magic|glow\w*|rune\w*|spell|potion|wizard|statue|altar|crystal|book)\b/i, [['Is it magic? I have a closer look.', 'Tell everyone what it looks like. A good roll says what it is for.', ask('skill:arcana', 'Work out the magic', 15)], ['I touch it. Is that a bad idea?', 'Ask if they are sure, with a smile. Then something small and strange happens.']]],
  [/\b(dark|shadow\w*|cave|tunnel|stairs|cellar|corridor)\b/i, [['I hold up my light. What do I see?', 'Name two things: one ordinary and one strange. They will ask about the strange one.'], ['I go first, slowly. Is the floor safe?', 'If nothing is wrong, just say so. If something is, a good roll finds it.', ask('skill:perception', 'Check the way ahead', 10)]]],
];

/** What pretend players say between fights, how to answer, and the roll that fits, if one does. */
export const LINES = {
  careful: [
    ['Can I check for traps?', 'If there might be one, ask for a roll. If there is nothing to find, just say it looks safe.', ask('skill:investigation', 'Look for traps', 15)],
    ['I listen first. What do I hear?', 'Give them something true and useful, even on a low roll. A good roll tells them more.', ask('skill:perception', 'Listen', 10)],
    ['Is there another way round?', 'If it makes sense, say yes, and make it cost something: it is longer, darker or guarded.'],
    ['Do I know anything about this place?', 'This is a good way to share secrets. Tell them one fact for free, and a second on a good roll.', ask('skill:history', 'Remember something', 10)],
    ['I look for somewhere to hide.', 'Ask what they hide behind. Then their roll has to beat whoever is looking.', ask('skill:stealth', 'Hide', 15)],
  ],
  reckless: [
    ['I kick it open!', 'Ask for Strength. If they fail, it still opens, but everyone nearby heard it.', ask('ability:str', 'Kick it open', 15)],
    ['I shout to see who answers.', 'No roll needed. Something always happens: an echo, a friend, or footsteps coming closer.'],
    ['Can I climb on top of that?', 'If it is easy, say yes. If a fall would hurt, ask for a roll.', ask('skill:athletics', 'Climb', 10)],
    ['I go first. What happens?', 'Ask how: quickly, quietly or loudly? Their answer decides what they walk into.'],
    ['I pick it up. What does it do?', 'Describe how it looks and feels first. For something magic, ask for a roll to understand it.', ask('skill:arcana', 'Work out what it does', 15)],
  ],
  helpful: [
    ['Is everyone all right? I check on the others.', 'Turn to another player and let them answer. The best scenes are between the heroes, so give them time.'],
    ['Can we talk to them instead?', 'Yes. Decide what the other side wants, then speak as them. Ask for a roll only if they need convincing.', ask('skill:persuasion', 'Talk them round', 15)],
    ['I hold the light up for everybody.', 'Reward it. Show them something they would have missed in the dark.'],
    ['Can I help with that?', 'When someone helps, the other hero has advantage: they roll two d20s and keep the higher. Set Luck when you ask for the roll.'],
    ['I ask if anyone here needs help.', 'Invent one person with one small problem. You do not need to know the ending yet.'],
  ],
  distracted: [
    ['Is there anything to eat?', 'Say yes, and make it odd. Small jokes are part of the game, so enjoy it, then bring the story back.'],
    ['What is on the ceiling?', 'You do not need an answer ready. Say the first thing you think of, or ask: what do you think is up there?'],
    ['I draw a face on the wall.', 'Let it happen and move on. If you remember it later, the players will love it.'],
    ['Does this place have a gift shop?', 'You can say no kindly, and offer something close: no, but there is a very grumpy trader.'],
    ['I name the nearest rock Gary. Can Gary come too?', 'Yes. Write Gary down in Notes. A silly thing that comes back later is worth more than any treasure.'],
  ],
  door: [
    ['Can I open this door?', 'If it is not locked, say yes and press the door on your map. If it is locked, they can pick it or break it.', ask('skill:sleight-of-hand', 'Pick the lock', 15)],
  ],
};
