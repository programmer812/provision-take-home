import { useEffect, useRef, useState } from 'react';
import { Document, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

import AnnotatablePage from './components/AnnotatablePage';
import { getPdfProject, savePdfProject, type RectangleAnnotation, type RectangleType } from './db';
import { runOcrOnGreenRectangles } from './pdfOcr';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

const PROJECT_ID = "current-document";

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [tool, setTool] = useState<RectangleType | null>(null);
  const [annotations, setAnnotations] = useState<RectangleAnnotation[]>([]);
  const [ocrProgress, setOcrProgress] = useState("");
  const [isRunningOcr, setIsRunningOcr] = useState(false);

  const windowRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({
    width: 0
  });

  function handleUpload(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    if (selectedFile.type !== "application/pdf") {
      alert("Please select a PDF file.");
      return;
    }

    setFile(selectedFile);
    setAnnotations([]);
  }

  function addAnnotation(annotation: RectangleAnnotation) {
    setAnnotations(prev => [...prev, annotation]);
  }

  async function saveProject() {
    if (!file) return;

    await savePdfProject(PROJECT_ID, file, annotations);
    alert("PDF and annotations saved.");
  }

  async function restoreProject() {
    const project = await getPdfProject(PROJECT_ID);

    if (!project)  {
      alert("No saved PDF found.");
      return;
    }

    const restoredFile = new File(
      [project.pdf],
      project.name,
      { type: "application/pdf" },
    );

    setFile(restoredFile);
    setAnnotations(project.annotations ?? []);
  }

  async function handleRunOcr() {
    if (!file) return;

    setTool(null);
    setIsRunningOcr(true);
    setOcrProgress("Starting OCR...");

    try {
      const updatedAnnotations = await runOcrOnGreenRectangles(file, annotations, setOcrProgress);
      setAnnotations(updatedAnnotations);
      await savePdfProject(PROJECT_ID, file, updatedAnnotations);
      setOcrProgress("OCR complete and saved.");
    } catch (error) {
      console.error(error);
      setOcrProgress("OCR failed.");
    } finally {
      setIsRunningOcr(false);
    }
  }

  function onDocumentLoadSuccess(
    { numPages }: {  numPages: number }
  ) {
    setNumPages(numPages);
  }

  function handlePrev() {
    setPageNumber(prevPage => {
      if (prevPage > 1) return prevPage - 1;
      else return prevPage;
    });
  }

  function handleNext() {
    setPageNumber(prevPage => {
      if (prevPage < numPages) return prevPage + 1;
      else return prevPage;
    });
  }

  useEffect(() => { restoreProject(); }, []);

  useEffect(() => {
    const element = windowRef.current;
    if (!element) return;

    const observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width ?? 0;
      setDimensions(current => ({
        ...current,
        width,
      }));
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <>
      <input 
        type="file"
        accept="application/pdf"
        onChange={handleUpload}
        disabled={!!file}
      />
      <div ref={windowRef}>
        {file && (
          <>
            <button onClick={() => setTool("red")} disabled={isRunningOcr}>
              Click to ignore content
            </button>
            <button onClick={() => setTool("green")} disabled={isRunningOcr}>
              Click to capture content
            </button>
            <button onClick={() => setTool(null)}>
              View Mode
            </button>
            <button onClick={saveProject}>
              Save
            </button>
            <button onClick={handleRunOcr} disabled={isRunningOcr}>
              {isRunningOcr ? "Running OCR..." : "Run OCR"}
            </button>
            {ocrProgress && <p>{ocrProgress}</p>}
            <Document 
              file={file} 
              onLoadSuccess={onDocumentLoadSuccess}
            >
              <AnnotatablePage 
                pageNumber={pageNumber}
                width={dimensions.width}
                tool={tool}
                annotations={annotations}
                onAddAnnotation={addAnnotation}
              />
            </Document>
            <button type='button' onClick={handlePrev}>Previous</button>
            <button type='button' onClick={handleNext}>Next</button>
            <p>Page {pageNumber} of {numPages}</p>
            {annotations.filter(annotation =>
              annotation.type === "green" &&
              annotation.extractedText !== undefined,
            ).map(annotation => (
              <div key={annotation.id}>
                <strong>
                  Page {annotation.pageNumber}
                </strong>
                <p>
                  {annotation.extractedText || "No text was recognized."}
                </p>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  )
}

export default App
