import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  default: "bg-slate-100 text-slate-700",
  sample: "bg-amber-100 text-amber-900 border border-amber-200",
  success: "bg-emerald-100 text-emerald-800",
  warning: "bg-orange-100 text-orange-800",
  danger: "bg-rose-100 text-rose-800",
  info: "bg-sky-100 text-sky-800",
  teal: "bg-teal-100 text-teal-900",
};

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: keyof typeof styles;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusVariant(status: string): keyof typeof styles {
  switch (status) {
    case "interested":
    case "replied":
      return "success";
    case "approved":
    case "drafted":
    case "qualified":
      return "teal";
    case "sent":
      return "info";
    case "not_interested":
    case "unsubscribed":
      return "danger";
    case "new":
      return "warning";
    default:
      return "default";
  }
}
