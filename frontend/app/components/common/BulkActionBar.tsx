import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BulkActionBarProps {
  count: number;
  /** singular / plural noun, e.g. ["facture", "factures"] */
  noun?: [string, string];
  onDeselectAll?: () => void;
  children: ReactNode;
  className?: string;
}

/** Bar shown above a table while rows are selected. */
export function BulkActionBar({
  count,
  noun = ["élément", "éléments"],
  onDeselectAll,
  children,
  className,
}: BulkActionBarProps) {
  if (count === 0) return null;
  const [one, many] = noun;
  const label =
    count === 1 ? `1 ${one} sélectionnée` : `${count} ${many} sélectionnées`;

  return (
    <div
      className={cn(
        "flex min-h-[52px] flex-wrap items-center gap-3 rounded-full bg-[#0f7a8a] px-4 py-2 shadow-sm animate-in fade-in slide-in-from-top-1",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-[#0f7a8a]">
          {count}
        </span>
        <span className="text-sm text-white">{label}</span>
        {onDeselectAll && (
          <button
            type="button"
            onClick={onDeselectAll}
            className="text-sm text-white/70 underline-offset-2 transition-colors hover:text-white hover:underline"
          >
            Tout désélectionner
          </button>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

interface BulkActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive";
}

export function BulkActionButton({
  variant = "default",
  className,
  ...props
}: BulkActionButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "destructive"
          ? "bg-rose-600 text-white hover:bg-rose-700"
          : "border border-white/40 text-white hover:bg-white/10",
        className,
      )}
      {...props}
    />
  );
}
