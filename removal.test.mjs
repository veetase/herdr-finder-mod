import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { linkedCheckout, inUse, removeArgs } from './mods/herdr-remove/removal.js';

test('normal removal refuses locked, dirty checkout; explicit force keeps branch', t => {
  const dir = realpathSync(mkdtempSync(tmpdir() + '/finder-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding:'utf8', stdio:'pipe' });
  git('init','-b','fixture');
  git('-c','user.name=Test','-c','user.email=test@example.org','-c','commit.gpgsign=false','commit','--allow-empty','-m','fixture');
  const path = dir + '/linked checkout';
  git('worktree','add','-b','linked',path);
  git('worktree','lock','--reason','{"owner":"supacode"}',path);
  writeFileSync(path+'/local.txt','test');
  const list = git('worktree','list','--porcelain','-z');
  assert.throws(() => linkedCheckout(list,dir));
  assert.equal(linkedCheckout(list,path).owner,'supacode');
  assert.throws(() => git(...removeArgs(path,false)));
  assert.ok(existsSync(path));
  git(...removeArgs(path,true));
  assert.ok(!existsSync(path));
  git('rev-parse','--verify','refs/heads/linked');
});

test('other workspace using a subfolder blocks force', () => {
  const target = { folder:'/x', machine:null };
  const all = [{id:'s',tabs:[{id:'t'}]}];
  assert.equal(inUse(target,all,[{tab:'t',cwd:'/x/lib'}]),true);
  assert.equal(inUse(target,all,[{tab:'t',cwd:'/xyz'}]),false);
});
