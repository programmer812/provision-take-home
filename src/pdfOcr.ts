import { pdfjs } from "react-pdf";
import { createWorker } from "tesseract.js";

import type { RectangleAnnotation } from "./db";

const OCR_RENDER_SCALE = 3;

function cropAnnotation(
    pageCanvas: HTMLCanvasElement,
    annotation: RectangleAnnotation,
): HTMLCanvasElement {
    const sourceX = Math.floor(annotation.x * pageCanvas.width);
    const sourceY = Math.floor(annotation.y * pageCanvas.height);
    const sourceWidth = Math.ceil(
        annotation.width * pageCanvas.width,
    );
    const sourceHeight = Math.ceil(
        annotation.height * pageCanvas.height,
    );

    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = Math.max(1, sourceWidth);
    cropCanvas.height = Math.max(1, sourceHeight);

    const context = cropCanvas.getContext("2d");

    if (!context) {
        throw new Error("Could not create crop canvas.");
    }

    context.drawImage(
        pageCanvas,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        sourceWidth,
        sourceHeight,
    );

    return cropCanvas;
}

export async function runOcrOnGreenRectangles(
    file: Blob,
    annotations: RectangleAnnotation[],
    onProgress?: (message: string) => void,
): Promise<RectangleAnnotation[]> {
    const pdfBytes = new Uint8Array(await file.arrayBuffer());

    const loadingTask = pdfjs.getDocument({
        data: pdfBytes,
    });

    const pdfDocument = await loadingTask.promise;
    const worker = await createWorker("eng");

    try {
        const updatedAnnotations = [...annotations];

        const greenAnnotations = annotations.filter(
            annotation => annotation.type === "green" && annotation.extractedText === undefined,
        );

        if (greenAnnotations.length === 0) {
            return annotations;
        }

        // Group annotations by page so each page is rendered only once.
        const annotationsByPage = new Map<number, RectangleAnnotation[]>();

        for (const annotation of greenAnnotations) {
            const pageAnnotations =
                annotationsByPage.get(annotation.pageNumber) ?? [];

            pageAnnotations.push(annotation);
            annotationsByPage.set(
                annotation.pageNumber,
                pageAnnotations,
            );
        }

        let processed = 0;

        for (const [pageNumber, pageAnnotations] of annotationsByPage) {
            onProgress?.(`Rendering page ${pageNumber}...`);

            const page = await pdfDocument.getPage(pageNumber);
            const viewport = page.getViewport({
                scale: OCR_RENDER_SCALE,
            });

            const pageCanvas = document.createElement("canvas");
            pageCanvas.width = Math.ceil(viewport.width);
            pageCanvas.height = Math.ceil(viewport.height);

            const context = pageCanvas.getContext("2d");

            if (!context) {
                throw new Error(
                    `Could not render PDF page ${pageNumber}.`,
                );
            }

            await page.render({
                canvas: pageCanvas,
                canvasContext: context,
                viewport,
            }).promise;

            for (const annotation of pageAnnotations) {
                processed += 1;

                onProgress?.(`Reading rectangle ${processed} of ${greenAnnotations.length}...`);

                const cropCanvas = cropAnnotation(
                    pageCanvas,
                    annotation,
                );

                const result = await worker.recognize(cropCanvas);
                const extractedText = result.data.text.trim();

                const annotationIndex = updatedAnnotations.findIndex(
                    current => current.id === annotation.id,
                );

                if (annotationIndex !== -1) {
                    updatedAnnotations[annotationIndex] = {
                        ...updatedAnnotations[annotationIndex],
                        extractedText,
                        ocrUpdatedAt: new Date().toISOString(),
                    };
                }
            }

            page.cleanup();
        }

        return updatedAnnotations;
    } finally {
        await worker.terminate();
        await pdfDocument.destroy();
    }
}