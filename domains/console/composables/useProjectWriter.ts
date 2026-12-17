import { useConsoleApi } from "./useConsoleApi";
import type { DraftResult, WriterEvent, WriterRequest } from "@/types/Ai";

/**
 * Runs the AI writer: posts the request and reads the server-sent events.
 * `preview` holds the text of each field as it streams in (raw model output:
 * show it as plain text only); `result` is the final, sanitised answer.
 */
export function useProjectWriter() {
  const { authHeader } = useConsoleApi();

  const running = ref(false);
  const error = ref<string | null>(null);
  const model = ref<string | null>(null);
  const preview = ref<Partial<Record<keyof DraftResult, string>>>({});
  const result = ref<DraftResult | null>(null);
  let controller: AbortController | null = null;

  function reset() {
    error.value = null;
    preview.value = {};
    result.value = null;
  }

  function handle(event: WriterEvent) {
    if (event.type === "start") model.value = event.model;
    else if (event.type === "progress") {
      preview.value = { ...preview.value, [event.field]: event.text };
    } else if (event.type === "done") result.value = event.result;
    else if (event.type === "error") error.value = event.message;
  }

  async function run(request: WriterRequest) {
    stop();
    reset();
    running.value = true;
    controller = new AbortController();
    try {
      const response = await fetch("/api/console/ai/project-draft", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await authHeader()),
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        let message = `Request failed (${response.status})`;
        try {
          const body = await response.json();
          message = body.statusMessage || body.message || message;
        } catch {
          // not JSON
        }
        throw new Error(message);
      }

      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "";
      for (
        let chunk = await reader.read();
        !chunk.done;
        chunk = await reader.read()
      ) {
        buffer += chunk.value;
        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf("\n\n");
          const data = block
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (data) handle(JSON.parse(data) as WriterEvent);
        }
      }
      if (!result.value && !error.value) {
        error.value =
          "The connection closed before the draft finished. Try again, or write one part at a time.";
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        error.value = (err as Error).message;
      }
    } finally {
      running.value = false;
      controller = null;
    }
  }

  function stop() {
    controller?.abort();
  }

  onBeforeUnmount(stop);

  return { running, error, model, preview, result, run, stop, reset };
}
