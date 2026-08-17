import type { ButtonHTMLAttributes } from "react";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "gold" }) {
  const styles = {
    primary: "bg-gold text-black hover:brightness-110",
    ghost: "border border-white/10 bg-white/5 text-paper hover:bg-white/10",
    gold: "border border-gold/40 text-gold hover:bg-gold/10",
  }[variant];
  return (
    <button
      className={`inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}
