import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { registerPWA } from "@/lib/pwa";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "tayto-install-dismissed";

export function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    void registerPWA();
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    const dismissed = Number(localStorage.getItem(KEY) || 0);
    if (standalone || Date.now() - dismissed < 14 * 864e5) return;
    let inIframe = false;
    try { inIframe = window.self !== window.top; } catch { inIframe = true; }
    if (inIframe) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS/.test(ua);
    if (isIos) {
      setIos(true);
      const t = setTimeout(() => setShow(true), 8000);
      return () => { clearTimeout(t); window.removeEventListener("beforeinstallprompt", onPrompt); };
    }
    const onInstalled = () => setShow(false);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!show || (!evt && !ios)) return null;

  const dismiss = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setShow(false);
  };

  return (
    <div className="safe-bottom fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md md:bottom-6">
      <div className="surface-card flex items-center gap-3 rounded-3xl p-3">
        <Logo size="md" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Install Tayto</p>
          <p className="text-xs text-muted-foreground">
            {ios ? (
              <>Tap <Share className="inline h-3.5 w-3.5" /> then “Add to Home Screen”.</>
            ) : (
              "Get the app on your home screen."
            )}
          </p>
        </div>
        {evt && (
          <button
            onClick={async () => {
              await evt.prompt();
              await evt.userChoice;
              setEvt(null);
              setShow(false);
            }}
            className="flex items-center gap-1 rounded-full bg-gradient-brand px-3 py-2 text-xs font-semibold text-primary-foreground"
          >
            <Download className="h-4 w-4" /> Install
          </button>
        )}
        <button onClick={dismiss} aria-label="Close" className="p-1 text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
