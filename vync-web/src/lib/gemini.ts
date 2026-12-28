import { FileState, GoogleGenAI } from "@google/genai";

export type VideoAnalysis = {
  title: string;
  description: string;
  transcript: { time: string; text: string }[];
};

const PROMPT = `Watch this screen recording and describe only what is actually in it.
Do not invent actions, tools or speech that are not present.
Return ONLY valid JSON:
{
  "title": "descriptive title, 4 to 7 words",
  "description": "summary of the recording: an overview followed by bullet points of what happens",
  "transcript": [{"time": "MM:SS", "text": "what is said, or what happens on screen if nobody is speaking"}]
}`;

// Uploads the recording itself to Gemini and returns its analysis.
export const analyzeVideo = async (source: string): Promise<VideoAnalysis> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "demo_gemini_key") {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const response = await fetch(source);
  if (!response.ok) {
    throw new Error(`Could not download the video (${response.status})`);
  }

  const ai = new GoogleGenAI({
    apiKey,
    // Gemini often answers 503 for a moment when it is busy
    httpOptions: { retryOptions: { attempts: 3 } },
  });
  let file = await ai.files.upload({
    file: new Blob([await response.arrayBuffer()], { type: "video/webm" }),
    config: { mimeType: "video/webm" },
  });

  try {
    for (let i = 0; i < 20 && file.state === FileState.PROCESSING; i++) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      file = await ai.files.get({ name: file.name! });
    }
    if (file.state !== FileState.ACTIVE) {
      throw new Error("Gemini could not process the video");
    }

    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        { fileData: { fileUri: file.uri, mimeType: file.mimeType } },
        { text: PROMPT },
      ],
      config: {
        responseMimeType: "application/json",
        httpOptions: { timeout: 30000 },
      },
    });

    const parsed = JSON.parse(result.text ?? "") as VideoAnalysis;
    if (!parsed.title || !parsed.description || !Array.isArray(parsed.transcript)) {
      throw new Error("Gemini returned an incomplete answer");
    }
    return parsed;
  } finally {
    await ai.files.delete({ name: file.name! }).catch(() => {});
  }
};
