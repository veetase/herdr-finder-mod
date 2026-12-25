export function linkedCheckout(list, folder) {
  const [first, ...others] = list.split('\0\0').map(record => record.split('\0'));
  const fields = others.find(parts => parts[0] === `worktree ${folder}`);
  if (!first[0].startsWith('worktree ') || !fields || fields.some(f => /^prunable( |$)/.test(f))) {
    throw new Error('Not a registered linked checkout. Refresh the finder.');
  }
  const lock = fields.find(f => /^locked( |$)/.test(f));
  let owner = lock?.slice(7) || (lock ? 'Unknown owner' : '');
  try { owner = JSON.parse(owner).owner || owner; } catch { /* Plain Git lock reason. */ }
  return { main: first[0].slice(9), owner: String(owner), identity: fields.join('\0') };
}

export function inUse(target, spaces, panes) {
  const inside = path => path === target.folder || path?.startsWith(target.folder + '/');
  return spaces.some(s => s.id !== target.space && (s.machine || '') === (target.machine || '') &&
    (inside(s.folder) || panes.some(p => inside(p.cwd) && s.tabs.some(tab => tab.id === p.tab))));
}

export function removeArgs(folder, force) {
  return ['worktree', 'remove', ...(force ? ['--force', '--force'] : []), '--', folder];
}
