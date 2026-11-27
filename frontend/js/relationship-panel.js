import { postJSON } from "./api.js?v=21";

export class RelationshipPanel {
  constructor(root, sessionId, onOpen, api = postJSON, startNewWeek = null) {
    this.root = root; this.sessionId = sessionId; this.onOpen = onOpen; this.api = api;
    this.busy = false; this.state = null;
    this.viewGeneration = 0;
    root.querySelector("[data-restart]")?.addEventListener("click", () => {
      if (this.busy || !this.state?.ending || !startNewWeek) return;
      this.sessionId = startNewWeek();
      this.state = null;
      this.onSessionChanged?.(this.sessionId);
      this.request("state");
    });
    root.querySelector("[data-close]").addEventListener("click", () => this.close());
    root.querySelector("[data-day]").addEventListener("click", () => this.request("day"));
    root.addEventListener("keydown", e => {
      if (!this.active) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.close(); return; }
      if (e.key !== "Tab") return;
      const buttons = [...root.querySelectorAll("button")].filter(button => !button.disabled);
      if (!buttons.length) return;
      const index = buttons.indexOf(globalThis.document?.activeElement);
      if (index < 0 || (e.shiftKey && index === 0) || (!e.shiftKey && index === buttons.length - 1)) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length - 1 : 0].focus();
      }
    });
    root.addEventListener("click", e => {
      const button = e.target.closest("[data-action]");
      if (button) this.request("action", {npc: button.dataset.npc, action: button.dataset.action});
    });
  }
  get active() { return !this.root.classList.contains("hidden"); }
  async open() {
    if (!this.active) this.returnFocus = globalThis.document?.activeElement;
    this.onOpen(); this.root.classList.remove("hidden");
    this.root.querySelector("[data-close]").focus();
    await this.request("state");
  }
  close() {
    this.viewGeneration++;
    this.root.classList.add("hidden");
    this.returnFocus?.focus();
  }
  async request(endpoint, action = {}) {
    if (this.busy) return;
    const viewGeneration = this.viewGeneration;
    this.busy = true; this.render();
    const message = this.root.querySelector("[data-message]");
    message.textContent = "正在更新…";
    try {
      const result = await this.api("/api/relationships/" + endpoint, {session_id: this.sessionId, ...action});
      if (result.session_id !== this.sessionId) throw new Error("session mismatch");
      this.state = result.state;
      message.textContent = result.reaction?.line || "";
      if (endpoint === "action" && result.reaction && viewGeneration === this.viewGeneration) {
        // The server already committed this action; presentation failure must not imply retry.
        try { this.onReaction?.(result.reaction); }
        catch { message.textContent = "行动已完成，角色反馈暂不可用；请勿重复执行。"; }
      }
    } catch {
      message.textContent = "操作未完成：可能今日已执行或能量不足。可关闭重开刷新，请勿连续点击。";
    } finally { this.busy = false; this.render(); }
  }
  render() {
    const summary = this.root.querySelector("[data-summary]");
    const s = this.state;
    summary.textContent = s ? `第 ${s.day}/7 天 · 能量 ${s.energy}/6 · 压力 ${s.stress}/100` : "加载班级日程";
    const names = {li_ming:"李明", zhang_xue:"张雪", chen_hao:"陈浩"};
    for (const row of this.root.querySelectorAll("[data-bond]")) {
      row.textContent = names[row.dataset.bond] + " · 关系 " + (s?.relationships[row.dataset.bond] ?? 0);
    }
    const ending = this.root.querySelector("[data-ending]");
    ending.textContent = s?.ending ? (s.ending === "connected" ? "本周结算：建立班级联系" : "本周结算：还需要更多支持") : "目标：七日内与三位同学各建立20点关系，压力不高于60。";
    for (const button of this.root.querySelectorAll("[data-action], [data-day]")) {
      const option = button.dataset?.action ? s?.action_options?.[button.dataset.npc]?.[button.dataset.action] : null;
      button.disabled = this.busy || !s || !!s.ending || (!!button.dataset?.action && !option?.enabled);
      const reasons = {used_today:"今天已执行", not_enough_energy:"行动能量不足", week_completed:"本周已结算"};
      button.title = option ? (reasons[option.reason] || "") : "";
    }
    const restart = this.root.querySelector("[data-restart]");
    if (restart) { restart.hidden = !s?.ending; restart.disabled = this.busy || !s?.ending; }
    this.root.querySelector("[data-day]").textContent = s?.day === 7 ? "结算本周" : "结束今天 → 下一天";
  }
}
