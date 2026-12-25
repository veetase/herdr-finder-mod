import { View, div } from 'gpui-kit';
import { h_flex, v_flex } from 'gpui-base';
import { checking, closeOverlay, exec, panes, props, run, spaces, terminals, theme } from 'herdr';
import { linkedCheckout, inUse, removeArgs } from './removal.js';

export default class Remove extends View {
  init(_, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.target = props() || {};
    this.force = this.target.force === true;
    if (!checking()) this.inspect(cx);
  }

  async git(args, cwd = this.target.folder) {
    const r = await exec('git', args, { cwd, on: this.target.machine, timeout: 600000 });
    if (r.code !== 0) throw new Error(r.stderr.trim() || 'Git failed');
    return r.stdout;
  }

  async snapshot() {
    const { folder } = this.target;
    if (!folder) throw new Error('Missing checkout path');
    const list = await this.git(['worktree','list','--porcelain','-z']);
    const tree = linkedCheckout(list, folder);
    const status = await this.git(['--no-optional-locks','status','--porcelain','--ignore-submodules=none']);
    if (inUse(this.target, spaces(), panes())) throw new Error('Close other workspaces using this checkout first.');
    return { ...tree, status };
  }

  inspect(cx) {
    this.busy = true;
    cx.spawn(async cx => {
      try { this.info = await this.snapshot(); }
      catch (e) { this.error = e.message; }
      this.busy = false;
      cx.notify();
    });
  }

  async stopSpace(cx) {
    const id = this.target.space;
    const space = spaces().find(s => s.id === id);
    if (!space) return;
    const ids = new Set(panes().filter(p => space.tabs.some(t => t.id === p.tab)).map(p => p.terminal));
    run('space.close', { id, confirmed: true });
    const deadline = Date.now() + 10000;
    while (spaces().some(s => s.id === id) || terminals().some(t => ids.has(t.address) && t.state === 'live')) {
      if (Date.now() >= deadline) throw new Error('Workspace still running. Close it before retrying.');
      await cx.sleep(100);
    }
  }

  submit(cx) {
    if (!this.info || this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async cx => {
      let attempted = false;
      try {
        if (inUse(this.target, spaces(), panes())) throw new Error('Close other workspaces using this checkout first.');
        await this.stopSpace(cx);
        const fresh = await this.snapshot();
        if (fresh.identity !== this.info.identity || fresh.status !== this.info.status || fresh.main !== this.info.main) {
          this.info = fresh;
          this.force = false;
          this.error = 'Checkout changed. Review it again.';
          return;
        }
        attempted = true;
        await this.git(removeArgs(this.target.folder, this.force), fresh.main);
        closeOverlay(this.target.overlay);
        run('herdr-finder.removed');
      } catch (e) {
        this.error = e.message;
        this.rejected = attempted;
        this.force = false;
        if (!attempted) this.info = null;
      } finally { this.busy = false; cx.notify(); }
    });
  }

  render() {
    const t = theme(), info = this.info, target = this.target;
    const blocked = !!(info?.owner || info?.status || this.rejected);
    const cancel = () => closeOverlay(target.overlay);
    const review = cx => { this.force = true; cx.notify(); };
    const button = (id, label, click, danger) => div().id(id).rounded(6).px(12).py(8).cursor_pointer()
      .bg(danger ? '#aa3549' : t.raised).text_color(danger ? '#ffffff' : t.foreground)
      .hover(s => s.bg(danger ? '#c64054' : t.hover)).on_click((_,cx) => click(cx)).child(label);
    return v_flex().id('remove').track_focus(this.handle).size_full().bg(t.popover).p(20).gap(12).text_size(14).text_color(t.foreground)
      .on_key_down((e,cx) => {
        cx.stop_propagation();
        if (this.busy) return;
        if (e.key === 'escape' || e.keystroke === 'ctrl-c') return cancel();
        if (!info) return;
        if (!this.force && blocked && e.key === 'f') return review(cx);
        if (this.force ? e.keystroke === 'shift-enter' : !blocked && e.key === 'enter') this.submit(cx);
      })
      .child(div().font_semibold().text_size(17).child(this.force ? 'Force remove worktree?' : 'Remove worktree?'))
      .child(v_flex().id('details').flex_1().min_h(0).overflow_y_scrollbar().gap(8)
        .child(div().child([target.machine, target.folder].filter(Boolean).join(': ')))
        .child(div().text_color(t.muted).child(`${target.space ? 'Closes this workspace and stops its terminals. ' : ''}Deletes the checkout, including ignored files. The branch stays.`))
        .when(!!info?.owner, el => el.child(div().text_color(t.ansi3).child(`Locked: ${info.owner}`)))
        .when(!!this.error, el => el.child(div().text_color(t.blocked).child(this.error)))
        .when(!!info?.status, el => el.child(div().text_color(t.ansi3).child('Uncommitted changes:\n' + info.status.slice(0, 500)))))
      .when(this.force && !!info, el => el.child(div().text_color(t.blocked).font_semibold()
        .child('Bypasses locks. Uncommitted files and unpushed submodule work can be permanently lost.')))
      .child(h_flex().gap(10).justify_end()
        .when(!!this.busy, el => el.child('Working…'))
        .when(!this.busy && !!info && this.force, el => el
          .child(button('confirm','Force remove  ⇧↵',cx => this.submit(cx),true)).child(div().flex_1()))
        .when(!this.busy, el => el.child(button('cancel','Cancel',cancel)))
        .when(!this.busy && !!info && !this.force, el => el.child(blocked
          ? button('review','Force remove…  F', review,true)
          : button('normal','Remove  ↵',cx => this.submit(cx),true))));
  }
}
