import { useState } from "react";
import { Page } from "react-pdf";

import type { RectangleAnnotation, RectangleType } from "../db";
import "./AnnotatablePage.css";

interface Point {
  x: number;
  y: number;
}

interface DraftRectangle {
  start: Point;
  current: Point;
}

interface Props {
    pageNumber: number;
    width: number;
    tool: RectangleType | null;
    annotations: RectangleAnnotation[];
    onAddAnnotation: (annotation: RectangleAnnotation) => void;
}

function getNormalizedPoint(
    event: React.PointerEvent<SVGSVGElement>,
): Point {
    const bounds = event.currentTarget.getBoundingClientRect();

    return {
        x: Math.max(
            0,
            Math.min(1, (event.clientX - bounds.left) / bounds.width),
        ),
        y: Math.max(
            0,
            Math.min(1, (event.clientY - bounds.top) / bounds.height),
        ),
    };
}

function coordinates(start: Point, end: Point) {
    return {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
    };
}

function annotationColor(type: RectangleType) {
    return type === "red" ? "#d32f2f" : "#2e7d32";
}

export default function AnnotatablePage({
    pageNumber,
    width,
    tool,
    annotations,
    onAddAnnotation,
}: Props) {
    const [draft, setDraft] = useState<DraftRectangle | null>(null);

    function handlePointerDown(
        event: React.PointerEvent<SVGSVGElement>,
    ) {
        if (!tool || event.button !== 0) return;

        event.currentTarget.setPointerCapture(event.pointerId);

        const point = getNormalizedPoint(event);

        setDraft({
            start: point,
            current: point,
        });
    }

    function handlePointerMove(
        event: React.PointerEvent<SVGSVGElement>,
    ) {
        if (!draft) return;

        setDraft({
            ...draft,
            current: getNormalizedPoint(event),
        });
    }

    function handlePointerUp(
        event: React.PointerEvent<SVGSVGElement>,
    ) {
        if (!draft || !tool) return;

        const end = getNormalizedPoint(event);
        const rectangle = coordinates(draft.start, end);

        setDraft(null);

        // Ignore accidental clicks and extremely small rectangles.
        if (rectangle.width < 0.005 || rectangle.height < 0.005) {
            return;
        }

        onAddAnnotation({
            id: crypto.randomUUID(),
            pageNumber,
            type: tool,
            ...rectangle,
        });
    }

    const pageAnnotations = annotations.filter(
        annotation => annotation.pageNumber === pageNumber,
    );

    const draftCoordinates = draft
        ? coordinates(draft.start, draft.current)
        : null;

    return (
        <div className="pdf-page-container">
            <Page
                pageNumber={pageNumber}
                width={width}
                renderTextLayer={false}
                renderAnnotationLayer={false}
            />
            <svg
                className="rectangle-layer"
                viewBox="0 0 1 1"
                preserveAspectRatio="none"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{
                    pointerEvents: tool ? "auto" : "none",
                    cursor: tool ? "crosshair" : "default",
                }}
            >
                {pageAnnotations.map(annotation => (
                    <rect
                        key={annotation.id}
                        x={annotation.x}
                        y={annotation.y}
                        width={annotation.width}
                        height={annotation.height}
                        fill={annotationColor(annotation.type)}
                        fillOpacity={0.15}
                        stroke={annotationColor(annotation.type)}
                        strokeWidth={2}
                        vectorEffect="non-scaling-stroke"
                    />
                ))}
                {draftCoordinates && tool && (
                    <rect
                        {...draftCoordinates}
                        fill={annotationColor(tool)}
                        fillOpacity={0.15}
                        stroke={annotationColor(tool)}
                        strokeWidth={2}
                        vectorEffect="non-scaling-stroke"
                    />
                )}
            </svg>
        </div>
    )
}
