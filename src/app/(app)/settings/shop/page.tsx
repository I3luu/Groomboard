"use client";
import { useCallback, useEffect, useState } from "react";
import { CreateShopForm } from "@/components/create-shop";
import { Button, Card, ErrorNote, Field, inputClass } from "@/components/ui";
import { useShop } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";
import type { ShopRole } from "@/lib/types";

type Member = { user_id: string; email: string; role: ShopRole };

export default function ShopSettingsPage() {
  const { shop, userId, reloadShops, switchShop } = useShop();
  const isOwner = shop.role === "owner";
  const [name, setName] = useState(shop.name);
  const [location, setLocation] = useState(shop.location ?? "");
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShopRole>("staff");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const loadMembers = useCallback(async () => {
    const { data, error } = await supabase().rpc("list_shop_members", { p_shop: shop.id });
    if (error) setError(error.message);
    else setMembers(data as Member[]);
  }, [shop.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch members for this shop
    loadMembers();
  }, [loadMembers]);

  async function saveShop(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error } = await supabase()
      .from("shops")
      .update({ name: name.trim(), location: location.trim() || null })
      .eq("id", shop.id);
    if (error) return setError(error.message);
    setNotice("Saved.");
    reloadShops();
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const { data, error } = await supabase().rpc("add_shop_member", { p_shop: shop.id, p_email: email, p_role: role });
    if (error) return setError(error.message);
    if (data === "no_account") {
      return setError(`${email} has no login yet. Ask them to open the app and create an account first, then add them here.`);
    }
    setEmail("");
    setNotice("Added.");
    loadMembers();
  }

  async function setMemberRole(m: Member, r: ShopRole) {
    const { error } = await supabase().from("shop_members").update({ role: r }).eq("shop_id", shop.id).eq("user_id", m.user_id);
    if (error) setError(error.message);
    loadMembers();
  }

  async function removeMember(m: Member) {
    if (!window.confirm(`Remove ${m.email} from ${shop.name}?`)) return;
    const { error } = await supabase().from("shop_members").delete().eq("shop_id", shop.id).eq("user_id", m.user_id);
    if (error) setError(error.message);
    loadMembers();
  }

  return (
    <div className="grid max-w-4xl gap-4 lg:grid-cols-2">
      <Card className="space-y-3 p-4">
        <h2 className="text-lg font-semibold">This shop</h2>
        <form onSubmit={saveShop} className="space-y-3">
          <Field label="Name">
            <input className={inputClass} value={name} disabled={!isOwner} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Location">
            <input className={inputClass} value={location} disabled={!isOwner} onChange={(e) => setLocation(e.target.value)} />
          </Field>
          {isOwner && (
            <Button type="submit" variant="primary" disabled={!name.trim()}>
              Save
            </Button>
          )}
        </form>
      </Card>

      <Card className="space-y-3 p-4">
        <h2 className="text-lg font-semibold">Who can sign in to this shop</h2>
        <ul className="divide-y divide-stone-100">
          {members.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="flex-1 truncate">{m.email}</span>
              {isOwner && m.user_id !== userId ? (
                <>
                  <select className="min-h-10 rounded-lg border border-stone-300 dark:border-stone-600 px-2" value={m.role} onChange={(e) => setMemberRole(m, e.target.value as ShopRole)}>
                    <option value="owner">Owner</option>
                    <option value="manager">Manager</option>
                    <option value="staff">Staff</option>
                  </select>
                  <button className="min-h-10 rounded-lg px-2 text-sm text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950" onClick={() => removeMember(m)}>
                    Remove
                  </button>
                </>
              ) : (
                <span className="text-sm capitalize text-stone-500 dark:text-stone-400">{m.role}</span>
              )}
            </li>
          ))}
        </ul>
        {isOwner && (
          <form onSubmit={addMember} className="space-y-2 border-t border-stone-100 dark:border-stone-800 pt-3">
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Owners and managers can change codes and staff. Staff can run the board. A shared tablet can simply stay
              signed in as the owner.
            </p>
            <div className="flex flex-wrap gap-2">
              <input className={`${inputClass} flex-1`} type="email" placeholder="their@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <select className="min-h-11 rounded-lg border border-stone-300 dark:border-stone-600 px-2" value={role} onChange={(e) => setRole(e.target.value as ShopRole)}>
                <option value="staff">Staff</option>
                <option value="manager">Manager</option>
                <option value="owner">Owner</option>
              </select>
              <Button type="submit">Add</Button>
            </div>
          </form>
        )}
      </Card>

      <Card className="space-y-3 p-4 lg:col-span-2">
        <h2 className="text-lg font-semibold">Your shops</h2>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Each shop has its own staff, codes and boards. Switch between them from the menu at the top.
        </p>
        {showCreate ? (
          <CreateShopForm
            onCreated={async (id) => {
              await reloadShops();
              switchShop(id);
              setShowCreate(false);
            }}
          />
        ) : (
          <Button onClick={() => setShowCreate(true)}>+ Add another shop</Button>
        )}
      </Card>

      <div className="lg:col-span-2">
        <ErrorNote error={error} />
        {notice && <p className="text-sm text-teal-700 dark:text-teal-300">{notice}</p>}
      </div>
    </div>
  );
}
