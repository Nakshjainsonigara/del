import { useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { getPaper, generateAnswer, toggleApproval } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { QuestionViewer } from "@/components/QuestionViewer";

const PaperView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const paperQuery = useQuery({
    queryKey: ["paper", id],
    queryFn: () => getPaper(id ?? ""),
    enabled: Boolean(id),
    retry: false,
  });

  const generateMutation = useMutation({
    mutationFn: (questionId: string) => generateAnswer(id ?? "", questionId),
    onSuccess: (data) => {
      queryClient.setQueryData(["paper", id], (current: any) => {
        if (!current) return current;
        const updatedQuestions = current.questions.map((question: any) =>
          question.id === data.question.id ? data.question : question
        );
        return { ...current, questions: updatedQuestions };
      });
      toast({
        title: "Answer ready",
        description: "The assistant crafted a LaTeX solution for this question.",
      });
    },
    onError: (error: { message?: string }) => {
      toast({
        title: "Generation failed",
        description: error.message ?? "Unable to generate the answer right now.",
        variant: "destructive",
      });
    },
  });

  const approvalMutation = useMutation({
    mutationFn: (questionId: string) => toggleApproval(id ?? "", questionId),
    onSuccess: (data) => {
      queryClient.setQueryData(["paper", id], (current: any) => {
        if (!current) return current;
        const updatedQuestions = current.questions.map((question: any) =>
          question.id === data.question.id ? data.question : question
        );
        return { ...current, questions: updatedQuestions };
      });
      toast({
        title: data.question.approved ? "Answer approved" : "Approval removed",
        description: data.question.approved
          ? "Students will now see this as the vetted solution."
          : "The solution is marked for revision.",
      });
    },
    onError: (error: { message?: string }) => {
      toast({
        title: "Approval update failed",
        description: error.message ?? "Unable to change approval status.",
        variant: "destructive",
      });
    },
  });

  const busyQuestionId = useMemo(() => (generateMutation.isPending ? (generateMutation.variables as string) : null), [
    generateMutation.isPending,
    generateMutation.variables,
  ]);

  const approvingQuestionId = useMemo(
    () => (approvalMutation.isPending ? (approvalMutation.variables as string) : null),
    [approvalMutation.isPending, approvalMutation.variables]
  );

  if (paperQuery.isLoading) {
    return (
      <div className="min-h-screen bg-[#F7F1E6]">
        <header className="border-b border-[#E7D7C1] bg-[#FBF6ED] px-8 py-6">
          <Skeleton className="h-10 w-48 rounded-full" />
        </header>
        <main className="container mx-auto px-8 py-8 space-y-6">
          <Skeleton className="h-12 w-40 rounded-2xl" />
          <Skeleton className="h-[520px] w-full rounded-3xl" />
        </main>
      </div>
    );
  }

  if (paperQuery.isError || !paperQuery.data) {
    return (
      <div className="min-h-screen bg-[#F7F1E6] flex flex-col items-center justify-center text-center space-y-4">
        <p className="text-lg text-[#7B6A58]">We could not find this paper. It may have been removed.</p>
        <Button onClick={() => navigate("/")} className="rounded-full bg-[#C6804A] hover:bg-[#B26F3E] text-white px-6">
          Back to dashboard
        </Button>
      </div>
    );
  }

  const paper = paperQuery.data;

  return (
    <div className="min-h-screen bg-[#F7F1E6]">
      <header className="border-b border-[#E7D7C1] bg-[#FBF6ED]/90 backdrop-blur-sm">
        <div className="container mx-auto px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              onClick={() => navigate("/")}
              className="rounded-full text-[#7B6A58] hover:text-[#3B2F2F]"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Library
            </Button>
            <div>
              <h1 className="text-2xl font-semibold text-[#3B2F2F]">{paper.metadata.title || "Untitled Paper"}</h1>
              <p className="text-sm text-[#7B6A58]">
                {paper.metadata.subject || "Subject"} • {paper.metadata.grade || "Grade"} • {paper.metadata.year || "Year"}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#E3DACF] px-4 py-2 text-sm text-[#5F4B3A]">
            {paper.status === "ready" ? "Fully parsed" : paper.status === "processing" ? "Processing" : "Needs attention"}
          </span>
        </div>
      </header>

      <main className="container mx-auto px-8 py-10 space-y-8">
        <QuestionViewer
          paper={paper}
          onGenerateAnswer={(questionId) => generateMutation.mutateAsync(questionId)}
          onToggleApproval={(questionId) => approvalMutation.mutateAsync(questionId)}
          busyQuestionId={busyQuestionId}
          approvingQuestionId={approvingQuestionId}
        />
      </main>
    </div>
  );
};

export default PaperView;
