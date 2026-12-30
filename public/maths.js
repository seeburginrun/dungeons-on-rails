// For players who add up their own rolls. No drawing here, so it can be tested on its own.

/** The sum behind a roll: { dice, bonus, total }. Null when there is nothing to add up. */
export function sumOf(r) {
  const bonus = r.mod ?? r.bonus ?? 0, dice = r.kept != null ? [r.kept] : r.dice ?? [];
  if (r.total == null || !dice.length || (!bonus && dice.length < 2)) return null;
  return dice.reduce((a, b) => a + b, 0) + bonus === r.total ? { dice, bonus, total: r.total } : null;
}
const plus = (n) => `${n < 0 ? '−' : '+'} ${Math.abs(n)}`;
/** The whole sum in figures, such as 14 + 5 = 19. */
export const sumText = ({ dice, bonus, total }) => `${dice.join(' + ')}${bonus ? ` ${plus(bonus)}` : ''} = ${total}`;

/** What went wrong in a sum, as kindly and exactly as we can say it. Null when the answer is right. */
export function sumHelp(r, said) {
  const s = sumOf(r);
  if (!s || said === s.total) return null;
  const rolled = s.dice.reduce((a, b) => a + b, 0), other = r.kept != null && r.dice.length > 1 ? r.dice.find((d) => d !== r.kept) : null;
  if (s.bonus && said === rolled) return `${rolled} is ${r.kept == null ? 'what your dice come to' : 'the number on your die'}. Your number comes on top: ${plus(s.bonus)}.`;
  if (s.bonus && said === rolled - s.bonus) return s.bonus > 0 ? `You took ${s.bonus} away. A plus means you add it.` : `You added ${-s.bonus}. A minus means you take it away.`;
  if (other != null && said === other + s.bonus) return `You used the ${other}. ${r.adv === 'disadvantage' ? 'With disadvantage, the lower die counts' : 'With advantage, the higher die counts'}, and that is the ${r.kept}.`;
  if (other != null && said === other + r.kept + s.bonus) return `You added both dice. Only one of them counts: the ${r.kept}.`;
  if (Math.abs(said - s.total) === 1) return 'So close! Count it once more.';
  return `Start with ${rolled}, then ${s.bonus ? `${s.bonus < 0 ? 'take away' : 'add'} ${Math.abs(s.bonus)}` : 'count again'}.`;
}
