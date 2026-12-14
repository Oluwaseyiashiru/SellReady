// One Durable Object instance keeps what must last past today: each visitor's
// share link (friends who opened it and extra packs earned) and the WhatsApp
// sign-up list. Unlike the daily counter, it never resets.
//
// Nothing here is public. The sign-up list can only be read through /admin
// with the EXPORT_TOKEN secret.
import { DurableObject } from "cloudflare:workers";

/** Extra packs one share link can hold at a time. */
const MAX_BONUS = 20;
/** Friends counted for one link from the same connection each day. */
const PER_NETWORK_PER_DAY = 2;
/** Sign-ups accepted from one connection each day. */
const SIGNUPS_PER_NETWORK_PER_DAY = 5;

export interface Mine {
  friends: number;
  bonus: number;
  joined: boolean;
}

export interface SignupInput {
  code: string;
  number: string;
  name: string;
  business: string;
  offers: boolean;
}

export type SignupResult = { ok: true; bonus: number; already: boolean } | { ok: false; reason: "too_many" };

export type SignupRow = {
  number: string;
  name: string;
  business: string;
  offers: number;
  created: string;
  updated: string;
};

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export class LeadStore extends DurableObject<Record<string, unknown>> {
  constructor(ctx: DurableObjectState, env: Record<string, unknown>) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS links (
      code TEXT PRIMARY KEY,
      friends INTEGER NOT NULL DEFAULT 0,
      bonus INTEGER NOT NULL DEFAULT 0,
      joined INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS visits (
      ref TEXT NOT NULL,
      visitor TEXT NOT NULL,
      network TEXT NOT NULL,
      day TEXT NOT NULL,
      PRIMARY KEY (ref, visitor)
    )`);
    sql.exec(`CREATE TABLE IF NOT EXISTS signups (
      number TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      business TEXT NOT NULL,
      offers INTEGER NOT NULL,
      code TEXT NOT NULL,
      network TEXT NOT NULL,
      created TEXT NOT NULL,
      updated TEXT NOT NULL
    )`);
  }

  private ensure(code: string): void {
    this.ctx.storage.sql.exec("INSERT OR IGNORE INTO links (code, created) VALUES (?, ?)", code, new Date().toISOString());
  }

  async mine(code: string): Promise<Mine> {
    const row = this.ctx.storage.sql
      .exec<{ friends: number; bonus: number; joined: number }>("SELECT friends, bonus, joined FROM links WHERE code = ?", code)
      .toArray()[0];
    return { friends: row?.friends ?? 0, bonus: row?.bonus ?? 0, joined: !!row?.joined };
  }

  /**
   * A friend opened someone's share link. Counts each friend's device once per
   * link, and at most a few per connection per day, so one person reloading
   * can't farm packs.
   */
  async visit(ref: string, visitor: string, network: string): Promise<boolean> {
    if (ref === visitor) return false;
    const sql = this.ctx.storage.sql;
    const day = today();
    if (sql.exec("SELECT 1 FROM visits WHERE ref = ? AND visitor = ?", ref, visitor).toArray().length) return false;
    const fromHere = sql
      .exec<{ n: number }>("SELECT COUNT(*) AS n FROM visits WHERE ref = ? AND network = ? AND day = ?", ref, network, day)
      .one().n;
    if (fromHere >= PER_NETWORK_PER_DAY) return false;
    sql.exec("INSERT INTO visits (ref, visitor, network, day) VALUES (?, ?, ?, ?)", ref, visitor, network, day);
    this.ensure(ref);
    sql.exec("UPDATE links SET friends = friends + 1, bonus = MIN(?, bonus + 1) WHERE code = ?", MAX_BONUS, ref);
    return true;
  }

  /** Spends one extra pack, if the link has one. */
  async useBonus(code: string): Promise<boolean> {
    const sql = this.ctx.storage.sql;
    const left = sql.exec<{ bonus: number }>("SELECT bonus FROM links WHERE code = ?", code).toArray()[0]?.bonus ?? 0;
    if (left <= 0) return false;
    sql.exec("UPDATE links SET bonus = bonus - 1 WHERE code = ?", code);
    return true;
  }

  /** Gives an extra pack back when the AI failed before writing anything. */
  async refundBonus(code: string): Promise<void> {
    this.ensure(code);
    this.ctx.storage.sql.exec("UPDATE links SET bonus = MIN(?, bonus + 1) WHERE code = ?", MAX_BONUS, code);
  }

  /**
   * Adds or updates a WhatsApp sign-up. The first sign-up from a device earns
   * one extra free pack; a number already on the list is updated, not counted twice.
   */
  async signup(s: SignupInput, network: string): Promise<SignupResult> {
    const sql = this.ctx.storage.sql;
    const now = new Date().toISOString();
    const existing = sql.exec<{ code: string }>("SELECT code FROM signups WHERE number = ?", s.number).toArray()[0];
    if (!existing) {
      const fromHere = sql
        .exec<{ n: number }>("SELECT COUNT(*) AS n FROM signups WHERE network = ? AND substr(created, 1, 10) = ?", network, today())
        .one().n;
      if (fromHere >= SIGNUPS_PER_NETWORK_PER_DAY) return { ok: false, reason: "too_many" };
      sql.exec(
        "INSERT INTO signups (number, name, business, offers, code, network, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        s.number, s.name, s.business, s.offers ? 1 : 0, s.code, network, now, now,
      );
    } else {
      sql.exec(
        "UPDATE signups SET name = ?, business = ?, offers = ?, updated = ? WHERE number = ?",
        s.name, s.business, s.offers ? 1 : 0, now, s.number,
      );
    }
    this.ensure(s.code);
    const link = sql.exec<{ joined: number }>("SELECT joined FROM links WHERE code = ?", s.code).one();
    let already = true;
    if (!existing && !link.joined) {
      sql.exec("UPDATE links SET joined = 1, bonus = MIN(?, bonus + 1) WHERE code = ?", MAX_BONUS, s.code);
      already = false;
    }
    return { ok: true, bonus: (await this.mine(s.code)).bonus, already };
  }

  async signups(): Promise<SignupRow[]> {
    return this.ctx.storage.sql
      .exec<SignupRow>("SELECT number, name, business, offers, created, updated FROM signups ORDER BY created")
      .toArray();
  }

  async summary(): Promise<{ signups: number; offers: number; links: number; friends: number }> {
    const sql = this.ctx.storage.sql;
    const s = sql.exec<{ n: number; o: number }>("SELECT COUNT(*) AS n, COALESCE(SUM(offers), 0) AS o FROM signups").one();
    const l = sql.exec<{ n: number; f: number }>("SELECT COUNT(*) AS n, COALESCE(SUM(friends), 0) AS f FROM links WHERE friends > 0").one();
    return { signups: s.n, offers: s.o, links: l.n, friends: l.f };
  }

  /** Lets someone leave the list: deletes their number. */
  async remove(number: string): Promise<boolean> {
    const before = this.ctx.storage.sql.exec("SELECT 1 FROM signups WHERE number = ?", number).toArray().length;
    this.ctx.storage.sql.exec("DELETE FROM signups WHERE number = ?", number);
    return before > 0;
  }
}
