/**
 * In-browser stand-in for the Supabase client, used only by the demo build.
 * Implements just the query-builder calls the app makes, over in-memory
 * tables seeded with sample data. Changes are kept in this browser only.
 */
import defaultCodes from "./default-codes.json";
import { seed, DEMO_USER } from "./seed";

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;
type Result = { data: unknown; error: { message: string } | null };

const STORE_KEY = "grooming-credits-demo-v2";
let db: Tables = load();
let signedIn = true;
const listeners = new Set<() => void>();

function load(): Tables {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return seed();
}
function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
  } catch {}
  setTimeout(() => listeners.forEach((l) => l()), 0);
}
export function resetDemo() {
  db = seed();
  persist();
}

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const STEPS = ["precut", "bath", "dry", "clipper", "scissor"] as const;

/** Column defaults and triggers that the real database applies. */
function applyInsert(table: string, row: Row): Row {
  const r: Row = { id: uid(), created_at: new Date().toISOString(), ...row };
  if (table === "employees") {
    r.active ??= true;
    r.sort_order ??= 0;
    r.position ??= null;
  }
  if (table === "service_codes") {
    r.active ??= true;
    r.is_addon ??= false;
    r.label ??= null;
    r.family ??= "Other";
    r.sort_order ??= 0;
    for (const s of STEPS) r[s] ??= 0;
  }
  if (table === "appointments") {
    for (const k of ["time_in", "time_out", "lead_employee_id", "notes", "arrived_at", "picked_up_at"]) r[k] ??= null;
  }
  if (table === "appointment_services" && r.service_code_id) {
    const c = db.service_codes.find((x) => x.id === r.service_code_id && x.shop_id === r.shop_id);
    if (c) {
      r.code = c.code;
      for (const s of STEPS) r[s] = c[s];
    }
  }
  if (table === "shop_tasks") {
    r.credits ??= 0.5;
    r.employee_id ??= null;
    r.done_at ??= null;
  }
  if (table === "step_signoffs") r.signed_at ??= new Date().toISOString();
  return r;
}

function withComputed(table: string, row: Row): Row {
  if (table === "service_codes") {
    return { ...row, total: Math.round(STEPS.reduce((t, s) => t + Number(row[s] ?? 0), 0) * 100) / 100 };
  }
  return row;
}

function myShops(): Set<string> {
  return new Set(db.shop_members.filter((m) => m.user_id === DEMO_USER.id).map((m) => m.shop_id as string));
}

/** Row-level security, demo edition: only rows of shops you belong to. */
function visible(table: string, row: Row): boolean {
  const shops = myShops();
  if (table === "shops") return shops.has(row.id as string);
  if ("shop_id" in row) return shops.has(row.shop_id as string);
  return true;
}

function project(table: string, row: Row, select: string): Row {
  const r = withComputed(table, row);
  const parts = select.split(/,(?![^(]*\))/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0 || (parts.length === 1 && parts[0] === "*")) return { ...r };
  const out: Row = {};
  for (const p of parts) {
    const m = p.match(/^(\w+)\((.*)\)$/);
    if (p === "*") Object.assign(out, r);
    else if (m) {
      const [, rel, inner] = m;
      if (table === "shop_members" && rel === "shops") {
        const s = db.shops.find((x) => x.id === r.shop_id);
        out.shops = s ? project("shops", s, inner) : null;
      } else {
        out[rel] = (db[rel] ?? []).filter((x) => x.appointment_id === r.id).map((x) => project(rel, x, inner));
      }
    } else out[p] = r[p];
  }
  return out;
}

type Filter = (r: Row) => boolean;

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean; nullsFirst: boolean }[] = [];
  private op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: Row[] = [];
  private fields: Row = {};
  private cols = "*";
  private returning = false;
  private wantSingle = false;
  private conflict: string[] = [];

  constructor(private table: string) {}

  select(cols = "*") {
    if (this.op === "select") this.cols = cols;
    else {
      this.returning = true;
      this.cols = cols;
    }
    return this;
  }
  insert(v: Row | Row[]) {
    this.op = "insert";
    this.payload = Array.isArray(v) ? v : [v];
    return this;
  }
  upsert(v: Row | Row[], opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = Array.isArray(v) ? v : [v];
    this.conflict = (opts?.onConflict ?? "id").split(",").map((s) => s.trim());
    return this;
  }
  update(f: Row) {
    this.op = "update";
    this.fields = f;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(col: string, v: unknown) {
    this.filters.push((r) => r[col] === v);
    return this;
  }
  in(col: string, vs: unknown[]) {
    this.filters.push((r) => vs.includes(r[col]));
    return this;
  }
  gte(col: string, v: string) {
    this.filters.push((r) => String(r[col]) >= v);
    return this;
  }
  lte(col: string, v: string) {
    this.filters.push((r) => String(r[col]) <= v);
    return this;
  }
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending ?? true, nullsFirst: opts?.nullsFirst ?? false });
    return this;
  }
  single() {
    this.wantSingle = true;
    return this;
  }

  private run(): Result {
    const rows = db[this.table];
    if (!rows) return { data: null, error: { message: `Unknown table ${this.table}` } };
    const match = (r: Row) => visible(this.table, r) && this.filters.every((f) => f(r));

    if (this.op === "select") {
      let out = rows.filter(match);
      for (const o of [...this.orders].reverse()) {
        out = [...out].sort((a, b) => {
          const x = a[o.col], y = b[o.col];
          if (x == null && y == null) return 0;
          if (x == null) return o.nullsFirst ? -1 : 1;
          if (y == null) return o.nullsFirst ? 1 : -1;
          const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
          return o.asc ? c : -c;
        });
      }
      const data = out.map((r) => project(this.table, r, this.cols));
      return { data: this.wantSingle ? data[0] ?? null : data, error: null };
    }

    if (this.op === "insert" || this.op === "upsert") {
      const shops = myShops();
      const written: Row[] = [];
      for (const p of this.payload) {
        if ("shop_id" in p && !shops.has(p.shop_id as string)) {
          return { data: null, error: { message: "new row violates row-level security policy" } };
        }
        const dupKey = uniqueClash(this.table, p);
        if (this.op === "upsert") {
          const existing = rows.find((r) => this.conflict.every((k) => r[k] === p[k]));
          if (existing) {
            Object.assign(existing, p);
            written.push(existing);
            continue;
          }
        } else if (dupKey) {
          return { data: null, error: { message: `duplicate key value violates unique constraint "${dupKey}"` } };
        }
        const r = applyInsert(this.table, p);
        rows.push(r);
        written.push(r);
      }
      persist();
      const data = written.map((r) => project(this.table, r, this.cols));
      return { data: this.wantSingle ? data[0] : this.returning ? data : null, error: null };
    }

    if (this.op === "update") {
      const targets = rows.filter(match);
      for (const r of targets) {
        const dup = uniqueClash(this.table, { ...r, ...this.fields }, r.id as string);
        if (dup) return { data: null, error: { message: `duplicate key value violates unique constraint "${dup}"` } };
      }
      targets.forEach((r) => Object.assign(r, this.fields));
      persist();
      return { data: null, error: null };
    }

    // delete, with the cascades the real schema has
    const gone = rows.filter(match);
    db[this.table] = rows.filter((r) => !gone.includes(r));
    if (this.table === "appointments") {
      const ids = new Set(gone.map((r) => r.id));
      db.appointment_services = db.appointment_services.filter((r) => !ids.has(r.appointment_id));
      db.step_signoffs = db.step_signoffs.filter((r) => !ids.has(r.appointment_id));
    }
    persist();
    return { data: null, error: null };
  }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve()
      .then(() => this.run())
      .then(ok, bad);
  }
}

function uniqueClash(table: string, r: Row, selfId?: string): string | null {
  const same = (a: unknown, b: unknown) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  const others = db[table].filter((x) => x.id !== selfId && x.shop_id === r.shop_id);
  if (table === "employees" && others.some((x) => same(x.name, r.name))) return "employees_shop_name_idx";
  if (table === "service_codes" && others.some((x) => same(x.code, r.code))) return "service_codes_shop_code_idx";
  return null;
}

function rpc(name: string, args: Row): Promise<Result> {
  return Promise.resolve().then(() => {
    if (name === "create_shop") {
      const id = uid();
      db.shops.push({ id, name: String(args.p_name).trim(), location: args.p_location ?? null, created_at: new Date().toISOString() });
      db.shop_members.push({ shop_id: id, user_id: DEMO_USER.id, role: "owner", created_at: new Date().toISOString() });
      for (const c of defaultCodes) db.service_codes.push(applyInsert("service_codes", { ...c, shop_id: id }));
      persist();
      return { data: id, error: null };
    }
    if (name === "list_shop_members") {
      if (!myShops().has(args.p_shop as string)) return { data: [], error: null };
      const data = db.shop_members
        .filter((m) => m.shop_id === args.p_shop)
        .map((m) => ({ user_id: m.user_id, role: m.role, email: db.users.find((u) => u.id === m.user_id)?.email ?? "" }));
      return { data, error: null };
    }
    if (name === "add_shop_member") {
      const user = db.users.find((u) => String(u.email).toLowerCase() === String(args.p_email).trim().toLowerCase());
      if (!user) return { data: "no_account", error: null };
      const existing = db.shop_members.find((m) => m.shop_id === args.p_shop && m.user_id === user.id);
      if (existing) existing.role = args.p_role;
      else db.shop_members.push({ shop_id: args.p_shop, user_id: user.id, role: args.p_role, created_at: new Date().toISOString() });
      persist();
      return { data: "added", error: null };
    }
    return { data: null, error: { message: `Unknown function ${name}` } };
  });
}

type Channel = { on: (...a: unknown[]) => Channel; subscribe: () => Channel; _cb: (() => void)[] };

export const fakeClient = {
  from: (t: string) => new Query(t),
  rpc,
  channel: (): Channel => {
    const ch: Channel = {
      _cb: [],
      on: (...a: unknown[]) => {
        const cb = a[a.length - 1] as () => void;
        ch._cb.push(cb);
        return ch;
      },
      subscribe: () => {
        ch._cb.forEach((cb) => listeners.add(cb));
        return ch;
      },
    };
    return ch;
  },
  removeChannel: (ch: Channel) => {
    ch._cb.forEach((cb) => listeners.delete(cb));
  },
  auth: {
    getUser: async () => ({ data: { user: signedIn ? { id: DEMO_USER.id, email: DEMO_USER.email } : null }, error: null }),
    signInWithPassword: async () => {
      signedIn = true;
      return { data: {}, error: null };
    },
    signUp: async () => {
      signedIn = true;
      return { data: { session: {} }, error: null };
    },
    signOut: async () => {
      signedIn = false;
      return { error: null };
    },
  },
};
