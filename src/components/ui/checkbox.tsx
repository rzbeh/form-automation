"use client"

import { Checkbox as Primitive } from "@base-ui/react/checkbox"
import { Check } from "lucide-react"
import { cn } from "cn"

export function Checkbox({ className, ...props }: Primitive.Root.Props) {
  return (
    <Primitive.Root data-slot="checkbox" className={cn("form-checkbox", className)} {...props}>
      <Primitive.Indicator data-slot="checkbox-indicator"><Check size={14} /></Primitive.Indicator>
    </Primitive.Root>
  )
}
