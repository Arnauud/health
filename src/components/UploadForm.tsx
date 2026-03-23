"use client";

import { FormEvent, useState } from "react";

type ImportResponse = {
  status: "ok" | "error";
  message?: string;
  importedCount?: number;
  skippedCount?: number;
  duplicateCount?: number;
  unsupportedByType?: Record<string, number>;
  dateRange?: { min: string; max: string } | null;
  importJobId?: string;
};

export function UploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ImportResponse | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setResult({ status: "error", message: "Please select an XML file." });
      return;
    }

    setIsLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/import-health", {
        method: "POST",
        body: formData
      });

      const payload = (await response.json()) as ImportResponse;
      setResult(payload);
    } catch {
      setResult({ status: "error", message: "Import request failed." });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <section className="panel upload-panel">
      <form onSubmit={onSubmit} className="upload-form">
        <input
          type="file"
          accept=".xml,text/xml,application/xml"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <button type="submit" className="button" disabled={isLoading}>
          {isLoading ? "Importing..." : "Import Apple Health XML"}
        </button>
      </form>

      {result ? (
        <div className={result.status === "ok" ? "result success" : "result error"}>
          {result.status === "ok" ? (
            <>
              <p>Imported: {result.importedCount ?? 0}</p>
              <p>Skipped: {result.skippedCount ?? 0}</p>
              <p>Duplicates: {result.duplicateCount ?? 0}</p>
              {result.dateRange ? (
                <p>
                  Date range: {new Date(result.dateRange.min).toLocaleString()} -{" "}
                  {new Date(result.dateRange.max).toLocaleString()}
                </p>
              ) : (
                <p>Date range: none</p>
              )}
              <p>Import job: {result.importJobId}</p>
              {result.unsupportedByType && Object.keys(result.unsupportedByType).length > 0 ? (
                <details>
                  <summary>Unsupported types</summary>
                  <ul>
                    {Object.entries(result.unsupportedByType).map(([type, count]) => (
                      <li key={type}>
                        {type}: {count}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          ) : (
            <p>{result.message ?? "Import failed."}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
