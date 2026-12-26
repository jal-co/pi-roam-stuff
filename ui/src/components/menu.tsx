// A dropdown menu that closes when the page moves, and keeps keys from the view under it.
import { usePopup } from "@earendil-works/pi-roam/v1/web"
import * as React from "react"
import { DropdownMenu } from "@/components/ui/dropdown-menu"

export function Menu(props: Omit<React.ComponentProps<typeof DropdownMenu>, "open" | "defaultOpen" | "onOpenChange">) {
  const { open, onOpenChange } = usePopup()
  return <DropdownMenu {...props} open={open} onOpenChange={onOpenChange} />
}
