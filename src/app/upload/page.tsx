import { UploadForm } from "@/components/UploadForm";

export default function UploadPage() {
  return (
    <section>
      <h2>Upload Apple Health XML</h2>
      <p className="muted">
        Export your data from iPhone Health app, then upload `export.xml` here. Data stays local in SQLite.
      </p>
      <UploadForm />
    </section>
  );
}
