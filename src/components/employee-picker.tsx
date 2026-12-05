"use client";
import { motion } from "motion/react";
import { useShop } from "@/lib/shop-context";
import { Button, Modal } from "./ui";

export function EmployeePicker({
  title,
  subtitle,
  current,
  onPick,
  onClear,
  onClose,
}: {
  title: string;
  subtitle?: string;
  current?: string | null;
  onPick: (employeeId: string) => void;
  onClear?: () => void;
  onClose: () => void;
}) {
  const { employees } = useShop();
  const active = employees.filter((e) => e.active || e.id === current);
  return (
    <Modal title={title} onClose={onClose}>
      {subtitle && <p className="-mt-2 mb-4 text-stone-500 dark:text-stone-400">{subtitle}</p>}
      {active.length === 0 ? (
        <p className="text-stone-600 dark:text-stone-300">No staff yet. Add your team under Settings → Staff.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {active.map((e, i) => (
            <motion.button
              key={e.id}
              onClick={() => onPick(e.id)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.03 * i, type: "spring", stiffness: 400, damping: 28 }}
              whileTap={{ scale: 0.95 }}
              className={`min-h-16 rounded-2xl border px-3 py-2 text-lg font-semibold ${
                e.id === current
                  ? "border-transparent bg-gradient-to-b from-teal-600 to-teal-700 text-white shadow-md shadow-teal-900/20"
                  : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shadow-sm hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950"
              }`}
            >
              {e.name}
              {e.position && <span className="block text-xs font-normal opacity-70">{e.position}</span>}
            </motion.button>
          ))}
        </div>
      )}
      {current && onClear && (
        <Button variant="danger" className="mt-4 w-full" onClick={onClear}>
          Clear sign-off
        </Button>
      )}
    </Modal>
  );
}
