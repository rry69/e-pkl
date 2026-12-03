"use client";

/**
 * @description: Kokonut UI style green feedback alert banner for generated password credentials.
 * Features emerald theme, smooth entrance/exit, copy feedback, and dismiss button.
 */

import { router, usePage } from "@inertiajs/react";
import { Check, Copy, KeyRound, ShieldAlert, X } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect, useState } from "react";
import type { Flash } from "@/types/ui";

interface GeneratedCredentials {
  username: string;
  password: string;
}

export function GeneratedPasswordBanner() {
  const page = usePage<{ flash?: Flash }>();
  const initial =
    page.props?.flash?.generated_password ??
    (page as unknown as { flash?: Flash }).flash?.generated_password ??
    null;

  const [credentials, setCredentials] = useState<GeneratedCredentials | null>(
    initial
  );
  const [copied, setCopied] = useState(false);
  const [visible, setVisible] = useState(true);

  // Sync with initial page data or update if page props change
  useEffect(() => {
    const next =
      page.props?.flash?.generated_password ??
      (page as unknown as { flash?: Flash }).flash?.generated_password ??
      null;
    if (next) {
      setCredentials(next);
      setVisible(true);
    }
  }, [page.props?.flash, (page as unknown as { flash?: Flash }).flash]);

  // Listen to Inertia flash event for SPA updates
  useEffect(() => {
    return router.on("flash", (event) => {
      const flash = (event as CustomEvent).detail?.flash as Flash | undefined;
      if (flash?.generated_password) {
        setCredentials(flash.generated_password);
        setVisible(true);
      }
    });
  }, []);

  if (!credentials || !visible) {
    return null;
  }

  const copyToClipboard = async () => {
    try {
      const text = `Username: ${credentials.username}\nPassword: ${credentials.password}`;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <motion.div
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          className="relative overflow-hidden rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 shadow-sm dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
        >
          {/* Subtle indicator bar */}
          <div className="absolute inset-y-0 left-0 w-1.5 bg-emerald-600 dark:bg-emerald-400" />

          <div className="flex items-start justify-between gap-3 pl-2">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs dark:bg-emerald-500">
                <KeyRound className="size-5" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-emerald-900 dark:text-emerald-100">
                    Password Sementara Dibuat
                  </h3>
                  <span className="inline-flex items-center rounded-full bg-emerald-200/70 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-900/80 dark:text-emerald-300">
                    Wajib Ganti Password
                  </span>
                </div>
                <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
                  Sampaikan kredensial ini kepada pengguna. Password hanya
                  ditampilkan saat ini.
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 pt-1 font-mono text-xs">
                  <div className="rounded-md border border-emerald-300/80 bg-white/80 px-2.5 py-1 text-emerald-900 shadow-2xs dark:border-emerald-800/60 dark:bg-emerald-900/40 dark:text-emerald-200">
                    <span className="text-[10px] text-emerald-700 uppercase tracking-wider dark:text-emerald-400">
                      User:{" "}
                    </span>
                    <span className="font-semibold">{credentials.username}</span>
                  </div>

                  <div className="rounded-md border border-emerald-300/80 bg-white/80 px-2.5 py-1 text-emerald-900 shadow-2xs dark:border-emerald-800/60 dark:bg-emerald-900/40 dark:text-emerald-200">
                    <span className="text-[10px] text-emerald-700 uppercase tracking-wider dark:text-emerald-400">
                      Pass:{" "}
                    </span>
                    <span className="font-semibold">{credentials.password}</span>
                  </div>

                  <button
                    type="button"
                    onClick={copyToClipboard}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1 font-sans text-xs font-medium text-white transition-colors hover:bg-emerald-700 active:bg-emerald-800 dark:bg-emerald-500 dark:hover:bg-emerald-600"
                  >
                    {copied ? (
                      <>
                        <Check className="size-3.5" />
                        Tersalin!
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        Salin Kredensial
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label="Tutup"
              onClick={() => setVisible(false)}
              className="rounded-md p-1 text-emerald-700 transition-colors hover:bg-emerald-200/50 hover:text-emerald-900 dark:text-emerald-400 dark:hover:bg-emerald-900/60 dark:hover:text-emerald-200"
            >
              <X className="size-4" />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
