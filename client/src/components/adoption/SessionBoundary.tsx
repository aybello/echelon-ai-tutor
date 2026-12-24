import { useState, useEffect, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { watchIdentityChanges } from "@shared/identityChange";
import { useT } from "@/lib/siteLanguage";

export function SessionBoundary({ children, refreshHref = "/community" }: { children: ReactNode; refreshHref?: string }) {
  const t = useT();
  const [retired, setRetired] = useState(false);
  useEffect(() => {
    const retire = () => flushSync(() => setRetired(true));
    const detach = watchIdentityChanges(retire);
    const restore = (event: PageTransitionEvent) => { if (event.persisted) retire(); };
    window.addEventListener("pageshow", restore);
    return () => { detach(); window.removeEventListener("pageshow", restore); };
  }, []);
  if (retired) return <a href={refreshHref} className="block p-5 text-sm text-blue-700 underline">
    {t("Refresh for your current account", "Actualiser pour le compte actuel")}
  </a>;
  return children;
}
