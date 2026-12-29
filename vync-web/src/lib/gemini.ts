import { FileState, GoogleGenAI, Type, type Schema } from "@google/genai";

export type VideoAnalysis = {
  title: string;
  description: string;
  transcript: { time: string; text: string }[];
};

const MODEL = "gemini-3.5-flash-lite";

const SUMMARY_PROMPT = `Watch and listen to this screen recording and describe only what is actually in it.
Do not invent actions, tools or speech that are not present. Write in English.
- "title": descriptive title, 4 to 7 words
- "description": summary of the recording: an overview followed by bullet points of what happens`;

const SUMMARY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    description: { type: Type.STRING },
  },
  required: ["title", "description"],
};

// No example sentences here: for a silent recording Gemini repeats them back.
const TRANSCRIPT_PROMPT = `Listen to this audio. First decide whether a human voice says any words in it ("hasSpeech").
Beeps, tones, clicks, typing, music, noise and silence are not speech.
If there is no speech, "entries" is an empty list. Otherwise transcribe it word for word, from the first word to the last:
- Write the words themselves. Never describe or summarize the speech.
- Keep the language that was spoken and do not translate. Write Hindi and Urdu words in English letters.
- Start a new entry for each sentence, or about every 10 seconds, with the time it starts as MM:SS.
- Write [unclear] for words you cannot make out.`;

const TRANSCRIPT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    hasSpeech: { type: Type.BOOLEAN },
    entries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          time: { type: Type.STRING },
          text: { type: Type.STRING },
        },
        required: ["time", "text"],
      },
    },
  },
  required: ["hasSpeech", "entries"],
  propertyOrdering: ["hasSpeech", "entries"],
};

// Uploads the recording to Gemini as the given type, asks one question about
// it and returns the parsed answer.
const askAboutRecording = async <T>(
  ai: GoogleGenAI,
  data: ArrayBuffer,
  mimeType: string,
  prompt: string,
  responseSchema: Schema,
): Promise<T> => {
  let file = await ai.files.upload({
    file: new Blob([data], { type: mimeType }),
    config: { mimeType },
  });

  try {
    for (let i = 0; i < 20 && file.state === FileState.PROCESSING; i++) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      file = await ai.files.get({ name: file.name! });
    }
    if (file.state !== FileState.ACTIVE) {
      throw new Error("Gemini could not process the recording");
    }

    const result = await ai.models.generateContent({
      model: MODEL,
      contents: [
        { fileData: { fileUri: file.uri, mimeType: file.mimeType } },
        { text: prompt },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0,
        httpOptions: { timeout: 30000 },
      },
    });
    return JSON.parse(result.text ?? "") as T;
  } finally {
    await ai.files.delete({ name: file.name! }).catch(() => {});
  }
};

// Returns a title, a summary and a word-for-word transcript of the recording.
export const analyzeVideo = async (source: string): Promise<VideoAnalysis> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "demo_gemini_key") {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const response = await fetch(source);
  if (!response.ok) {
    throw new Error(`Could not download the video (${response.status})`);
  }
  const data = await response.arrayBuffer();

  const ai = new GoogleGenAI({
    apiKey,
    // Gemini often answers 503 for a moment when it is busy
    httpOptions: { retryOptions: { attempts: 3 } },
  });

  // The transcript is made from the sound alone. Given the picture too, Gemini
  // reports text on the screen as if somebody had said it.
  const [summary, speech] = await Promise.all([
    askAboutRecording<{ title: string; description: string }>(
      ai, data, "video/webm", SUMMARY_PROMPT, SUMMARY_SCHEMA,
    ),
    askAboutRecording<{ hasSpeech: boolean; entries: VideoAnalysis["transcript"] }>(
      ai, data, "audio/webm", TRANSCRIPT_PROMPT, TRANSCRIPT_SCHEMA,
    ),
  ]);

  if (!summary.title || !summary.description || !Array.isArray(speech.entries)) {
    throw new Error("Gemini returned an incomplete answer");
  }
  return { ...summary, transcript: speech.hasSpeech ? speech.entries : [] };
};
