export async function runWorker(
  url,
  payload,
  { timeoutMessage, errorMessage, onProgress },
) {
  const worker = new Worker(url, { type: "module" });
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error(timeoutMessage)), 120000);
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") onProgress?.(data);
        else if ("result" in data) resolve(data.result);
        else reject(Error(data.message || data.error || errorMessage));
      };
      worker.onerror = worker.onmessageerror = () =>
        reject(Error(errorMessage));
      worker.postMessage(payload);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}
