import { useEffect, useState } from "react";
import { ApiError, getWarranty, type Warranty } from "@/lib/warrantyApi";

type State = { status: "loading" } | { status: "success"; data: Warranty } | { status: "error"; error: ApiError };

export function useWarranty(token: string | null) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    getWarranty(token, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: "success", data });
      },
      (error) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", error: error instanceof ApiError ? error : new ApiError("SERVER", "Please try again.") });
      },
    );
    return () => controller.abort();
  }, [attempt, token]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((previous) => previous + 1);
  }

  return { state, retry };
}
