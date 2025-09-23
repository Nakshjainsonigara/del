import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, Upload, Sparkles, Layers, ChartSpline } from "lucide-react";
import { listPapers } from "@/lib/api";
import { UploadPapers } from "@/components/UploadPapers";
import { PapersList } from "@/components/PapersList";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const Dashboard = () => {
  const queryClient = useQueryClient();
  const [showUpload, setShowUpload] = useState(false);

  const { data: papers = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["papers"],
    queryFn: listPapers,
  });

  const processedCount = papers.filter((paper) => paper.status === "ready").length;

  return (
    <div className="min-h-screen bg-[#F7F1E6]">
      <header className="border-b border-[#E7D7C1] bg-[#FBF6ED]/90 backdrop-blur-sm">
        <div className="container mx-auto px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#C27B48] to-[#A65D3A] shadow-medium flex items-center justify-center">
              <BookOpenCheck className="h-7 w-7 text-[#FDF7F0]" />
            </div>
            <div>
              <h1 className="text-3xl font-semibold text-[#3B2F2F]">AnsSolver Studio</h1>
            </div>
          </div>
          <Button
            onClick={() => setShowUpload(true)}
            className="rounded-full bg-[#C6804A] hover:bg-[#B26F3E] text-white px-6 py-5 shadow-strong flex items-center gap-2"
          >
            <Upload className="h-4 w-4" />
            Upload Paper Set
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-8 py-10 space-y-12">
        {/* Removed KPI tiles for a cleaner workspace */}

        <section className="bg-white/85 rounded-3xl border border-[#E7D7C1] shadow-medium">
          <div className="px-8 py-6 border-b border-[#E7D7C1]/70 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-[#3B2F2F]">Library of Papers</h2>
              <p className="text-sm text-[#7B6A58]">Upload a question paper and its marking scheme to unlock structured insights.</p>
            </div>
            <Button
              variant="outline"
              className="rounded-full border-[#D4C1AA] text-[#7B6A58] hover:bg-[#F3E9DC]"
              onClick={() => refetch()}
            >
              Refresh
            </Button>
          </div>
          <div className="p-8">
            {isLoading && (
              <div className="space-y-4">
                <Skeleton className="h-24 w-full rounded-2xl" />
                <Skeleton className="h-24 w-full rounded-2xl" />
              </div>
            )}
            {isError && (
              <div className="text-center text-[#A65D3A] bg-[#FDF1E6] border border-[#F1C9A3] rounded-2xl py-6">
                Unable to load papers. Please try refreshing.
              </div>
            )}
            {!isLoading && !isError && <PapersList papers={papers} />}
          </div>
        </section>
      </main>

      {showUpload && (
        <UploadPapers
          onClose={() => setShowUpload(false)}
          onUploadComplete={() => {
            queryClient.invalidateQueries({ queryKey: ["papers"] });
            setShowUpload(false);
          }}
        />
      )}
    </div>
  );
};

export default Dashboard;
