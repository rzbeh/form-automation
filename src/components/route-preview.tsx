import { toFa } from "@/lib/dates"
import { useStore } from "@/lib/store"
import type { Step } from "@/lib/types"

export function RoutePreview({ steps }: { steps: Step[] }) {
  const { actorName } = useStore().directory
  if (steps.length === 0) {
    return <p className="text-xs leading-6 text-muted-foreground">برای این مبلغ ایستگاهی نمانده است.</p>
  }
  return (
    <ol className="route-preview">
      {steps.map((step, index) => (
        <li key={`${step.id}-${index}`}>
          <span className="route-number">{toFa(index + 1)}</span>
          <div><strong>{step.title}</strong><small>
            {step.mode === "cc" ? "رونوشت · " : step.mode === "parallel" ? "هر دو باید امضا کنند · " : ""}
            {step.assigneeIds.map((id) => actorName(id)).join(" و ")}
          </small></div>
        </li>
      ))}
    </ol>
  )
}
