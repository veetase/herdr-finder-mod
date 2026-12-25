import { View, div } from 'gpui-kit';
import { stripPiFooter, previewBlocks, lineColor } from './preview.js';
import { h_flex, v_flex, Input, InputState, ScrollHandle, Editor, EditorState } from 'gpui-base';
import { agents, checking, closeOverlay, exec, hc, nextCommand, openOverlay, panes, props, run, settings, spaces, theme, window } from 'herdr';
import { checkoutFor, checkouts, location, results } from './model.js';

const colors = { blocked: '#f7768e', working: '#e0af68', done: '#7aa2f7', idle: '#67c994', none: '#8992a8' };
const labels = { blocked: 'Needs you', working: 'Working', done: 'Finished', idle: 'Idle', none: 'No agent' };

export default class Finder extends View {
  init(_, cx) {
    this.trees = new Map();
    this.list = ScrollHandle.new();
    this.preview = ScrollHandle.new();
    this.handle = cx.focus_handle();
    this.input = InputState.new({ placeholder: 'Find workspace, branch or path…' });
    this.input.on('change', (_, cx) => {
      this.selected = null;
      this.list.scroll_to_item(0);
      cx.notify();
    });
    this.input.on('submit', () => this.go());
    this.input.focus();
    if (checking()) return;
    cx.spawn(async cx => {
      for (;;) {
        const action = await nextCommand();
        if (action === 'removed' && this.pendingTree) {
          this.trees.delete(this.pendingTree);
          this.pendingTree = null;
          this.input.focus();
        } else if (action === 'focus') this.input.focus();
        else this.manage(action);
        cx.notify();
      }
    });
    this.discover(cx);
    cx.timer.every(160, cx => this.refresh(cx));
  }

  workspaces() {
    const all = panes();
    return spaces().map(s => {
      const live = all.find(p => p.cwd && s.tabs.some(tab => tab.id === p.tab));
      return live ? { ...s, folder: live.cwd, branch: live.branch } : s;
    });
  }

  discover(cx) {
    const folders = new Map(this.workspaces().filter(s => s.folder).map(s => [location(s), s]));
    cx.spawn(async cx => {
      for (const [key,s] of folders) {
        if (this.trees.has(key)) continue;
        try {
          const r = await exec('git', ['worktree','list','--porcelain','-z'], { cwd: s.folder, on: s.machine, timeout: 4000 });
          if (r.code !== 0) continue;
          for (const tree of checkouts(r.stdout, s.machine)) this.trees.set(tree.id, tree);
          cx.notify();
        } catch { /* An unavailable machine should not hide other workspaces. */ }
      }
    });
  }

  rows() {
    const dirs = new Map(panes().map(p => [p.terminal, p]));
    return results(this.workspaces(), agents(), [...this.trees.values()], this.input.value()).map(row => {
      const pane = dirs.get(row.agent?.address);
      return pane?.cwd ? { ...row, folder: pane.cwd, branch: pane.branch } : row;
    });
  }
  current(rows) {
    return rows.find(r => r.id === this.selected) || rows[this.selected ? Math.min(this.index, rows.length - 1) : 0];
  }
  dismiss() { closeOverlay(props().overlay); }
  go(row = this.current(this.rows())) {
    if (!row) return;
    this.dismiss();
    if (row.unopened) run('space.new', { folder: row.folder, machine: row.machine || '' });
    else if (row.agent) run('agent.focus', { terminal: row.agent.address });
    else run('space.select', { id: row.id });
  }

  manage(action) {
    const row = this.rows().find(r => r.id === this.selected);
    if (!row) return false;
    if (action === 'close' || action === 'rename') {
      if (row.unopened) return false;
      run(`space.${action}`, { id: row.id });
      return true;
    }
    if (!['new', 'remove', 'force'].includes(action) || !row.folder) return false;
    const tree = checkoutFor(row, this.trees);
    if (action !== 'new') {
      if (!tree || tree.main) {
        this.notice = tree ? 'Cannot delete the main checkout' : 'No linked worktree found';
        return false;
      }
      const usedElsewhere = panes().some(p => p.cwd && spaces().some(s =>
        s.id !== row.id && s.machine === row.machine && s.tabs.some(tab => tab.id === p.tab) &&
        checkoutFor({ folder: p.cwd, machine: s.machine }, this.trees) === tree));
      if (usedElsewhere) {
        this.notice = 'Close other workspaces using this checkout first';
        return false;
      }
    }
    const target = { action, folder: row.folder, machine: row.machine };
    if (!row.unopened) target.space = row.id;
    if (action === 'new') {
      this.dismiss();
      openOverlay({ mod: 'worktree', kind: 'dialog', width: 560, height: 320, props: target });
    } else {
      this.pendingTree = tree.id;
      openOverlay({ mod: 'herdr-remove', kind: 'dialog', width: 600, height: 390,
        props: { ...target, folder: tree.folder, force: action === 'force' } });
    }
    return true;
  }

  key(e, cx) {
    const k = e.key;
    if (k === 'escape' || e.keystroke === 'ctrl-c') {
      cx.stop_propagation();
      return this.dismiss();
    }
    const ctrl = e.modifiers.control;
    const down = k === 'down' || (ctrl && ['j','n'].includes(k));
    const up = k === 'up' || (ctrl && ['k','p'].includes(k));
    if (down || up) {
      const rows = this.rows();
      if (!rows.length) return;
      const i = (rows.indexOf(this.current(rows)) + (down ? 1 : -1) + rows.length) % rows.length;
      this.selected = rows[i].id;
      this.list.scroll_to_item(i);
    } else if (k === 'tab') this.git = !this.git;
    else return;
    cx.stop_propagation();
    cx.notify();
  }

  refresh(cx) {
    const target = this.target;
    if (!target || !window()?.visible || this.busy) return;
    if (this.loaded === target.key && Date.now() < this.next) return;
    this.busy = true;
    cx.spawn(async cx => {
      const { row, terminal, key } = target;
      let text;
      try {
        const r = terminal ? await hc(['read', terminal]) : await exec('git',
          ['--no-optional-locks','status','--short','--branch'], { cwd: row.folder, on: row.machine, timeout: 5000 });
        text = r.code === 0 ? r.stdout.trimEnd() || 'Empty screen' : r.stderr.trim() || 'Preview unavailable';
      } catch { text = 'Preview unavailable'; }
      this.busy = false;
      if (key !== this.target?.key) return;
      this.next = Date.now() + (terminal ? 1200 : 10000);
      if (terminal && [row.agent.app, row.agent.program?.key, row.agent.program?.name].some(v => /^pi$/i.test(v))) {
        text = stripPiFooter(text);
      }
      if (this.loaded === key && this.text === text) return;
      const t = theme();
      const lines = previewBlocks(text.split('\n').slice(0, 400));
      for (const block of lines) {
        if (!block.language) continue;
        block.editor = EditorState.new({ language: block.language, value: block.lines.join('\n'),
          readonly: true, line_numbers: false, folding: false, font_size: 13, font_family: settings().font_family,
          syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.muted, function: t.ansi4,
            type: t.ansi3, number: t.ansi1, constant: t.ansi6, boolean: t.ansi3 } });
      }
      for (const block of this.lines || []) block.editor?.release();
      if (this.loaded !== key) this.preview.scroll_to_item(terminal ? Math.max(0, lines.length-1) : 0);
      this.loaded = key;
      this.text = text;
      this.lines = lines;
      cx.notify();
    });
  }

  render(cx) {
    const t = theme(), rows = this.rows(), row = this.current(rows);
    if (this.noticeFor !== row?.id) this.notice = null;
    this.noticeFor = row?.id;
    this.index = rows.indexOf(row);
    if (row && this.selected && this.selected !== row.id) this.list.scroll_to_item(this.index);
    this.selected = row?.id;
    const terminal = !this.git && row?.agent?.address;
    const key = row && JSON.stringify([row.id, row.folder, terminal || 'git']);
    this.target = row && { key, row, terminal };
    const small = str => div().text_color(t.muted).text_size(12).truncate().child(str);
    const mono = settings().font_family || 'Menlo';
    const lines = row && key === this.loaded ? this.lines : [{ line: row ? 'Loading…' : 'No matching workspaces' }];
    const left = v_flex().h_full().w(this.width || 410).flex_none().min_h(0).gap(10)
      .child(h_flex().h(40).flex_none().items_center().px(12).gap(10).rounded(7).border_1().border_color(t.accent).bg(t.background)
        .child(div().text_color(t.accent).child('❯'))
        .child(Input.new(this.input).flex_1().h_full().text_color(t.foreground))
        .child(small(String(rows.length))))
      .child(v_flex().id('spaces').flex_1().min_h(0).overflow_y_scrollbar().track_scroll(this.list).gap(2)
        .children(rows.map(r => h_flex().id('item-'+r.id).flex_none().h(44).px(10).gap(10).items_center().rounded(6)
          .cursor_pointer().hover(s => s.bg(t.hover)).when(row === r, el => el.bg(t.selected))
          .on_click((_,cx) => { this.selected = r.id; this.input.focus(); cx.notify(); })
          .child(div().text_color(colors[r.status]).child(r.unopened ? '○' : '●'))
          .child(v_flex().flex_1().min_w(0).child(div().truncate().font_semibold().child(r.name))
            .child(small([r.machine, r.branch || r.folder, r.unopened ? 'Open worktree' : labels[r.status]].filter(Boolean).join('  ·  '))))
          .child(small(r.active ? 'Here' : r.agent?.program?.name || '')))));
    const right = v_flex().h_full().flex_1().min_w(0).min_h(0).gap(10)
      .child(v_flex().h(40).flex_none().justify_center()
        .child(div().truncate().font_semibold().text_color(t.accent).child(row ? `${terminal ? row.agent.program.name : 'Git'}  /  ${row.name}` : 'Preview'))
        .child(small(row?.folder || '')))
      .child(v_flex().id('preview').flex_1().min_h(0).overflow_y_scrollbar().track_scroll(this.preview)
        .rounded(7).p(12).bg(t.background).font_family(mono).text_size(13)
        .children(lines.map(block => block.editor
          ? div().flex_none().h(block.lines.length * 20 + 16).child(Editor.new(block.editor).size_full().font_family(mono).text_size(13))
          : div().flex_none().text_color(lineColor(block.line, t)).child(block.line || ' '))));
    return v_flex().id('finder').size_full().p(16).gap(12).bg(t.popover).text_color(t.foreground).text_size(14)
      .track_focus(this.handle).on_key_down((e,cx) => this.key(e,cx))
      .on_size_change((size,cx) => { this.width = Math.floor(size.width / settings().zoom * 0.38); cx.notify(); })
      .child(h_flex().flex_1().min_h(0).overflow_hidden().items_stretch().gap(16).child(left).child(right))
      .child(h_flex().justify_between().child(small('↑ ↓  Navigate     ↵  Open     Tab  Terminal / Git     Esc / Ctrl+C  Cancel'))
        .child(small(this.notice || (row?.unopened ? 'Ctrl+T  New worktree     Ctrl+D  Remove worktree' :
          'Ctrl+R  Rename     Ctrl+X  Close space     Ctrl+T  New worktree     Ctrl+D  Remove worktree'))));
  }
}
