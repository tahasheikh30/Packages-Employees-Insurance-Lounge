import { useRef, useState } from "react";
import { upload } from "../../shared/api";
import { type DocumentSlot, documentProblem } from "./DocumentUploads";

/** The papers chosen for a request: checking them, and sending each one once. */
export function useDocuments(slots: DocumentSlot[]) {
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const sent = useRef(new Set<string>()); // already uploaded, so a retry sends only what is missing

  const pick = (kind: string, file: File | undefined) => {
    setFiles((f) => ({ ...f, [kind]: file }));
    setProblems((p) => ({ ...p, [kind]: file ? documentProblem(file) : "" }));
    sent.current.delete(kind);
  };

  /** Sends what has not been sent yet and returns the names of the papers that failed. */
  const uploadTo = async (applicationId: string) => {
    const failed: string[] = [];
    for (const { kind, label } of slots) {
      const file = files[kind];
      if (!file || sent.current.has(kind)) continue;
      try {
        await upload(`/api/applications/${applicationId}/documents/${kind}`, file);
        sent.current.add(kind);
      } catch {
        failed.push(label);
      }
    }
    return failed;
  };

  return { slots, files, problems, pick, uploadTo };
}
