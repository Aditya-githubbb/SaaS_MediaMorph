"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRightIcon,
  DownloadIcon,
  FileImageIcon,
  FileTextIcon,
  ImagePlusIcon,
  Loader2Icon,
  Trash2Icon,
} from "lucide-react";

type ConverterMode = "images-to-pdf" | "pdf-to-images";

type PreparedImage = {
  name: string;
  width: number;
  height: number;
  data: Uint8Array;
  previewUrl: string;
};

type RenderedPdfPage = {
  pageNumber: number;
  name: string;
  url: string;
};

declare global {
  interface Window {
    pdfjsLib?: any;
  }
}

const PDFJS_VERSION = "3.11.174";

function downloadUrl(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function appendPdfPart(
  parts: Uint8Array[],
  value: string | Uint8Array,
  encoder: TextEncoder
) {
  const bytes = typeof value === "string" ? encoder.encode(value) : value;
  parts.push(bytes);
  return bytes.length;
}

function buildPdf(images: PreparedImage[]) {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let byteOffset = 0;

  const append = (value: string | Uint8Array) => {
    byteOffset += appendPdfPart(parts, value, encoder);
  };

  const addObject = (id: number, bodyParts: Array<string | Uint8Array>) => {
    offsets[id] = byteOffset;
    append(`${id} 0 obj\n`);
    bodyParts.forEach(append);
    append("\nendobj\n");
  };

  append("%PDF-1.4\n");

  const kids = images
    .map((_, index) => `${3 + index * 3} 0 R`)
    .join(" ");

  addObject(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  addObject(2, [`<< /Type /Pages /Count ${images.length} /Kids [${kids}] >>`]);

  images.forEach((image, index) => {
    const pageObjectId = 3 + index * 3;
    const contentObjectId = pageObjectId + 1;
    const imageObjectId = pageObjectId + 2;
    const imageName = `Im${index + 1}`;
    const pageWidth = Math.max(1, image.width);
    const pageHeight = Math.max(1, image.height);
    const content = `q\n${pageWidth} 0 0 ${pageHeight} 0 0 cm\n/${imageName} Do\nQ`;
    const contentBytes = encoder.encode(content);

    addObject(pageObjectId, [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /${imageName} ${imageObjectId} 0 R >> >> /Contents ${contentObjectId} 0 R >>`,
    ]);

    addObject(contentObjectId, [
      `<< /Length ${contentBytes.length} >>\nstream\n`,
      contentBytes,
      "\nendstream",
    ]);

    addObject(imageObjectId, [
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n`,
      image.data,
      "\nendstream",
    ]);
  });

  const xrefOffset = byteOffset;
  const totalObjects = 2 + images.length * 3;

  append(`xref\n0 ${totalObjects + 1}\n`);
  append("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjects; id += 1) {
    append(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  append(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  return new Blob(parts, { type: "application/pdf" });
}

function fileToJpegImage(file: File): Promise<PreparedImage> {
  return new Promise((resolve, reject) => {
    const imageUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = async () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth || image.width;
        canvas.height = image.naturalHeight || image.height;

        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Canvas is not available");
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const jpegBlob = await new Promise<Blob>((blobResolve, blobReject) => {
          canvas.toBlob(
            (blob) => {
              if (blob) blobResolve(blob);
              else blobReject(new Error("Could not process image"));
            },
            "image/jpeg",
            0.92
          );
        });

        resolve({
          name: file.name,
          width: canvas.width,
          height: canvas.height,
          data: new Uint8Array(await jpegBlob.arrayBuffer()),
          previewUrl: imageUrl,
        });
      } catch (error) {
        URL.revokeObjectURL(imageUrl);
        reject(error);
      }
    };

    image.onerror = () => {
      URL.revokeObjectURL(imageUrl);
      reject(new Error(`${file.name} could not be opened`));
    };

    image.src = imageUrl;
  });
}

function loadPdfJs() {
  if (window.pdfjsLib) {
    return Promise.resolve(window.pdfjsLib);
  }

  return new Promise<any>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      "script[data-pdfjs='true']"
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.pdfjsLib));
      existingScript.addEventListener("error", () =>
        reject(new Error("PDF renderer failed to load"))
      );
      return;
    }

    const script = document.createElement("script");
    script.src = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;
    script.async = true;
    script.dataset.pdfjs = "true";
    script.onload = () => {
      if (!window.pdfjsLib) {
        reject(new Error("PDF renderer failed to start"));
        return;
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;
      resolve(window.pdfjsLib);
    };
    script.onerror = () => reject(new Error("PDF renderer failed to load"));
    document.body.appendChild(script);
  });
}

export default function ImagePdfConverter() {
  const [mode, setMode] = useState<ConverterMode>("images-to-pdf");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [preparedImages, setPreparedImages] = useState<PreparedImage[]>([]);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [renderedPages, setRenderedPages] = useState<RenderedPdfPage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const pdfFilename = useMemo(() => {
    if (imageFiles.length === 1) {
      return imageFiles[0].name.replace(/\.[^.]+$/, ".pdf");
    }
    return "converted-images.pdf";
  }, [imageFiles]);

  useEffect(() => {
    return () => {
      preparedImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      renderedPages.forEach((page) => URL.revokeObjectURL(page.url));
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl, preparedImages, renderedPages]);

  const resetImages = () => {
    preparedImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setImageFiles([]);
    setPreparedImages([]);
    setPdfUrl(null);
    setMessage(null);
  };

  const resetPdfPages = () => {
    renderedPages.forEach((page) => URL.revokeObjectURL(page.url));
    setRenderedPages([]);
    setPdfFile(null);
    setMessage(null);
  };

  const handleImageSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []).filter((file) =>
      file.type.startsWith("image/")
    );
    preparedImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    setImageFiles(files);
    setPreparedImages([]);
    setPdfUrl(null);
    setMessage(null);
  };

  const convertImagesToPdf = async () => {
    if (imageFiles.length === 0) return;

    setIsProcessing(true);
    setMessage(null);

    try {
      const images = await Promise.all(imageFiles.map(fileToJpegImage));
      const pdfBlob = buildPdf(images);
      const nextPdfUrl = URL.createObjectURL(pdfBlob);

      preparedImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);

      setPreparedImages(images);
      setPdfUrl(nextPdfUrl);
      setMessage(`${images.length} image${images.length === 1 ? "" : "s"} converted`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Conversion failed");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePdfSelection = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    renderedPages.forEach((page) => URL.revokeObjectURL(page.url));
    setPdfFile(file);
    setRenderedPages([]);
    setMessage(null);
  };

  const convertPdfToImages = async () => {
    if (!pdfFile) return;

    setIsProcessing(true);
    setMessage(null);

    try {
      const pdfjsLib = await loadPdfJs();
      const data = new Uint8Array(await pdfFile.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data }).promise;
      const pages: RenderedPdfPage[] = [];

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        setMessage(`Rendering page ${pageNumber} of ${pdf.numPages}`);
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("Canvas is not available");
        }

        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);

        await page.render({ canvasContext: context, viewport }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((nextBlob) => {
            if (nextBlob) resolve(nextBlob);
            else reject(new Error("Could not render PDF page"));
          }, "image/png");
        });

        pages.push({
          pageNumber,
          name: `${pdfFile.name.replace(/\.pdf$/i, "")}-page-${pageNumber}.png`,
          url: URL.createObjectURL(blob),
        });
      }

      renderedPages.forEach((page) => URL.revokeObjectURL(page.url));
      setRenderedPages(pages);
      setMessage(`${pages.length} page${pages.length === 1 ? "" : "s"} converted`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Conversion failed");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="container mx-auto p-4 max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Image / PDF Converter</h1>
        </div>

        <div className="join">
          <button
            className={`btn join-item ${
              mode === "images-to-pdf" ? "btn-primary" : "btn-outline"
            }`}
            onClick={() => setMode("images-to-pdf")}
          >
            <FileImageIcon className="h-5 w-5" />
            Images
          </button>
          <button
            className={`btn join-item ${
              mode === "pdf-to-images" ? "btn-primary" : "btn-outline"
            }`}
            onClick={() => setMode("pdf-to-images")}
          >
            <FileTextIcon className="h-5 w-5" />
            PDF
          </button>
        </div>
      </div>

      <div className="card bg-base-100 shadow-xl">
        <div className="card-body">
          {mode === "images-to-pdf" ? (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="btn btn-circle btn-primary no-animation">
                  <ArrowLeftRightIcon className="h-5 w-5" />
                </div>
                <h2 className="card-title">Images to PDF</h2>
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text">Image files</span>
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageSelection}
                  className="file-input file-input-bordered file-input-primary w-full"
                />
              </div>

              {imageFiles.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-start">
                  <div className="rounded-lg border border-base-300 p-4">
                    <div className="font-semibold mb-3">
                      {imageFiles.length} selected
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      {imageFiles.map((file) => (
                        <div
                          key={`${file.name}-${file.lastModified}`}
                          className="truncate rounded-md bg-base-200 px-3 py-2"
                        >
                          {file.name}
                        </div>
                      ))}
                    </div>
                  </div>

                  <button className="btn btn-ghost" onClick={resetImages}>
                    <Trash2Icon className="h-5 w-5" />
                    Clear
                  </button>
                </div>
              )}

              {preparedImages.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {preparedImages.map((image) => (
                    <div
                      key={image.previewUrl}
                      className="rounded-lg border border-base-300 overflow-hidden bg-base-200"
                    >
                      <img
                        src={image.previewUrl}
                        alt={image.name}
                        className="aspect-square w-full object-cover"
                      />
                      <div className="p-2 text-xs truncate">{image.name}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="card-actions justify-between items-center">
                <div className="text-sm text-base-content/70 min-h-5">
                  {message}
                </div>
                <div className="flex flex-wrap gap-3 justify-end">
                  <button
                    className="btn btn-primary"
                    onClick={convertImagesToPdf}
                    disabled={imageFiles.length === 0 || isProcessing}
                  >
                    {isProcessing ? (
                      <Loader2Icon className="h-5 w-5 animate-spin" />
                    ) : (
                      <FileTextIcon className="h-5 w-5" />
                    )}
                    Convert
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => pdfUrl && downloadUrl(pdfUrl, pdfFilename)}
                    disabled={!pdfUrl || isProcessing}
                  >
                    <DownloadIcon className="h-5 w-5" />
                    Download PDF
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="btn btn-circle btn-primary no-animation">
                  <ImagePlusIcon className="h-5 w-5" />
                </div>
                <h2 className="card-title">PDF to Images</h2>
              </div>

              <div className="form-control">
                <label className="label">
                  <span className="label-text">PDF file</span>
                </label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handlePdfSelection}
                  className="file-input file-input-bordered file-input-primary w-full"
                />
              </div>

              {pdfFile && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-base-300 p-4">
                  <div className="truncate">
                    <div className="font-semibold truncate">{pdfFile.name}</div>
                    <div className="text-sm text-base-content/60">
                      {(pdfFile.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                  <button className="btn btn-ghost" onClick={resetPdfPages}>
                    <Trash2Icon className="h-5 w-5" />
                    Clear
                  </button>
                </div>
              )}

              {renderedPages.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {renderedPages.map((page) => (
                    <div
                      key={page.url}
                      className="rounded-lg border border-base-300 overflow-hidden bg-base-200"
                    >
                      <img
                        src={page.url}
                        alt={`Page ${page.pageNumber}`}
                        className="aspect-[3/4] w-full object-contain bg-white"
                      />
                      <div className="p-3 flex items-center justify-between gap-3">
                        <span className="font-semibold">Page {page.pageNumber}</span>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => downloadUrl(page.url, page.name)}
                        >
                          <DownloadIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="card-actions justify-between items-center">
                <div className="text-sm text-base-content/70 min-h-5">
                  {message}
                </div>
                <div className="flex flex-wrap gap-3 justify-end">
                  <button
                    className="btn btn-primary"
                    onClick={convertPdfToImages}
                    disabled={!pdfFile || isProcessing}
                  >
                    {isProcessing ? (
                      <Loader2Icon className="h-5 w-5 animate-spin" />
                    ) : (
                      <FileImageIcon className="h-5 w-5" />
                    )}
                    Convert
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() =>
                      renderedPages.forEach((page, index) => {
                        window.setTimeout(
                          () => downloadUrl(page.url, page.name),
                          index * 250
                        );
                      })
                    }
                    disabled={renderedPages.length === 0 || isProcessing}
                  >
                    <DownloadIcon className="h-5 w-5" />
                    Download All
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
