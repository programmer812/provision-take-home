import { openDB } from "idb";

export type RectangleType = "red" | "green";

export interface RectangleAnnotation {
    id: string;
    pageNumber: number;
    type: RectangleType;

    // Normalized coordinates from 0 to 1
    x: number;
    y: number;
    width: number;
    height: number;

    extractedText?: string;
    ocrUpdatedAt?: string;
}

const databasePromise = openDB("pdf-database", 1, {
    upgrade(database) {
        database.createObjectStore("pdfs", {
            keyPath: "id",
        });
    },
});

export async function savePdfProject(
    id: string,
    file: File,
    annotations: RectangleAnnotation[],
) {
    const database = await databasePromise;

    await database.put("pdfs", {
        id,
        name: file.name,
        pdf: file,
        annotations,
        updatedAt: new Date().toISOString(),
    });
}

export async function getPdfProject(id: string) {
    const database = await databasePromise;
    return database.get("pdfs", id);
}