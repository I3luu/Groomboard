"use client";
import { hardNavigate } from "@/lib/hard-navigate";
import { AppBackdrop } from "@/components/app-backdrop";
import { Nav } from "@/components/nav";
import { CreateShopForm } from "@/components/create-shop";
import { ShopProvider } from "@/lib/shop-context";
import { supabase } from "@/lib/supabase/client";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ShopProvider
      noShop={(reload) => (
        <main className="mx-auto w-full max-w-md p-6">
          <h1 className="mb-2 text-2xl font-semibold">Set up your shop</h1>
          <p className="mb-6 text-stone-600 dark:text-stone-300">
            You are not part of a shop yet. Create one, or ask a shop owner to add your email.
          </p>
          <CreateShopForm onCreated={() => reload()} />
          <button
            className="mt-8 text-sm text-stone-500 dark:text-stone-400 underline"
            onClick={async () => {
              await supabase().auth.signOut();
              hardNavigate("/login");
            }}
          >
            Sign out
          </button>
        </main>
      )}
    >
      <AppBackdrop />
      <Nav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-5">{children}</main>
    </ShopProvider>
  );
}
