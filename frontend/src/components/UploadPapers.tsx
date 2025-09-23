import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Upload, X, Loader2, FileText, ClipboardList } from "lucide-react";
import { uploadPaper } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

interface UploadPapersProps {
  onClose: () => void;
  onUploadComplete: () => void;
}

export const UploadPapers = ({ onClose, onUploadComplete }: UploadPapersProps) => {
  const { toast } = useToast();

  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [markingFile, setMarkingFile] = useState<File | null>(null);

  const questionInputRef = useRef<HTMLInputElement>(null);
  const markingInputRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!questionFile || !markingFile) {
        throw new Error("Please attach both the question paper and the marking scheme.");
      }
      const formData = new FormData();
      formData.append("question_pdf", questionFile);
      formData.append("marking_pdf", markingFile);
      return uploadPaper(formData);
    },
    onSuccess: () => {
      toast({
        title: "Paper set received",
        description: "We’re parsing in the background. This may take a moment.",
      });
      onUploadComplete();
      onClose();
    },
    onError: (error: { message?: string }) => {
      toast({
        title: "Upload failed",
        description: error.message ?? "Unable to process the PDFs. Please retry.",
        variant: "destructive",
      });
    },
  });

  const handleFilePick = (event: React.ChangeEvent<HTMLInputElement>, setter: (file: File | null) => void) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast({
        title: "Invalid file",
        description: "Please upload PDF documents only.",
        variant: "destructive",
      });
      return;
    }
    setter(file);
  };

  const handleSubmit = () => {
    mutation.mutate();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-xl rounded-3xl border border-[#E7D7C1] shadow-strong overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between bg-[#FBF6ED] px-6 py-5">
          <div>
            <CardTitle className="text-2xl text-[#3B2F2F]">Submit Paper Set</CardTitle>
            <p className="text-sm text-[#7B6A58]">Attach the question paper and its matching marking scheme. We’ll parse everything automatically.</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-[#7B6A58] hover:text-[#3B2F2F]">
            <X className="h-5 w-5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-5 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-dashed border-[#D9C4B1] bg-[#FCF7F1] p-4 flex flex-col gap-3 min-h-[150px]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-[#5F4B3A]">
                  <FileText className="h-5 w-5" />
                  <span className="font-medium">Question Paper</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-[#D9C4B1] text-[#7B6A58] hover:bg-[#F3E9DC]"
                  onClick={() => questionInputRef.current?.click()}
                >
                  Choose PDF
                </Button>
              </div>
              <input
                ref={questionInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(event) => handleFilePick(event, setQuestionFile)}
              />
              <div className="text-sm text-[#7B6A58] mt-auto">
                {questionFile ? questionFile.name : "No file chosen yet."}
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-[#D9C4B1] bg-[#FCF7F1] p-4 flex flex-col gap-3 min-h-[150px]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-[#5F4B3A]">
                  <ClipboardList className="h-5 w-5" />
                  <span className="font-medium">Marking Scheme</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-[#D9C4B1] text-[#7B6A58] hover:bg-[#F3E9DC]"
                  onClick={() => markingInputRef.current?.click()}
                >
                  Choose PDF
                </Button>
              </div>
              <input
                ref={markingInputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(event) => handleFilePick(event, setMarkingFile)}
              />
              <div className="text-sm text-[#7B6A58] mt-auto">
                {markingFile ? markingFile.name : "No file chosen yet."}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#F8EFE4] border border-[#E7D7C1] rounded-2xl px-5 py-4">
            <div>
              <p className="text-sm text-[#5F4B3A] font-medium">AI parsing job</p>
              <p className="text-xs text-[#7B6A58]">We’ll notify you once the question set is ready.</p>
            </div>
            <Button
              onClick={handleSubmit}
              disabled={mutation.isPending}
              className="rounded-full bg-[#C6804A] hover:bg-[#B26F3E] text-white px-6"
            >
              {mutation.isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Upload className="h-4 w-4" />
                  Start Processing
                </span>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
