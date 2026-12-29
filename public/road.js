// Days on the road between two places. Lists and small sums only, so the server can use them too.

/** How fast they go. adv: what it does to finding the way and keeping watch. */
export const PACES = {
  slow: ['Slow', '18 miles a day. Careful eyes: advantage on finding the way and keeping watch.', 'advantage'],
  normal: ['Steady', '24 miles a day.', 'normal'],
  fast: ['Fast', '30 miles a day. Easy to miss things: disadvantage on finding the way and keeping watch.', 'disadvantage'],
};
/** One job for each hero: the skill it needs, whether the pace matters, and what happens. */
export const JOBS = {
  lead: ['Find the way', 'skill:survival', true, 'You read the land like a book, and nobody gets lost.', 'You go round in a circle. You have seen that tree before. It costs you half the day.'],
  watch: ['Keep watch', 'skill:perception', true, 'You see it long before it sees you. What do you do?', 'You notice too late. Something has been following you.'],
  food: ['Find food', 'skill:nature', false, 'Everyone eats well tonight. What is for supper?', 'Berries. You are nearly sure that they are the good kind.'],
  cheer: ['Keep everyone cheerful', 'skill:performance', false, 'The miles go by. What do you sing, or tell?', 'Nobody laughs. Somebody asks you to stop.'],
  map: ['Draw the map', 'skill:investigation', false, 'You find something that is on nobody else’s map. What is it?', 'You hold it upside down for an hour.'],
};
const SKY = {
  fantasy: [['Sunshine', 'The sun is out, and the road is dry. It is a good day to walk.'], ['Soft rain', 'It rains all day, not hard, but enough to get into your boots.'], ['Thick fog', 'You cannot see further than a stone’s throw. Sounds come from the wrong side.'], ['Strong wind', 'The wind pulls at your cloaks. You have to shout to hear each other.'], ['A thunderstorm', 'The sky goes dark, and the first thunder rolls over the hills. Where do you hide?'], ['A strange, still day', 'No wind, and no birds. Even your footsteps sound too loud.']],
  epic: [['Clear and cold', 'The sky is blue, and your breath hangs in the air.'], ['Soft snow', 'Big, slow flakes fall all day, and cover your tracks.'], ['Ice fog', 'The world is white. Frost grows on your eyebrows.'], ['A cutting wind', 'The wind comes straight from the north, and it knows where your coat is open.'], ['A blizzard', 'You cannot see your own hands. You have to find shelter. Where?'], ['Lights in the sky', 'Green fire dances over the mountains, and the snow glows with it.']],
};
export const skyOf = (road, world) => (SKY[world] ?? SKY.fantasy)[road.sky];
/** Questions for the player who does not know what to write. */
export const NOTICE = ['Something you hear', 'Something that smells odd', 'A sign that somebody was here before you', 'Something beautiful', 'Something that should not be here', 'Something that makes you think of home'];
/** One line for the journal when the day is over. */
export const dayLine = (road, heroes, world) => {
  const saw = Object.entries(road.saw).filter(([h]) => heroes[h]).map(([h, text]) => `${heroes[h].name} noticed: ${text.replace(/[.!?]+$/, '')}`);
  return `Day ${road.day} on the road. ${skyOf(road, world)[0]}.${saw.length ? ` ${saw.join('. ')}` : ''}`;
};
