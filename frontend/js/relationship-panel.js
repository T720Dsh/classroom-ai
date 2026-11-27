import { postJSON } from "./api.js?v=21";

export class RelationshipPanel {
  constructor(root, sessionId, onOpen, api = postJSON, startNewWeek = null, importWeek = null) {
    this.root = root; this.sessionId = sessionId; this.onOpen = onOpen; this.api = api;
    this.busy = false; this.state = null;
    this.needsRefresh = false;
    this.viewGeneration = 0;
    root.querySelector("[data-restart]")?.addEventListener("click", () => {
      if (this.busy || this.needsRefresh || !this.state?.ending || !startNewWeek) return;
      this.sessionId = startNewWeek();
      this.state = null;
      this.onSessionChanged?.(this.sessionId);
      this.request("state");
    });
    root.querySelector("[data-close]").addEventListener("click", () => this.close());
    root.querySelector("[data-import]")?.addEventListener("click", () => importWeek?.());
    root.querySelector("[data-refresh]")?.addEventListener("click", () => this.request("state"));
    root.querySelector("[data-export]")?.addEventListener("click", () => this.exportSave());
    root.querySelector("[data-day]").addEventListener("click", () => {
      if (this.busy || this.needsRefresh || !this.state || this.state.ending) return;
      if (this.state && this.state.energy > 0 && !this.state.ending) {
        const prompt = this.state.day === 7
          ? "今天还有行动能量。结算后本周不能继续行动，确定结算本周吗？"
          : "今天还有行动能量，确定结束今天吗？";
        const confirmed = globalThis.confirm?.(prompt) ?? false;
        if (!confirmed) return;
      }
      this.request("day");
    });
    root.addEventListener("keydown", e => {
      if (!this.active) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.close(); return; }
      if (e.key !== "Tab") return;
      const buttons = [...root.querySelectorAll("button")].filter(button => !button.disabled && !button.hidden && button.getAttribute?.("aria-hidden") !== "true");
      if (!buttons.length) return;
      const index = buttons.indexOf(globalThis.document?.activeElement);
      if (index < 0 || (e.shiftKey && index === 0) || (!e.shiftKey && index === buttons.length - 1)) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length - 1 : 0].focus();
      }
    });
    root.addEventListener("click", e => {
      const chat = e.target.closest("[data-chat]");
      if (chat) {
        if (this.busy || !this.onChat || !["li_ming","zhang_xue","chen_hao"].includes(chat.dataset.chat)) return;
        this.close(); this.onChat(chat.dataset.chat); return;
      }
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
  async exportSave() {
    if (this.busy || this.needsRefresh || !this.onExport) return;
    this.busy = true; this.render();
    const message = this.root.querySelector("[data-message]");
    try {
      const result = await this.api("/api/relationships/export", {session_id:this.sessionId});
      if (result.session_id !== this.sessionId) throw new Error("Session mismatch");
      this.onExport(result.save);
      message.textContent = "已请求浏览器下载进度备份；请确认文件已保存。可用导入按钮恢复到新会话。";
    } catch { message.textContent = "未能下载备份，原进度未重置，请重试导出。"; }
    finally { this.busy = false; this.render(); }
  }
  async request(endpoint, action = {}) {
    if (this.busy || (this.needsRefresh && endpoint !== "state")) return;
    const viewGeneration = this.viewGeneration;
    this.busy = true; this.render();
    const message = this.root.querySelector("[data-message]");
    message.textContent = "正在更新…";
    try {
      const result = await this.api("/api/relationships/" + endpoint, {session_id: this.sessionId, ...(endpoint !== "state" && this.state ? {expected_day: this.state.day} : {}), ...action});
      if (result.session_id !== this.sessionId) throw new Error("session mismatch");
      const candidate = result.state;
      this.validateState(candidate);
      this.state = candidate;
      this.needsRefresh = false;
      message.textContent = result.reaction?.line || "";
      if (endpoint === "action" && result.reaction && viewGeneration === this.viewGeneration) {
        // The server already committed this action; presentation failure must not imply retry.
        try { this.onReaction?.(result.reaction); }
        catch { message.textContent = "行动已完成，角色反馈暂不可用；请勿重复执行。"; }
      }
    } catch {
      this.needsRefresh = true;
      message.textContent = "未能确认服务器结果，行动可能已经完成。请先刷新状态，勿重复执行。";
    } finally { this.busy = false; this.render(); }
  }
  validateState(candidate) {
    const boundedInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    if (!candidate || !boundedInt(candidate.day, 1, 7) || !boundedInt(candidate.energy, 0, 6) ||
        !boundedInt(candidate.stress, 0, 100) ||
        ![null, "connected", "needs_support"].includes(candidate.ending) ||
        !candidate.relationships || typeof candidate.relationships !== "object" || Array.isArray(candidate.relationships) ||
        Object.values(candidate.relationships).some(value => !boundedInt(value, -100, 100)))
      throw new Error("Invalid relationship state");
  }
  render() {
    const summary = this.root.querySelector("[data-summary]");
    const s = this.state;
    summary.textContent = s ? `第 ${s.day}/7 天 · 能量 ${s.energy}/6 · 压力 ${s.stress}/100` : "加载班级日程";
    const daily = s?.agenda;
    const agendaText = this.root.querySelector("[data-agenda]");
    if (agendaText) agendaText.textContent = daily ? `今日主题：${daily.title} · ${daily.prompt}` : "";
    for (const button of this.root.querySelectorAll("[data-action]")) {
      if (button.dataset?.action === "help") button.textContent = (daily?.help_labels?.[button.dataset.npc] || "帮助") + "（2能量）";
    }
    const names = {li_ming:"李明", zhang_xue:"张雪", chen_hao:"陈浩"};
    for (const row of this.root.querySelectorAll("[data-bond]")) {
      row.textContent = names[row.dataset.bond] + " · 关系 " + (s?.relationships[row.dataset.bond] ?? 0);
    }
    for (const bar of this.root.querySelectorAll("[data-bond-progress]")) { const bond=s?.relationships[bar.dataset.bondProgress]??0; bar.value=Math.max(0,Math.min(20,bond)); bar.title=`关系 ${bond} / 目标20`; bar.setAttribute?.("aria-label",`${names[bar.dataset.bondProgress]}关系目标进度`); bar.setAttribute?.("aria-valuetext",`当前关系 ${bond}，目标20，${bond>=20?"已达标":`还差 ${20-bond} 点`}`); }
    for (const label of this.root.querySelectorAll("[data-bond-goal]")) { const bond=s?.relationships[label.dataset.bondGoal]??0; label.textContent=bond>=20?"已达本周目标":`距离目标还差 ${20-bond} 点`; }
    const ending = this.root.querySelector("[data-ending]");
    ending.textContent = s?.ending ? (s.ending === "connected" ? "本周结算：建立班级联系" : "本周结算：还需要更多支持") : "目标：七日内与三位同学各建立20点关系，压力不高于60。";
    if (s?.ending) {
      const missing = Object.entries(names).filter(([id]) => (s.relationships[id] ?? 0) < 20)
        .map(([id, name]) => `${name}还差 ${20 - (s.relationships[id] ?? 0)} 点`);
      if (s.stress > 60) missing.push(`压力超出 ${s.stress - 60} 点`);
      ending.textContent += missing.length ? `。下周建议：${missing.join("；")}` : "。三位同学目标均已达到，压力也保持在范围内。";
    }
    for (const button of this.root.querySelectorAll("[data-action], [data-day]")) {
      const option = button.dataset?.action ? s?.action_options?.[button.dataset.npc]?.[button.dataset.action] : null;
      button.disabled = this.busy || this.needsRefresh || !s || !!s.ending || (!!button.dataset?.action && !option?.enabled);
      const reasons = {used_today:"今天已执行", not_enough_energy:"行动能量不足", week_completed:"本周已结算"};
      button.title = option ? (reasons[option.reason] || "") : "";
    }
    for (const button of this.root.querySelectorAll("[data-chat]")) button.disabled = this.busy;
    const importButton = this.root.querySelector("[data-import]");
    if (importButton) importButton.disabled = this.busy;
    const exportButton = this.root.querySelector("[data-export]");
    if (exportButton) exportButton.disabled = this.busy || this.needsRefresh;
    const refresh = this.root.querySelector("[data-refresh]");
    if (refresh) refresh.disabled = this.busy;
    const restart = this.root.querySelector("[data-restart]");
    if (restart) { restart.hidden = !s?.ending; restart.disabled = this.busy || this.needsRefresh || !s?.ending; }
    this.root.querySelector("[data-day]").textContent = s?.day === 7 ? "结算本周" : "结束今天 → 下一天";
    const focused = globalThis.document?.activeElement;
    if (this.active && this.root.contains?.(focused) && (focused.disabled || focused.hidden))
      this.root.querySelector("[data-close]").focus();
  }
}
