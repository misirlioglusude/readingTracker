// Oturum kaydedilince ekrana gelen kutlamanın metni. Saf: tests/cheer.test.js
/**
 * before/after: bugünün dakikası (kayıttan önce/sonra), streak: kayıttan sonraki seri, goalSeen: hedef sayaç
 * çalışırken zaten kutlandı. Dönen: { goal, title, line, vars } (i18n anahtarları).
 */
export function cheerFor({ min, before, after, goal, streak, goalSeen = false }) {
  const reached = before < goal && after >= goal;
  const title = reached && !goalSeen ? 'cheerGoalT' : 'cheerT';
  if (before === 0 && after > 0 && streak >= 2) return { goal: reached, title, line: 'cheerStreak', vars: { n: streak } };
  if (after > 0 && after < goal) return { goal: reached, title, line: 'goalLeft', vars: { n: Math.ceil(goal - after) } };
  if (after > min) return { goal: reached, title, line: 'cheerTotal', vars: { total: after } };
  return { goal: reached, title, line: 'cheerRest', vars: {} };
}
