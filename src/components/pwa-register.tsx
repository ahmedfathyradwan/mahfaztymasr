"use client";

import * as React from "react";
import { Download, Share, Smartphone } from "lucide-react";
import { Button, Modal } from "@/components/ui/primitives";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  return null;
}

export function PwaInstallButton() {
  const [promptEvent, setPromptEvent] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = React.useState(true);
  const [isIos, setIsIos] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);

  React.useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    }
    function handleAppInstalled() {
      setIsStandalone(true);
      setPromptEvent(null);
      setHelpOpen(false);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isStandalone) return null;

  async function handleInstallClick() {
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setPromptEvent(null);
      }
      return;
    }
    setHelpOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        title="تثبيت التطبيق على الهاتف أو الكمبيوتر"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-600/10 px-2.5 text-xs font-bold text-blue-600 dark:text-blue-400 transition-colors hover:bg-blue-600/20 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>تثبيت التطبيق</span>
      </button>

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="تثبيت تطبيق محفظتي مصر على الهاتف"
        description="أضف أيقونة التطبيق على شاشة هاتفك الرئيسية لتفتحه مثل أي تطبيق عادي"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs sm:text-sm">
          {isIos ? (
            <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 space-y-2">
              <p className="font-bold flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <Share className="h-4 w-4" />
                على هواتف آيفون (iOS / Safari):
              </p>
              <ol className="list-decimal pr-5 space-y-1.5 text-[var(--text-primary)]">
                <li>تأكد من فتح الموقع داخل متصفح <strong>Safari</strong> (وليس من داخل واتساب أو فيسبوك).</li>
                <li>اضغط على أيقونة <strong>المشاركة (Share)</strong> في أسفل المتصفح.</li>
                <li>مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
                <li>اضغط <strong>إضافة (Add)</strong> في الأعلى.</li>
              </ol>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
              <p className="font-bold flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <Smartphone className="h-4 w-4" />
                على هواتف أندرويد (Android / Chrome):
              </p>
              <ol className="list-decimal pr-5 space-y-1.5 text-[var(--text-primary)]">
                <li>تأكد من فتح الموقع داخل متصفح <strong>Google Chrome</strong> (وليس من داخل واتساب أو فيسبوك).</li>
                <li>اضغط على القائمة <strong>⋮</strong> (الثلاث نقاط) في أعلى المتصفح.</li>
                <li>اختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>الإضافة إلى الشاشة الرئيسية (Add to Home screen)</strong>.</li>
                <li>اضغط <strong>تثبيت</strong> وستظهر الأيقونة على شاشة الهاتف.</li>
              </ol>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <Button type="button" onClick={() => setHelpOpen(false)}>
              حسناً
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
