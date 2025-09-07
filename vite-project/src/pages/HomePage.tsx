import React, { useState, type ChangeEvent, type DragEvent } from "react";

const PdfUploader: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [resp, setResp] = useState<string>("");
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (f.type !== "application/pdf") {
      setResp("Only PDF files are allowed.");
      setFile(null);
      return;
    }
    setFile(f);
    setResp("");
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onFile(e.target.files?.[0]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    onFile(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!file) {
      setResp("Choose a PDF first.");
      return;
    }
    const form = new FormData();
    form.append("file", file);

    setLoading(true);
    setResp("");
    try {
      const res = await fetch("http://127.0.0.1:8000/upload-pdf", {
        method: "POST",
        body: form,
      });

      const text = await res.text();
      try {
        setResp(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResp(text);
      }
    } catch (err) {
      setResp("Network error: " + (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-6 font-sans">
      <h2 className="mb-4 text-2xl font-semibold text-gray-900">Upload PDF</h2>

      {/* Dropzone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          "flex h-48 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-colors",
          dragOver
            ? "border-indigo-500 bg-indigo-50"
            : "border-gray-300 bg-white hover:bg-gray-50",
        ].join(" ")}
        onClick={() => document.getElementById("pdf-input")?.click()}
        role="button"
        aria-label="Upload PDF"
        tabIndex={0}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="mb-2 h-8 w-8 text-gray-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-8m0 0-3 3m3-3 3 3M20 16.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.5" />
        </svg>
        <p className="text-sm text-gray-700">
          {dragOver ? "Drop to upload" : "Drag & drop your PDF here"}
        </p>
        <p className="text-xs text-gray-500">or click to browse</p>
        <input
          id="pdf-input"
          type="file"
          accept="application/pdf"
          onChange={handleChange}
          className="hidden"
        />
      </div>

      {/* Selected file info */}
      <div className="mt-3 text-sm text-gray-700">
        {file ? (
          <span>
            Selected: <span className="font-medium">{file.name}</span>{" "}
            <span className="text-gray-500">
              ({(file.size / 1024).toFixed(1)} KB)
            </span>
          </span>
        ) : (
          <span className="text-gray-500">No file selected</span>
        )}
      </div>

      {/* Actions */}
      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={handleUpload}
          disabled={!file || loading}
          className={[
            "inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors",
            !file || loading
              ? "bg-indigo-300 cursor-not-allowed"
              : "bg-indigo-600 hover:bg-indigo-700",
          ].join(" ")}
        >
          {loading && (
            <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
          )}
          {loading ? "Uploading..." : "Upload"}
        </button>

        {file && !loading && (
          <button
            onClick={() => {
              setFile(null);
              setResp("");
            }}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            Clear
          </button>
        )}
      </div>

      {/* Response */}
      <pre className="mt-5 max-h-80 overflow-auto rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-800">
        {resp || "No response yet…"}
      </pre>
    </div>
  );
};

export default PdfUploader;
