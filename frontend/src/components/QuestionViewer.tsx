import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CheckCircle2, Clock3, Sparkles, Wand2, ShieldCheck, ChevronDown } from "lucide-react";
import type { PaperDetail, QuestionResponse, MarkingScheme } from "@/types/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MathRenderer } from "@/components/MathRenderer";
import { MarkingScheme as MarkingSchemePanel } from "@/components/MarkingScheme";

interface QuestionViewerProps {
  paper: PaperDetail;
  onGenerateAnswer: (questionId: string) => Promise<void>;
  onToggleApproval: (questionId: string) => Promise<void>;
  busyQuestionId: string | null;
  approvingQuestionId: string | null;
}

export const QuestionViewer = ({
  paper,
  onGenerateAnswer,
  onToggleApproval,
  busyQuestionId,
  approvingQuestionId,
}: QuestionViewerProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  const questions = paper.questions;
  const currentQuestion = questions[currentIndex];

  const markingScheme = useMemo<MarkingScheme | undefined>(() => {
    return paper.marking_schemes.find((scheme) => scheme.question_number === currentQuestion?.question_number);
  }, [paper.marking_schemes, currentQuestion]);

  const goToQuestion = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentIndex(index);
    }
  };

  const renderPreview = (latex: string) =>
    latex
      .replace(/\r?\n/g, " ")
      .replace(/\\\[.*?\\\]/gs, " ")
      .replace(/\$([^$]+)\$/g, "$1")
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
      .replace(/\\[a-zA-Z]+/g, "")
      .replace(/\s+/g, " ")
      .trim();

  if (!currentQuestion) {
    return (
      <div className="flex h-full items-center justify-center text-[#7B6A58]">
        No questions parsed yet.
      </div>
    );
  }

  const isBusy = busyQuestionId === currentQuestion.id;
  const isApproving = approvingQuestionId === currentQuestion.id;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)_320px]">
      <aside className="rounded-3xl border border-[#E7D7C1] bg-[#FCF7F1] shadow-soft">
        <div className="px-5 py-4 border-b border-[#E7D7C1]/60">
          <h3 className="text-lg font-semibold text-[#3B2F2F]">Questions</h3>
          <p className="text-xs text-[#7B6A58]">Click to jump between prompts.</p>
        </div>
        <ScrollArea className="h-[calc(100vh-220px)] px-3">
          <div className="space-y-2 py-2 pr-2">
            {questions.map((question, index) => {
              const isActive = index === currentIndex;
              const hasAnswer = Boolean(question.answer_latex && question.answer_latex.trim().length > 0);
              const previewBase = renderPreview(question.prompt_latex);
              const fallbackPreview =
                previewBase ||
                renderPreview(question.sub_questions?.[0]?.prompt_latex ?? "");
              return (
                <button
                  key={question.id}
                  onClick={() => goToQuestion(index)}
                  className={`w-full rounded-2xl border px-4 py-2 text-left transition-smooth ${
                    isActive
                      ? "border-[#C27B48] bg-white shadow-medium"
                      : "border-transparent bg-transparent hover:border-[#E7D7C1]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-sm font-medium text-[#5F4B3A]">
                    <span>Q{question.question_number}</span>
                    {question.approved ? (
                      <ShieldCheck className="h-4 w-4 text-[#2F7D5C]" />
                    ) : hasAnswer ? (
                      <CheckCircle2 className="h-4 w-4 text-[#B27141]" />
                    ) : (
                      <Clock3 className="h-4 w-4 text-[#C27B48]" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#7B6A58] leading-snug line-clamp-2">
                    {fallbackPreview || "Preview unavailable"}
                  </p>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </aside>

      <main className="space-y-6">
        <Card className="rounded-3xl border border-[#E7D7C1] bg-white shadow-medium">
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-2xl text-[#3B2F2F] flex items-center gap-3">
                Question {currentQuestion.question_number}
                {typeof currentQuestion.marks === "number" && (
                  <Badge className="rounded-full bg-[#EDE2D1] text-[#7B5B3A]">
                    {currentQuestion.marks} marks
                  </Badge>
                )}
              </CardTitle>
              <p className="text-sm text-[#7B6A58]">{paper.metadata.title}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="rounded-full border-[#D9C4B1] text-[#7B6A58] hover:bg-[#F3E9DC]"
                onClick={() => goToQuestion(currentIndex - 1)}
                disabled={currentIndex === 0}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="rounded-full border-[#D9C4B1] text-[#7B6A58] hover:bg-[#F3E9DC]"
                onClick={() => goToQuestion(currentIndex + 1)}
                disabled={currentIndex === questions.length - 1}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="prose max-w-none text-[#3B2F2F]">
              <MathRenderer content={currentQuestion.prompt_latex} />
            </div>

            {currentQuestion.sub_questions?.length > 0 && (
              <div className="space-y-4">
                {currentQuestion.sub_questions.map((part) => (
                  <div key={part.label} className="rounded-2xl border border-[#E7D7C1]/70 bg-[#FCF7F1] p-4 space-y-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-[#5F4B3A]">Part {part.label}</span>
                      {typeof part.marks === "number" && (
                        <Badge className="rounded-full bg-[#EDE2D1] text-[#7B5B3A]">
                          {part.marks} marks
                        </Badge>
                      )}
                    </div>
                    <MathRenderer content={part.prompt_latex} className="text-sm text-[#3B2F2F]" />
                    {part.diagram?.image_base64 && (
                      <div className="rounded-xl border border-[#E7D7C1]/70 bg-[#FFF] p-3">
                        <img
                          src={`data:image/png;base64,${part.diagram.image_base64}`}
                          alt={`Diagram for part ${part.label}`}
                          className="mx-auto max-w-full rounded-lg"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

                {currentQuestion.diagram?.image_base64 && (
                  <div className="rounded-2xl border border-[#E7D7C1] bg-[#FCF7F1] p-5">
                    <img
                      src={`data:image/png;base64,${currentQuestion.diagram.image_base64}`}
                      alt={`Diagram for question ${currentQuestion.question_number}`}
                      className="mx-auto max-w-full rounded-2xl border border-[#E7D7C1]/70 shadow-soft"
                    />
                  </div>
                )}

            <Separator />

            <AnswerSection
              question={currentQuestion}
              onGenerate={() => onGenerateAnswer(currentQuestion.id)}
              onToggleApproval={() => onToggleApproval(currentQuestion.id)}
              isBusy={isBusy}
              isApproving={isApproving}
            />
          </CardContent>
        </Card>
      </main>

      <aside className="rounded-3xl border border-[#E7D7C1] bg-white shadow-medium">
        {markingScheme ? (
          <MarkingSchemePanel markingScheme={markingScheme} className="border-0 shadow-none" />
        ) : (
          <div className="p-6 text-sm text-[#7B6A58]">
            No marking scheme mapped for this question.
          </div>
        )}
      </aside>
    </div>
  );
};

interface AnswerSectionProps {
  question: QuestionResponse;
  onGenerate: () => Promise<void>;
  onToggleApproval: () => Promise<void>;
  isBusy: boolean;
  isApproving: boolean;
}

const AnswerSection = ({ question, onGenerate, onToggleApproval, isBusy, isApproving }: AnswerSectionProps) => {
  const hasAnswer = Boolean(question.answer_latex && question.answer_latex.trim().length > 0);
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[#3B2F2F] flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#C27B48]" />
          AI Answer Composer
        </h3>
        <div className="flex items-center gap-3">
          <Button
            onClick={onGenerate}
            disabled={isBusy}
            className="rounded-full bg-[#C6804A] hover:bg-[#B26F3E] text-white px-5"
          >
            {isBusy ? (
              <span className="flex items-center gap-2">
                <Wand2 className="h-4 w-4 animate-spin" />
                Thinking
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Wand2 className="h-4 w-4" />
                Generate Answer
              </span>
            )}
          </Button>
          <Button
            variant={question.approved ? "outline" : "secondary"}
            onClick={onToggleApproval}
            disabled={!hasAnswer || isApproving}
            className={`rounded-full px-5 ${question.approved ? "border-[#2F7D5C] text-[#2F7D5C]" : "bg-[#2F7D5C] text-white hover:bg-[#296a4f]"}`}
          >
            {isApproving ? "Updating..." : question.approved ? "Revoke Approval" : "Approve Answer"}
          </Button>
        </div>
      </div>

      {hasAnswer ? (
        <>
          <Card className="border border-[#E7D7C1] bg-[#FCF7F1] rounded-2xl">
            <CardContent className="pt-6">
              <div className="relative max-h-72 overflow-hidden">
                <MathRenderer content={question.answer_latex ?? ""} />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FCF7F1] to-transparent" />
              </div>
              <div className="flex justify-end mt-3">
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="rounded-full border-[#D9C4B1] text-[#7B6A58]">
                      <ChevronDown className="h-4 w-4 mr-1" /> View full solution
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-3xl rounded-3xl border border-[#E7D7C1] bg-[#FCF7F1] p-0 shadow-medium">
                    <DialogHeader className="px-6 pt-5 pb-3 border-b border-[#E7D7C1] bg-[#FBF6ED] rounded-t-3xl">
                      <DialogTitle className="text-[#3B2F2F]">Solution</DialogTitle>
                    </DialogHeader>
                    <div className="max-h-[70vh] overflow-auto p-6">
                      <MathRenderer content={question.answer_latex ?? ""} />
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#D9C4B1] bg-[#FDF3E7] px-6 py-10 text-center text-[#7B6A58]">
          <p className="font-medium">No answer generated yet.</p>
          <p className="text-sm mt-2">Run the composer to synthesize a LaTeX solution aligned to the marking scheme.</p>
        </div>
      )}
    </div>
  );
};
