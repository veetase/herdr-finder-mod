const priority = ['blocked', 'done', 'working', 'idle', 'none'];
const rank = item => priority.indexOf(item.status || 'none');
export const location = s => JSON.stringify([s.machine || '', s.folder.replace(/\/+$/, '')]);

export function checkoutFor(row, trees) {
  let folder = row.folder.replace(/\/+$/, '');
  while (folder) {
    const tree = trees.get(location({ folder, machine: row.machine }));
    if (tree) return tree;
    const end = folder.lastIndexOf('/');
    if (end < 0) break;
    folder = folder.slice(0, end);
  }
}

export function checkouts(text, machine) {
  return text.split('\0\0').flatMap((record, index) => {
    const [head, ...fields] = record.split('\0');
    if (!head.startsWith('worktree ') || fields.some(f => /^(bare|prunable)( |$)/.test(f))) return [];
    const folder = head.slice(9);
    const branch = fields.find(f => f.startsWith('branch '))?.replace(/^branch refs\/heads\//, '');
    return [{ folder, machine, branch, name: folder.split('/').pop(), unopened: true,
      main: index === 0, id: location({ folder, machine }) }];
  });
}

// Prefer a contiguous match, then short subsequences with word-boundary hits.
function score(text, word) {
  const exact = text.indexOf(word);
  if (exact >= 0) return 100 + (exact === 0 ? 20 : 0) - Math.min(30, exact);
  let pos = -1, points = 0;
  for (const c of word) {
    const i = text.indexOf(c, pos + 1);
    if (i < 0) return -Infinity;
    points += (i === pos + 1 ? 5 : 0) + (i === 0 || /[ ._/-]/.test(text[i-1]) ? 5 : 0) - Math.min(8, i-pos-1);
    pos = i;
  }
  return Math.min(60, points);
}

export function results(spaces, agents, trees, query) {
  const occupied = new Set(spaces.map(location));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return [...spaces, ...trees.filter(t => !occupied.has(location(t)))].flatMap(s => {
    let team = agents.filter(a => a.space === s.id);
    let status = s.status || 'none';
    for (const w of words) {
      if (w !== '!' && !w.startsWith('@')) continue;
      const filter = w === '!' ? 'blocked' : w.slice(1);
      if (filter === 'none') { if (team.length || status !== 'none') return []; continue; }
      team = team.filter(a => priority.includes(filter) ? a.status === filter :
        `${a.app} ${a.program?.name}`.toLowerCase().includes(filter));
      if (!team.length) return [];
    }
    team.sort((a,b) => rank(a)-rank(b) || b.seq-a.seq);
    const agent = team[0];
    status = agent?.status || status;
    const fields = [s.name, s.branch, s.folder, s.machine, ...team.map(a => a.title)].map(x => (x || '').toLowerCase());
    let points = 0;
    for (const w of words) {
      if (w === '!' || w.startsWith('@')) continue;
      points += Math.max(...fields.map((text,i) => score(text,w) - i*5));
    }
    return Number.isFinite(points) ? [{ ...s, status, agent, team, points }] : [];
  }).sort((a,b) => b.points-a.points || rank(a)-rank(b));
}
