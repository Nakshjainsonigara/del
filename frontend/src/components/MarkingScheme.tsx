import { Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MarkingScheme } from "@/types/api";
import { MathRenderer } from "@/components/MathRenderer";

interface MarkingSchemeProps {
  markingScheme: MarkingScheme;
  className?: string;
}

export const MarkingScheme = ({ markingScheme, className = "" }: MarkingSchemeProps) => {
  return (
    <Card className={cn("shadow-soft", className)}>
      <CardHeader className="bg-[#FCF7F1] border-b border-[#E7D7C1] rounded-t-3xl">
        <CardTitle className="flex items-center gap-2 text-[#3B2F2F]">
          <Award className="h-5 w-5 text-[#C27B48]" />
          <span>Marking Scheme</span>
        </CardTitle>
        <div className="flex items-center justify-between text-xs text-[#7B6A58]">
          <span>Question {markingScheme.question_number}</span>
          <Badge className="rounded-full bg-[#EDE2D1] text-[#7B5B3A]">
            Total: {markingScheme.total_marks ?? "—"} marks
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="py-6">
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-px bg-[#E7D7C1]" />
          <div className="space-y-6">
            {markingScheme.steps.map((step, index) => {
              const marksValue = step.marks ?? 1;
              const isInteger = Number.isFinite(marksValue) && Number(marksValue) % 1 === 0;
              const markChip = `${Number.isFinite(marksValue) ? (isInteger ? Number(marksValue) : Number(marksValue).toFixed(1)) : 1}m`;

              return (
                <div key={`${index}-${step.label}`} className="relative pl-10">
                  <div className="absolute left-1 top-0 h-8 w-8 rounded-full bg-[#F4E4D4] text-[#7B5B3A] flex items-center justify-center text-xs font-semibold">
                    {index + 1}
                  </div>
                  <div className="rounded-xl bg-white/60 border border-[#E7D7C1]/60 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#3B2F2F]">Step {index + 1}</span>
                      <div className="flex items-center gap-2">
                        {step.label && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE7DC] text-[#7B5B3A] border border-[#E7D7C1]">{step.label}</span>
                        )}
                        <Badge variant="outline" className="rounded-full border-[#D9C4B1] text-[10px] text-[#7B6A58]">
                          {markChip}
                        </Badge>
                      </div>
                    </div>
                    {step.description && (
                      <MathRenderer content={step.description} className="mt-2 text-sm text-[#4B3A2C]" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
