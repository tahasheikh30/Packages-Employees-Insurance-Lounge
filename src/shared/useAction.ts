import { useCallback, useState } from "react";
import { errorText } from "./api";

/**
 * Something the person asked for that can fail. `attempt` clears the last message, runs the job and, if it fails, puts what to tell
 * the person in `problem`. It answers whether the job went through. Use `setProblem` for a mistake found before anything is sent.
 */
export function useAction() {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useCallback(async (job: () => unknown, otherwise?: string): Promise<boolean> => {
    setProblem("");
    setBusy(true);
    try {
      await job();
      return true;
    } catch (e) {
      setProblem(errorText(e, otherwise));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { problem, setProblem, busy, attempt };
}
