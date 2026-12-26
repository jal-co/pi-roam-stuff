// A first read under way, in words: what is empty or failed says so in other ones.
import { cn } from "cn"
import { Loader2Icon } from "lucide-react"
import * as React from "react"

export function Loading({ className, children, ...props }: React.ComponentProps<"p">) {
  return (
    <p className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)} role="status" {...props}>
      <Loader2Icon aria-hidden="true" className="size-3.5 animate-spin" />
      {children}
    </p>
  )
}
