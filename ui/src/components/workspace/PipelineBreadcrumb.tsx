import { Check } from "lucide-react";
import { PIPELINE_STEPS } from "@/lib/mock-data";
import { pipelineStages } from "@/lib/order-flow";
import type { OrderEntity } from "@/lib/types";

export function PipelineBreadcrumb({ entity, accent }: { entity: OrderEntity; accent: string }) {
  const stages = pipelineStages(entity, PIPELINE_STEPS);
  return (
    <ol aria-label="Sales pipeline" className="flex flex-wrap items-center gap-1">
      {stages.map((st, i) => (
        <li key={st.label} className="flex items-center gap-1">
          <span
            aria-current={st.state === "current" ? "step" : undefined}
            className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              st.state === "done"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : st.state === "current"
                  ? `${accent} text-white border-transparent`
                  : "border-slate-200 bg-white text-slate-400"
            }`}
          >
            {st.state === "done" && <Check className="h-3 w-3" aria-hidden />}
            {st.label}
          </span>
          {i < stages.length - 1 && <span className="text-slate-300" aria-hidden>›</span>}
        </li>
      ))}
    </ol>
  );
}
