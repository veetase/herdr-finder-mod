// Adapted from herdrdev/herdr-layout-examples, tmux-prefix (Apache-2.0).
// Modified for configurable shortcuts, finder navigation and workspace indicators.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { closeOverlay, focused, hc, keys, nextCommand, openOverlay, props, run, spaces, theme } from "herdr";

const REPEAT_MS = 500;
const ACTIONS = new Map([
  ["find", ["Find workspace", "mod.open", { name: "herdr-finder" }]],
  ["new-tab", ["New tab", "tab.new"]],
  ["review", ["Open / resume Review", "review.open"]],
  ["split-right", ["Split right", "pane.split", { direction: "right" }]],
  ["split-down", ["Split down", "pane.split", { direction: "down" }]],
  ["close-pane", ["Close pane", "pane.close"]],
  ["next-tab", ["Next tab", "tab.next"]],
  ["prev-tab", ["Previous tab", "tab.prev"]],
  ["new-space", ["New space", "space.new"]],
  ["workspace-down", ["Workspace below", "dot.move", { step: 1 }, true]],
  ["workspace-up", ["Workspace above", "dot.move", { step: -1 }, true]],
  ["next-space", ["Next space", "space.next", {}, true]],
  ["prev-space", ["Previous space", "space.prev", {}, true]],
  ["zoom", ["Zoom pane", "pane.zoom"]],
  ["minimize", ["Minimize window", "window.minimize"]],
  ...["left", "right", "up", "down"].map(direction => [`focus-${direction}`, [`Focus ${direction}`, "pane.go", { direction }, true]]),
  ...Array.from({ length: 10 }, (_, i) => [`tab-${i+1}`, [`Tab ${i+1}`, "tab.select", { index: i+1 }]]),
]);

function forwardKey(e, key) {
  if (["enter", "tab", "backspace", "left", "right", "up", "down", "space"].includes(e.key)) return e.key;
  if (key === " ") return "space";
  if (/^[A-Z]$/.test(key)) return `shift+${key.toLowerCase()}`;
  if (key.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789`\\[],=-.';/".includes(key)) return key === "\\" ? "backslash" : key;
  return null;
}

export default class FinderPrefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.repeat = false;
    this.generation = 0;
    this.all = false;
    // The mod-specific key binding beats the global opener while we're open.
    cx.spawn(async (cx) => {
      for (;;) {
        const action = await nextCommand();
        if (action === "send-prefix") return this.sendPrefix(cx);
        const binding = ACTIONS.get(action);
        if (binding) this.perform(binding, cx);
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  send(key, cx) {
    this.generation++;
    const terminal = focused()?.terminal;
    if (!terminal) return this.dismiss();
    // hc starts its subprocess at the call, before closing cancels this view's tasks.
    const pending = hc(["keys", terminal, key]);
    cx.spawn(async () => {
      const result = await pending;
      if (result.code !== 0) console.log(`herdr-prefix: ${result.stderr}`);
    });
    this.dismiss();
  }

  sendPrefix(cx) {
    this.send(this.prefix().replaceAll("-", "+"), cx);
  }

  prefix() {
    return keys().find(b => b.section === "terminal" && b.action === "mod.open:herdr-prefix")?.keys || "ctrl-b";
  }

  key(e, cx) {
    cx.stop_propagation();
    const m = e.modifiers;
    if (e.key === "escape") return this.dismiss();
    const plain = !m.control && !m.alt && !m.platform;
    const key = plain ? (e.key_char ?? (m.shift && e.key.length === 1 ? e.key.toUpperCase() : e.key)) : e.key;
    if (plain && key === "?") {
      this.all = !this.all;
      this.repeat = false;
      this.generation++;
      cx.notify();
      return;
    }
    const forwarded = this.repeat && plain && forwardKey(e, key);
    if (forwarded) return this.send(forwarded, cx);
    this.dismiss();
  }

  perform(binding, cx) {
    const [, command, args = {}, repeatable = false] = binding;
    if (!repeatable) this.dismiss();
    if (command === "dot.move") {
      const dots = spaces();
      const i = dots.findIndex(s => s.active);
      if (i < 0 || dots.length < 2) return this.dismiss();
      run("space.select", { id: dots[(i + args.step + dots.length) % dots.length].id });
    } else if (command === "review.open") {
      openOverlay({ mod: "herdr-review-mod", props: { navigation: "open" }, kind: "dialog", width: 1, height: 1 });
    } else {
      run(command, args);
    }
    if (repeatable) {
      this.repeat = true;
      const generation = ++this.generation;
      cx.timer.after(REPEAT_MS, () => {
        if (this.generation === generation) this.dismiss();
      });
      cx.notify();
    }
  }

  render() {
    const t = theme();
    const order = ["find", "workspace-down", "workspace-up", ...ACTIONS.keys()];
    const rows = keys().flatMap(b => {
      if (b.section !== "mod:herdr-prefix" || !b.action.startsWith("herdr-prefix.")) return [];
      const action = b.action.slice("herdr-prefix.".length);
      const binding = ACTIONS.get(action);
      if (!binding || (!this.all && /^(left|right|up|down|\d)$/.test(b.keys))) return [];
      return [[b.keys, binding[0], binding[3], order.indexOf(action)]];
    }).sort((a, b) => a[3] - b[3]);
    return v_flex().id("herdr-prefix").track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .p(14).gap(8).bg(t.popover).text_color(t.foreground).text_size(12)
      .child(h_flex().justify_between().child(div().font_semibold().child(this.repeat ? `Repeat · ${REPEAT_MS} ms` : `${this.prefix()} · waiting for a key`))
        .child(div().text_color(t.muted).child("Esc cancel")))
      .child(v_flex().h(280).min_h(0).overflow_y_scrollbar().children(rows.map(([key, label, repeatable]) =>
        h_flex().h(20).flex_none().items_center().gap(12).child(div().w(98).text_color(t.accent).child(key))
          .child(div().flex_1().child(label)).child(div().text_color(t.dim).child(repeatable ? "repeat" : "")))))
      .child(div().text_color(t.muted).child("? all bindings · Edit shortcuts in keys.json"));
  }
}
