import { runJavaScript } from "./javascript";

self.onmessage = async ({ data }) => {
  try {
    const result = await runJavaScript(data.code, data.input);
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
