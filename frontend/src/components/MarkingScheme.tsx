import { useMemo, useState } from "react";
import { Award, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { MarkingScheme as MarkingSchemeModel } from "@/types/api";
import { MathRenderer } from "@/components/MathRenderer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface MarkingSchemeProps {
  markingScheme: MarkingSchemeModel;
  className?: string;
}

interface StepLike {
  label?: string | null;
  marks?: number | null;
  content?: string | null;
}

interface ParsedAlternatives {
  heading?: string | null;
  steps: StepLike[];
}

const STEP_LABEL_PATTERN = /^\*?(?:[A-Z]{1,2}\d{0,2})(?:\s?(?:FT|[A-Z]{1,2}))?(?:\*?)\b/;
const INLINE_LABEL_PATTERN = /\((\*?(?:[A-Z]{1,2}\d{0,2})(?:\s?(?:FT|[A-Z]{1,2}))?(?:\*?))[^)]*\)/;

const normalizeLabel = (label: string | undefined | null): string | undefined => {
  if (!label) return undefined;
  const compact = label.replace(/\s+/g, "");
  const coreMatch = compact.match(/^\*?[A-Z]{1,2}\d{0,2}(?:FT)?\*?/);
  return coreMatch ? coreMatch[0] : compact;
};

const parseAlternativeNotes = (notes: string | null | undefined): ParsedAlternatives => {
  if (!notes) {
    return { steps: [] };
  }
  const lines = notes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const headingParts: string[] = [];
  const steps: StepLike[] = [];

  let current: StepLike | null = null;

  const flush = () => {
    if (current && current.content && current.content.trim().length > 0) {
      steps.push({ label: normalizeLabel(current.label ?? undefined), content: current.content.trim() });
    }
    current = null;
  };

  lines.forEach((line) => {
    const labelMatch = line.match(STEP_LABEL_PATTERN);
    if (labelMatch) {
      const rawLabel = labelMatch[0];
      const remainder = line.slice(rawLabel.length).trim().replace(/^[:\-\u2013\.]\s*/, "");
      flush();
      current = {
        label: rawLabel,
        content: remainder,
      };
      return;
    }

    const inlineMatch = line.match(INLINE_LABEL_PATTERN);
    if (inlineMatch) {
      const rawLabel = inlineMatch[1];
      const guidanceRaw = inlineMatch[0]
        .replace(/[()]/g, "")
        .replace(rawLabel, "")
        .trim()
        .replace(/^[:\-\u2013,\s]+/, "");
      const baseContent = line.replace(inlineMatch[0], "").trim().replace(/^[:\-\u2013\.]\s*/, "");
      const remainder = guidanceRaw ? `${baseContent}\nGuidance: ${guidanceRaw}` : baseContent;
      flush();
      current = {
        label: rawLabel,
        content: remainder,
      };
      return;
    }

    if (!current) {
      headingParts.push(line);
    } else {
      current.content = current.content
        ? `${current.content}\n${line}`
        : line;
    }
  });

  flush();

  if (steps.length === 0) {
    return { steps: [] };
  }

  return {
    heading: headingParts.length > 0 ? headingParts.join("\n") : undefined,
    steps,
  };
};

interface StepCardProps extends StepLike {
  position: number;
}

const StepCard = ({ position, label, marks, content }: StepCardProps) => {
  const sanitizedLabel = normalizeLabel(label);
  const hasMarks = typeof marks === "number" && Number.isFinite(marks);
  const marksValue = hasMarks ? (marks as number) : undefined;
  const marksDisplay = marksValue !== undefined
    ? `${Number.isInteger(marksValue) ? marksValue : marksValue.toFixed(1)}m`
    : undefined;

  if (!content || content.trim().length === 0) {
    return null;
  }

  return (
    <div className="relative pl-10">
      <div className="absolute left-1 top-0 h-8 w-8 rounded-full bg-[#F4E4D4] text-[#7B5B3A] flex items-center justify-center text-xs font-semibold">
        {position}
      </div>
      <div className="rounded-xl bg-white/60 border border-[#E7D7C1]/60 p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-[#3B2F2F]">Step {position}</span>
          <div className="flex items-center gap-2">
            {sanitizedLabel && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EFE7DC] text-[#7B5B3A] border border-[#E7D7C1]">
                {sanitizedLabel}
              </span>
            )}
            {marksDisplay && (
              <Badge variant="outline" className="rounded-full border-[#D9C4B1] text-[10px] text-[#7B6A58]">
                {marksDisplay}
              </Badge>
            )}
          </div>
        </div>
        <MathRenderer content={content} className="mt-2 text-sm text-[#4B3A2C]" />
      </div>
    </div>
  );
};

export const MarkingScheme = ({ markingScheme, className = "" }: MarkingSchemeProps) => {
  const [showAlternatives, setShowAlternatives] = useState(false);
  const alternativeNotes = markingScheme.examiner_notes?.trim();
  const alternativeData = useMemo(() => parseAlternativeNotes(alternativeNotes), [alternativeNotes]);
  const alternativeAvailable = Boolean(alternativeData.heading || alternativeData.steps.length > 0);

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
      <CardContent className="py-6 space-y-6">
        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-px bg-[#E7D7C1]" />
          <div className="space-y-6">
            {markingScheme.steps.map((step, index) => {
              const detailParts = [step.description];
              if (step.guidance) {
                detailParts.push(`Guidance: ${step.guidance}`);
              }
              const content = detailParts.filter(Boolean).join("\n\n");
              return (
                <StepCard
                  key={`${index}-${step.label}`}
                  position={index + 1}
                  label={step.label}
                  marks={step.marks}
                  content={content}
                />
              );
            })}
          </div>
        </div>
        {alternativeAvailable && (
          <Collapsible open={showAlternatives} onOpenChange={setShowAlternatives}>
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="w-full flex items-center justify-between rounded-xl border border-dashed border-[#D9C4B1] bg-[#FCF7F1] px-4 py-3 text-left text-sm font-medium text-[#7B5B3A] transition hover:bg-[#F3E9DC]"
              >
                <span>Alternative approaches</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-[#C27B48] transition-transform duration-200",
                    showAlternatives ? "rotate-180" : "rotate-0",
                  )}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4">
              <div className="rounded-xl border border-[#E7D7C1] bg-white/70 p-4 space-y-4">
                {alternativeData.heading && (
                  <MathRenderer content={alternativeData.heading} className="text-sm text-[#4B3A2C]" />
                )}
                {alternativeData.steps.length > 0 ? (
                  <div className="relative">
                    <div className="absolute left-4 top-0 bottom-0 w-px bg-[#E7D7C1]" />
                    <div className="space-y-6">
                      {alternativeData.steps.map((step, index) => (
                        <StepCard
                          key={`alt-${index}-${step.label ?? index}`}
                          position={index + 1}
                          label={step.label}
                          marks={step.marks}
                          content={step.content ?? undefined}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  alternativeNotes && <MathRenderer content={alternativeNotes} className="text-sm text-[#4B3A2C]" />
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
    </Card>
  );
};
