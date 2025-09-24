import { useEffect, useRef } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";

interface MathRendererProps {
  content: string;
  className?: string;
}

const macros = {
  "\\gcd": "\\text{gcd}",
  "\\text": "\\mathrm",
};

// Support multiline display blocks and inline math
const splitPattern = /(\$\$[\s\S]*?\$\$|\$[\s\S]*?\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/;

export const MathRenderer = ({ content, className = "" }: MathRendererProps) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const normalize = (value: string) => {
      const base = value
        .replace(/\r\n/g, "\n")
        .replace(/\\begin{solution}/gi, "<solution-block>")
        .replace(/\\end{solution}/gi, "</solution-block>")
        .replace(/```(?:latex)?\n?([\s\S]*?)```/gi, "$1")
        .trim();

      // Un-escape LaTeX math delimiters that may have been double-escaped in JSON/Markdown
      const unescaped = base
        .replace(/\\\[/g, "\\[")
        .replace(/\\\]/g, "\\]")
        .replace(/\\\(/g, "\\(")
        .replace(/\\\)/g, "\\)");

      // Collapse duplicated display math wrappers: \[ \[ ... \] \] -> \[ ... \]
      const collapsedDelims = unescaped
        .replace(/\\\[\s*\\\[/g, "\\[")
        .replace(/\\\]\s*\\\]/g, "\\]");

      const wrapAligned = (source: string) =>
        source.replace(/\\begin{aligned}([\s\S]*?)\\end{aligned}/gi, (match, inner, offset, text) => {
          const uptoStart = text.slice(0, offset);
          const trimmed = uptoStart.trimEnd();
          if (trimmed.endsWith("\\[")) {
            return match;
          }
          if (trimmed.endsWith("$$")) {
            return match;
          }
          return `\\[\\begin{aligned}${inner}\\end{aligned}\\]`;
        });

      const simplifyTabular = (src: string) =>
        src
          .replace(/\\multicolumn\{[^}]*\}\{[^}]*\}\{([^}]*)\}/gi, "$1")
          .replace(/\\cline\{[^}]*\}/gi, "")
          .replace(/\\hline/gi, "")
          .replace(/\\phantom\{([^}]*)\}/gi, "$1")
          .replace(/\\begin\{array\}\{[^}]*\}/gi, "\\begin{aligned}")
          .replace(/\\end\{array\}/gi, "\\end{aligned}");

      const converted = simplifyTabular(collapsedDelims)
        .replace(/\\begin{align\*?}([\s\S]*?)\\end{align\*?}/gi, (_m, inner) => `\\[\\begin{aligned}${inner}\\end{aligned}\\]`);

      return wrapAligned(converted);
    };

    const renderFragments = (value: string, target: HTMLElement) => {
      const decorateMarkTokens = (html: string) => {
        // Convert bolded marking tokens (DM1, M1, A1, B1 FT, SC2, ISW) into chips
        let out = html
          // DMn
          .replace(/<strong>\s*DM\s*(\d{1,2})\s*<\/strong>/gi, (_m, d1) =>
            `<span class="ms-chip ms-chip-dm">DM${d1}</span>`,
          )
          // Mn or Mn*
          .replace(/<strong>\s*M\s*(\d{1,2})\s*(\*)?\s*<\/strong>/gi, (_m, d1, star) =>
            `<span class="ms-chip ms-chip-m">M${d1}${star ?? ""}</span>`,
          )
          // An or AnFT (allow space in FT)
          .replace(/<strong>\s*A\s*(\d{1,2})(?:\s*(F\s*T))?\s*<\/strong>/gi, (_m, d1, ft) =>
            `<span class="ms-chip ms-chip-a">A${d1}${ft ? "FT" : ""}</span>`,
          )
          // Bn or BnFT
          .replace(/<strong>\s*B\s*(\d{1,2})(?:\s*(F\s*T))?\s*<\/strong>/gi, (_m, d1, ft) =>
            `<span class="ms-chip ms-chip-b">B${d1}${ft ? "FT" : ""}</span>`,
          )
          // SCn
          .replace(/<strong>\s*SC\s*(\d{1,2})\s*<\/strong>/gi, (_m, d1) =>
            `<span class="ms-chip ms-chip-sc">SC${d1}</span>`,
          )
          // ISW
          .replace(/<strong>\s*ISW\s*<\/strong>/gi, () => `<span class="ms-chip ms-chip-isw">ISW</span>`);

        return out;
      };
      const fragments = value.split(splitPattern).filter((fragment) => fragment.length > 0);

      fragments.forEach((fragment) => {
        // $$ ... $$ display math
        if (fragment.startsWith('$$') && fragment.endsWith('$$') && fragment.length > 4) {
          const mathContent = fragment.slice(2, -2);
          const span = document.createElement('span');
          try {
            katex.render(mathContent, span, {
              throwOnError: false,
              displayMode: true,
              strict: false,
              trust: true,
              macros,
            });
          } catch {
            span.textContent = mathContent;
          }
          target.appendChild(span);
          return;
        }

        if (fragment.startsWith("$") && fragment.endsWith("$") && fragment.length > 2) {
          const mathContent = fragment.slice(1, -1);
          const span = document.createElement("span");
          try {
            katex.render(mathContent, span, {
              throwOnError: false,
              displayMode: false,
              strict: false,
              trust: true,
              macros,
            });
          } catch {
            span.textContent = mathContent;
          }
          target.appendChild(span);
          return;
        }

        if (fragment.startsWith("\\[") && fragment.endsWith("\\]")) {
          const mathContent = fragment.slice(2, -2);
          const span = document.createElement("span");
          try {
            katex.render(mathContent, span, {
              throwOnError: false,
              displayMode: true,
              strict: false,
              trust: true,
              macros,
            });
          } catch {
            span.textContent = mathContent;
          }
          target.appendChild(span);
          return;
        }

        if (fragment.startsWith("\\(") && fragment.endsWith("\\)")) {
          const mathContent = fragment.slice(2, -2);
          const span = document.createElement("span");
          try {
            katex.render(mathContent, span, {
              throwOnError: false,
              displayMode: false,
              strict: false,
              trust: true,
              macros,
            });
          } catch {
            span.textContent = mathContent;
          }
          target.appendChild(span);
          return;
        }

        if (fragment.startsWith("<solution-block>")) {
          const inner = fragment
            .replace("<solution-block>", "")
            .replace("</solution-block>", "")
            .trim();
          // Render solution content inline without a wrapper box or heading.
          renderFragments(inner, target);
          return;
        }

        const span = document.createElement("span");
        const plain = fragment
          .replace(/\\textbf\{([^}]*)\}/g, "<strong>$1</strong>")
          .replace(/\\emph\{([^}]*)\}/g, "<em>$1</em>")
          .replace(/\\begin\{itemize\}/gi, "")
          .replace(/\\end\{itemize\}/gi, "")
          .replace(/\\item\s*/gi, "• ")
          .replace(/\\\\(?=\s|$)/g, "<br>")
          .replace(/\n\n/g, "</p><p>")
          .replace(/\n/g, "<br>")
          .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
        span.innerHTML = decorateMarkTokens(plain);
        target.appendChild(span);
      });
    };

    container.innerHTML = "";
    renderFragments(normalize(content), container);
  }, [content]);

  return <div ref={containerRef} className={cn("math-content leading-relaxed", className)} />;
};
