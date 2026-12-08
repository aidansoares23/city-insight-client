import * as React from "react";
import { cva } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/utils/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "text-sm font-medium",
    "transition-all duration-200",
    "disabled:pointer-events-none disabled:opacity-50",
    "outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px]",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    "active:scale-[0.98]",
  ].join(" "),
  {
    variants: {
      variant: {
        // Ink fill: the one main action on a screen.
        primary: [
          "bg-ink text-white shadow-sm",
          "hover:bg-ink-soft",
        ].join(" "),

        secondary: [
          "border border-line bg-white text-ink",
          "hover:border-slate-300 hover:bg-canvas",
        ].join(" "),

        // Soft sky fill for friendly secondary emphasis.
        soft: [
          "bg-sky-wash text-ink",
          "hover:bg-sky-soft",
        ].join(" "),

        danger: [
          "border border-rose-200 bg-white text-rose-700",
          "hover:bg-rose-50 hover:text-rose-800",
        ].join(" "),

        ghost: [
          "text-slate-600 bg-transparent",
          "hover:bg-canvas hover:text-ink",
        ].join(" "),
      },

      size: {
        default: "h-10 rounded-full px-5 has-[>svg]:px-4",
        sm: "h-8 rounded-full px-3.5 text-[13px] has-[>svg]:px-3",
        lg: "h-12 rounded-full px-7 text-[15px] has-[>svg]:px-6",
        icon: "h-10 w-10 rounded-full px-0",
        "icon-sm": "h-8 w-8 rounded-full px-0",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "default",
    },
  },
);

/** Flexible button with CVA-driven variants (`primary`, `secondary`, `soft`, `danger`, `ghost`) and sizes; use `asChild` to render as another element via Radix Slot. */
function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
