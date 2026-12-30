"use client";
import { useWorkspace } from "../../../workspace/context";

const acceptedFiles: Record<string, string> = {
  zip: ".zip,application/zip",
  yaml: ".yaml,.yml",
  word: ".docx",
  excel: ".xlsx",
  txt: ".txt",
  csv: ".csv,text/csv",
  tsv: ".tsv,text/tab-separated-values",
  pdf: ".pdf",
  image: ".jpg,.jpeg,.png,.webp",
  json: ".json",
};

export default function ImportFileInput() {
  const { importFlow } = useWorkspace();
  const { fileRef, importFormat, selectFile } = importFlow;
  return (
    <input
      ref={fileRef}
      type="file"
      className="hidden"
      accept={importFormat === "auto" ? undefined : (acceptedFiles[importFormat] ?? ".json")}
      onChange={(e) => {
        if (e.target.files?.[0]) void selectFile(e.target.files[0]);
        e.target.value = "";
      }}
    />
  );
}
