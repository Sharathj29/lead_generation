import { Suspense } from "react";
import { LoginForm } from "@/components/layout/login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,_#ecfdf5_0%,_#f8fafc_50%,_#e2e8f0_100%)] px-4">
      <Suspense fallback={<div className="text-sm text-slate-600">Loading…</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
