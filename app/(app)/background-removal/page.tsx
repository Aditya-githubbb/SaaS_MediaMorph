"use client";

import React, { useMemo, useState } from "react";
import {
  DownloadIcon,
  EraserIcon,
  ImagePlusIcon,
  Loader2Icon,
  RefreshCwIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";

function encodePublicId(publicId: string) {
  return publicId.split("/").map(encodeURIComponent).join("/");
}

function buildCloudinaryUrl(publicId: string, transformation = "q_auto,f_auto") {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

  if (!cloudName) {
    return "";
  }

  return `https://res.cloudinary.com/${cloudName}/image/upload/${transformation}/${encodePublicId(
    publicId
  )}`;
}

function buildDownloadName(fileName: string | null) {
  if (!fileName) return "background-removed.png";
  return `${fileName.replace(/\.[^.]+$/, "")}-transparent.png`;
}

export default function BackgroundRemoval() {
  const [file, setFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [publicId, setPublicId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const originalUrl = useMemo(() => {
    if (!publicId) return null;
    return buildCloudinaryUrl(publicId, "q_auto,f_auto");
  }, [publicId]);

  const removedBackgroundUrl = useMemo(() => {
    if (!publicId) return null;

    const baseUrl = buildCloudinaryUrl(
      publicId,
      "e_background_removal,f_png,q_auto"
    );

    if (!baseUrl) return null;
    return `${baseUrl}${refreshKey ? `?retry=${refreshKey}` : ""}`;
  }, [publicId, refreshKey]);

  const resetTool = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    setFile(null);
    setLocalPreviewUrl(null);
    setPublicId(null);
    setIsUploading(false);
    setIsProcessing(false);
    setStatus(null);
    setImageError(null);
    setRefreshKey(0);
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFile = event.target.files?.[0] || null;

    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      setStatus("Choose an image file");
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }

    const previewUrl = URL.createObjectURL(selectedFile);
    const formData = new FormData();
    formData.append("file", selectedFile);

    setFile(selectedFile);
    setLocalPreviewUrl(previewUrl);
    setPublicId(null);
    setImageError(null);
    setStatus("Uploading image");
    setIsUploading(true);
    setIsProcessing(false);
    setRefreshKey(0);

    try {
      const response = await fetch("/api/image-upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const data = await response.json();
      setPublicId(data.publicId);
      setStatus("Removing background");
      setIsProcessing(true);
    } catch (error) {
      console.log(error);
      setStatus("Upload failed");
      setImageError("Try a smaller image or upload again.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = () => {
    if (!removedBackgroundUrl) return;

    const link = document.createElement("a");
    link.href = removedBackgroundUrl;
    link.download = buildDownloadName(file?.name || null);
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const retryPreview = () => {
    setImageError(null);
    setStatus("Refreshing AI result");
    setIsProcessing(true);
    setRefreshKey((current) => current + 1);
  };

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">AI Background Removal</h1>
        </div>
        <div className="badge badge-primary badge-lg gap-2">
          <SparklesIcon className="h-4 w-4" />
          Transparent PNG
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6">
        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <div className="flex items-center gap-3">
              <div className="btn btn-circle btn-primary no-animation">
                <ImagePlusIcon className="h-5 w-5" />
              </div>
              <h2 className="card-title">Upload Image</h2>
            </div>

            <div className="form-control">
              <label className="label">
                <span className="label-text">Image file</span>
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="file-input file-input-bordered file-input-primary w-full"
                disabled={isUploading}
              />
            </div>

            {file && (
              <div className="rounded-lg border border-base-300 bg-base-200 p-4">
                <div className="font-semibold truncate">{file.name}</div>
                <div className="text-sm text-base-content/60">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </div>
              </div>
            )}

            {(isUploading || isProcessing) && (
              <div className="space-y-2">
                <progress className="progress progress-primary w-full"></progress>
                <div className="text-sm text-base-content/70">{status}</div>
              </div>
            )}

            {imageError && (
              <div className="alert alert-warning text-sm">{imageError}</div>
            )}

            <div className="card-actions justify-end">
              <button
                className="btn btn-ghost"
                onClick={resetTool}
                disabled={!file && !publicId}
              >
                <Trash2Icon className="h-5 w-5" />
                Clear
              </button>
              <button
                className="btn btn-outline"
                onClick={retryPreview}
                disabled={!publicId || isUploading}
              >
                <RefreshCwIcon className="h-5 w-5" />
                Retry
              </button>
            </div>
          </div>
        </div>

        <div className="card bg-base-100 shadow-xl">
          <div className="card-body">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="btn btn-circle btn-primary no-animation">
                  <EraserIcon className="h-5 w-5" />
                </div>
                <h2 className="card-title">Result</h2>
              </div>

              <button
                className="btn btn-primary"
                onClick={handleDownload}
                disabled={!removedBackgroundUrl || isProcessing}
              >
                <DownloadIcon className="h-5 w-5" />
                Download PNG
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div className="rounded-lg border border-base-300 bg-base-200 overflow-hidden">
                <div className="px-4 py-3 font-semibold border-b border-base-300">
                  Original
                </div>
                <div className="aspect-square flex items-center justify-center p-4">
                  {localPreviewUrl || originalUrl ? (
                    <img
                      src={localPreviewUrl || originalUrl || ""}
                      alt="Original upload"
                      className="max-h-full max-w-full object-contain rounded-md"
                    />
                  ) : (
                    <div className="text-base-content/50">No image selected</div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-base-300 bg-base-200 overflow-hidden">
                <div className="px-4 py-3 font-semibold border-b border-base-300">
                  Transparent
                </div>
                <div className="aspect-square relative flex items-center justify-center bg-[linear-gradient(45deg,#ddd_25%,transparent_25%),linear-gradient(-45deg,#ddd_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#ddd_75%),linear-gradient(-45deg,transparent_75%,#ddd_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0] p-4">
                  {isProcessing && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-base-100/70">
                      <Loader2Icon className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  )}

                  {removedBackgroundUrl ? (
                    <img
                      key={removedBackgroundUrl}
                      src={removedBackgroundUrl}
                      alt="Background removed output"
                      className="max-h-full max-w-full object-contain"
                      onLoad={() => {
                        setIsProcessing(false);
                        setStatus("Background removed");
                        setImageError(null);
                      }}
                      onError={() => {
                        setIsProcessing(false);
                        setStatus("AI result is not ready yet");
                        setImageError(
                          "Cloudinary may still be generating the transparent PNG. Press Retry in a few seconds."
                        );
                      }}
                    />
                  ) : (
                    <div className="text-base-content/60 bg-base-100/80 rounded-lg px-4 py-3">
                      Upload an image to begin
                    </div>
                  )}
                </div>
              </div>
            </div>

            {status && !isUploading && !isProcessing && (
              <div className="text-sm text-base-content/70 mt-2">{status}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
