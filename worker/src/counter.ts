// One Durable Object instance keeps the free route's daily count, so the cap
// holds even when many people use the site at once. Visitors are stored only
// as a hash of their IP address and the day, and everything resets each day.
import { DurableObject } from "cloudflare:workers";

export type Refusal = "daily_limit" | "visitor_limit" | "paused";

export interface Reservation {
  ok: boolean;
  reason?: Refusal;
  left: number;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export class UsageCounter extends DurableObject {
  private async rollDay(): Promise<void> {
    const day = today();
    if ((await this.ctx.storage.get<string>("day")) !== day) {
      const pausedUntil = await this.ctx.storage.get<number>("pausedUntil");
      await this.ctx.storage.deleteAll();
      await this.ctx.storage.put("day", day);
      if (pausedUntil && pausedUntil > Date.now()) await this.ctx.storage.put("pausedUntil", pausedUntil);
    }
  }

  private async paused(): Promise<boolean> {
    const until = (await this.ctx.storage.get<number>("pausedUntil")) ?? 0;
    return until > Date.now();
  }

  async status(dailyLimit: number): Promise<Reservation> {
    await this.rollDay();
    const count = (await this.ctx.storage.get<number>("count")) ?? 0;
    const left = Math.max(0, dailyLimit - count);
    if (await this.paused()) return { ok: false, reason: "paused", left };
    return left > 0 ? { ok: true, left } : { ok: false, reason: "daily_limit", left: 0 };
  }

  /** Takes one pack from today's allowance, if there is one left. */
  async reserve(visitor: string, dailyLimit: number, perVisitor: number): Promise<Reservation> {
    await this.rollDay();
    if (await this.paused()) return { ok: false, reason: "paused", left: 0 };
    const count = (await this.ctx.storage.get<number>("count")) ?? 0;
    if (count >= dailyLimit) return { ok: false, reason: "daily_limit", left: 0 };
    const key = `v:${visitor}`;
    const mine = (await this.ctx.storage.get<number>(key)) ?? 0;
    if (mine >= perVisitor) return { ok: false, reason: "visitor_limit", left: dailyLimit - count };
    await this.ctx.storage.put({ count: count + 1, [key]: mine + 1 });
    return { ok: true, left: dailyLimit - count - 1 };
  }

  /** How many of today's own free packs this visitor has left. */
  async visitorLeft(visitor: string, perVisitor: number): Promise<number> {
    await this.rollDay();
    return Math.max(0, perVisitor - ((await this.ctx.storage.get<number>(`v:${visitor}`)) ?? 0));
  }

  /** Takes one pack from today's allowance for an extra pack earned by sharing. */
  async reserveExtra(dailyLimit: number): Promise<Reservation> {
    await this.rollDay();
    if (await this.paused()) return { ok: false, reason: "paused", left: 0 };
    const count = (await this.ctx.storage.get<number>("count")) ?? 0;
    if (count >= dailyLimit) return { ok: false, reason: "daily_limit", left: 0 };
    await this.ctx.storage.put("count", count + 1);
    return { ok: true, left: dailyLimit - count - 1 };
  }

  /** Gives an extra pack's place in today's allowance back. */
  async refundExtra(): Promise<void> {
    await this.rollDay();
    const count = (await this.ctx.storage.get<number>("count")) ?? 0;
    await this.ctx.storage.put("count", Math.max(0, count - 1));
  }

  /** Gives a pack back when the AI failed before writing anything. */
  async refund(visitor: string): Promise<void> {
    await this.rollDay();
    const count = (await this.ctx.storage.get<number>("count")) ?? 0;
    const key = `v:${visitor}`;
    const mine = (await this.ctx.storage.get<number>(key)) ?? 0;
    await this.ctx.storage.put({ count: Math.max(0, count - 1), [key]: Math.max(0, mine - 1) });
  }

  /** Stops the free route for a while, after Google says its free limit is used up. */
  async pause(ms: number): Promise<void> {
    await this.ctx.storage.put("pausedUntil", Date.now() + ms);
  }
}
