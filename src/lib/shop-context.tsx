"use client";
import { hardNavigate } from "@/lib/hard-navigate";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase/client";
import type { Employee, ServiceCode, Shop, ShopRole } from "./types";

interface ShopState {
  userId: string;
  email: string;
  shops: (Shop & { role: ShopRole })[];
  shop: Shop & { role: ShopRole };
  canManage: boolean;
  employees: Employee[];
  codes: ServiceCode[];
  switchShop: (id: string) => void;
  reloadShops: () => Promise<void>;
  reloadSettings: () => Promise<void>;
}

const Ctx = createContext<ShopState | null>(null);
const STORAGE_KEY = "grooming-credits.shopId";

export function useShop(): ShopState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useShop must be used inside ShopProvider");
  return v;
}

type Loaded = { userId: string; email: string; shops: (Shop & { role: ShopRole })[] };

export function ShopProvider({
  children,
  noShop,
}: {
  children: ReactNode;
  noShop: (reload: () => Promise<void>) => ReactNode;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [codes, setCodes] = useState<ServiceCode[]>([]);

  const reloadShops = useCallback(async () => {
    const sb = supabase();
    const { data: userData } = await sb.auth.getUser();
    const user = userData.user;
    if (!user) {
      hardNavigate("/login");
      return;
    }
    const { data, error } = await sb
      .from("shop_members")
      .select("role, shops(id, name, location)")
      .eq("user_id", user.id);
    if (error) {
      setError(error.message);
      return;
    }
    const shops = (data ?? [])
      .map((r) => {
        const s = r.shops as unknown as Shop | null;
        return s ? { ...s, role: r.role as ShopRole } : null;
      })
      .filter((s): s is Shop & { role: ShopRole } => !!s)
      .sort((a, b) => a.name.localeCompare(b.name));
    setLoaded({ userId: user.id, email: user.email ?? "", shops });
    const saved = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    setShopId((cur) => {
      const want = cur ?? saved;
      return shops.find((s) => s.id === want)?.id ?? shops[0]?.id ?? null;
    });
  }, []);

  const reloadSettings = useCallback(async () => {
    if (!shopId) return;
    const sb = supabase();
    const [emp, cod] = await Promise.all([
      sb.from("employees").select("*").eq("shop_id", shopId).order("sort_order").order("name"),
      sb.from("service_codes").select("*").eq("shop_id", shopId).order("sort_order").order("code"),
    ]);
    if (emp.error || cod.error) {
      setError((emp.error ?? cod.error)!.message);
      return;
    }
    setEmployees(emp.data as Employee[]);
    setCodes(cod.data as ServiceCode[]);
  }, [shopId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from Supabase
    reloadShops();
  }, [reloadShops]);

  useEffect(() => {
    if (shopId) {
      localStorage.setItem(STORAGE_KEY, shopId);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- load the shop's lists
      reloadSettings();
    }
  }, [shopId, reloadSettings]);

  const shop = loaded?.shops.find((s) => s.id === shopId) ?? null;

  const value = useMemo<ShopState | null>(() => {
    if (!loaded || !shop) return null;
    return {
      userId: loaded.userId,
      email: loaded.email,
      shops: loaded.shops,
      shop,
      canManage: shop.role === "owner" || shop.role === "manager",
      employees,
      codes,
      switchShop: (id: string) => {
        setEmployees([]);
        setCodes([]);
        setShopId(id);
      },
      reloadShops,
      reloadSettings,
    };
  }, [loaded, shop, employees, codes, reloadShops, reloadSettings]);

  if (error) {
    return <div className="p-8 text-red-700 dark:text-red-300">Could not load your shops: {error}</div>;
  }
  if (!loaded) {
    return <div className="p-8 text-stone-500 dark:text-stone-400">Loading…</div>;
  }
  if (loaded.shops.length === 0 || !value) {
    return <>{noShop(reloadShops)}</>;
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
