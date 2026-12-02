"use client";

import dynamic from "next/dynamic";
import type { FigureId } from "@/app/lib/pipelineExplainer/content";

/** Each figure is its own chunk (design D9), still rendered on the server so the page reads fully without JavaScript. */
const FIGURES: Record<FigureId, React.ComponentType> = {
  extraction: dynamic(() => import("./figures/ExtractionFigure")),
  "quote-resolution": dynamic(() => import("./figures/QuoteResolutionFigure")),
  "review-schematic": dynamic(() => import("./figures/ReviewSchematic")),
  chunking: dynamic(() => import("./figures/ChunkingFigure")),
  "embedding-text": dynamic(() => import("./figures/EmbeddingTextFigure")),
  "embedding-space": dynamic(() => import("./figures/EmbeddingSpaceFigure")),
  eligibility: dynamic(() => import("./figures/EligibilityFigure")),
  requirements: dynamic(() => import("./figures/RequirementsFigure")),
  "hybrid-search": dynamic(() => import("./figures/HybridSearchFigure")),
  "context-packing": dynamic(() => import("./figures/ContextPackingFigure")),
  facts: dynamic(() => import("./figures/FactsFigure")),
  validation: dynamic(() => import("./figures/ValidationFigure")),
  "open-in-source": dynamic(() => import("./figures/OpenInSourceSchematic")),
};

export function ExplainerFigure({ id }: { id: FigureId }) {
  const Component = FIGURES[id];
  return <Component />;
}
