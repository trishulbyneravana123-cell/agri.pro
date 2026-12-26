"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function MarkdownView({ content }: { content: string }) {
  return (
    <div className="prose prose-sm max-w-none prose-headings:text-emerald-950 dark:prose-headings:text-emerald-100 prose-p:leading-relaxed prose-strong:text-emerald-900 dark:prose-strong:text-emerald-200 prose-li:my-0.5 dark:prose-invert">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
