// One active request. Cancelling/superseding invalidates callbacks even if transport ignores abort.
export class ChatRequest {
  constructor(transport) {
    this.transport = transport;
    this.generation = 0;
    this.controller = null;
  }
  cancel() {
    this.generation++;
    const controller = this.controller;
    this.controller = null;
    controller?.abort();
  }
  async submit(body, { onDelta = () => {}, onDone = () => {}, onError = () => {} } = {}) {
    this.cancel();
    const generation = this.generation;
    const controller = new AbortController();
    this.controller = controller;
    const current = () => generation === this.generation && !controller.signal.aborted;
    try {
      const done = await this.transport(body, {
        signal: controller.signal,
        onDelta: text => { if (current()) onDelta(text); },
      });
      if (!current()) return null;
      onDone(done);
      return done;
    } catch (error) {
      if (!current()) return null;
      onError(error);
      return null;
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }
}
