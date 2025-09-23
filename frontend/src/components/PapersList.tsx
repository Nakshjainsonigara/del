import { useNavigate } from "react-router-dom";
import { Calendar, FileText, Clock, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PaperSummary } from "@/types/api";

interface PapersListProps {
  papers: PaperSummary[];
}

const statusStyles: Record<string, string> = {
  ready: "bg-[#E3F6ED] text-[#2F7D5C]",
  processing: "bg-[#FFF4E5] text-[#A15E1F]",
  error: "bg-[#FFE5E5] text-[#B23B3B]",
};

export const PapersList = ({ papers }: PapersListProps) => {
  const navigate = useNavigate();

  if (papers.length === 0) {
    return (
      <div className="text-center py-12 text-[#7B6A58]">
        <FileText className="h-12 w-12 mx-auto mb-4 text-[#D0B59F]" />
        <p className="text-lg font-medium">No papers uploaded yet</p>
        <p className="text-sm">Upload a paired question and marking PDF set to begin.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {papers.map((paper) => (
        <Card
          key={paper.id}
          onClick={() => paper.status === "ready" && navigate(`/paper/${paper.id}`)}
          className={`border border-[#E7D7C1] bg-white rounded-2xl transition-smooth ${
            paper.status === "ready"
              ? "hover:border-[#C27B48]/60 hover:shadow-medium cursor-pointer"
              : "opacity-80 cursor-default"
          }`}
        >
          <CardContent className="p-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-semibold text-[#3B2F2F]">
                  {paper.title || "Untitled Paper"}
                </h3>
                <Badge className={`rounded-full capitalize flex items-center gap-2 ${statusStyles[paper.status] ?? "bg-[#EEE] text-[#555]"}`}>
                  {paper.status === "processing" && <Loader2 className="h-3 w-3 animate-spin" />}
                  {paper.status}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-sm text-[#7B6A58]">
                {paper.subject && (
                  <span className="font-medium text-[#5F4B3A]">{paper.subject}</span>
                )}
                {paper.grade && (
                  <span>{paper.grade}</span>
                )}
                {paper.year && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    {paper.year}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {paper.question_count} questions
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                className="rounded-full border-[#D9C4B1] text-[#7B6A58] hover:bg-[#F3E9DC]"
                disabled={paper.status !== "ready"}
                onClick={(event) => {
                  event.stopPropagation();
                  if (paper.status === "ready") {
                    navigate(`/paper/${paper.id}`);
                  }
                }}
              >
                Open Workspace
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
