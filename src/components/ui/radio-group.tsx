"use client"

import { Radio as Primitive } from "@base-ui/react/radio"
import { RadioGroup as Group } from "@base-ui/react/radio-group"

export const RadioGroup = Group

export function RadioGroupItem(props: Primitive.Root.Props) {
  return (
    <Primitive.Root data-slot="radio-group-item" className="form-radio" {...props}>
      <Primitive.Indicator data-slot="radio-group-indicator" />
    </Primitive.Root>
  )
}
