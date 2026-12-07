/** Minimal recording stand-in for CanvasRenderingContext2D (jsdom has no canvas). */
export interface FakeCtx {
  ctx: CanvasRenderingContext2D;
  texts: string[];
  calls: string[];
  fonts: string[];
}

export function createFakeContext(): FakeCtx {
  const texts: string[] = [];
  const calls: string[] = [];
  const fonts: string[] = [];
  const state: Record<string, unknown> = { font: "10px sans-serif" };
  const target = {
    fillText(s: string) {
      texts.push(s);
      fonts.push(String(state.font));
    },
    measureText(s: string) {
      const m = /(\d+)px/.exec(String(state.font));
      const size = m ? Number(m[1]) : 10;
      return { width: s.length * size * 0.55 } as TextMetrics;
    },
    createLinearGradient() {
      return { addColorStop() {} } as unknown as CanvasGradient;
    },
  };
  const ctx = new Proxy(target, {
    get(t, key: string) {
      if (key in t) return (t as Record<string, unknown>)[key];
      if (key in state) return state[key];
      return (...args: unknown[]) => {
        calls.push(key + "(" + args.length + ")");
      };
    },
    set(_t, key: string, value) {
      state[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, texts, calls, fonts };
}
