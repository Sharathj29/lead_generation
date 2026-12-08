"use client";

export function LogoutButton() {
  return (
    <button
      type="button"
      className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
      onClick={() => {
        fetch("/api/auth/logout", { method: "POST" }).then(() => {
          window.location.href = "/login";
        });
      }}
    >
      Sign out
    </button>
  );
}
