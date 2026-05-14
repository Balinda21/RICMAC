import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 appearance-none rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs transition-colors outline-none",
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "placeholder:text-gray-400",
        "focus:border-brand-300 focus:ring-3 focus:ring-brand-500/10",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-transparent disabled:text-gray-500 disabled:opacity-60",
        "aria-invalid:border-error-500 aria-invalid:ring-3 aria-invalid:ring-error-500/10",
        "dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800 dark:disabled:bg-gray-800 dark:disabled:text-gray-400 dark:disabled:border-gray-700 dark:aria-invalid:border-error-500",
        className
      )}
      {...props}
    />
  )
}

export { Input }
