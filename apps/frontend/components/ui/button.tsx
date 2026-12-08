import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-heading font-semibold select-none outline-none transition-[background-color,border-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-danger [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "rounded-full bg-yellow text-ink hover:bg-yellow-strong",
        ink: "rounded-full bg-foreground text-background hover:bg-foreground/90",
        outline:
          "rounded-full border border-input bg-transparent text-foreground hover:bg-panel",
        secondary: "rounded-full bg-panel text-foreground hover:bg-panel-strong",
        ghost: "rounded-sm text-foreground hover:bg-panel",
        destructive:
          "rounded-full bg-danger-soft text-danger hover:bg-danger hover:text-white dark:hover:text-ink",
        // The confirming click of an irreversible action: solid red
        danger: "rounded-full bg-danger text-white hover:bg-danger/90 dark:text-ink",
        link: "rounded-sm px-0 text-foreground underline decoration-yellow decoration-2 underline-offset-4 hover:decoration-foreground",
      },
      size: {
        default: "h-10 px-4 text-sm pointer-coarse:h-11",
        sm: "h-8 gap-1.5 px-3 text-xs pointer-coarse:h-10",
        lg: "h-12 px-6 text-base",
        icon: "size-10 pointer-coarse:size-11",
        "icon-sm": "size-8 pointer-coarse:size-10",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
