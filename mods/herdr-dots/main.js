import { View, div } from 'gpui-kit';
import { v_flex, ScrollHandle } from 'gpui-base';
import { spaces, theme, run } from 'herdr';

const colors = { blocked: '#f7768e', working: '#e0af68', done: '#7aa2f7', idle: '#67c994', none: '#8992a8' };

export default class WorkspaceDots extends View {
  init() { this.scroll = ScrollHandle.new(); }

  render() {
    const all = spaces();
    const active = all.findIndex(s => s.active);
    if (active >= 0 && active !== this.active) this.scroll.scroll_to_item(active);
    this.active = active;
    return v_flex().size_full().justify_center().items_center().bg(theme().chrome)
      .child(v_flex().id('dots').min_h(0).w_full().overflow_y_scroll().track_scroll(this.scroll)
        .children(all.map(s => v_flex().id(s.id).flex_none().h(24).w_full().justify_center().items_center()
          .cursor_pointer().rounded(6).hover(el => el.bg(theme().hover))
          .on_click(() => run('space.select', { id: s.id }))
          .child(div().size(s.active ? 13 : 8).rounded(20).bg(colors[s.status || 'none'])))));
  }
}
