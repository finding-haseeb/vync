import { upload } from "@vercel/blob/client";
import axios from "axios";
import { v4 as uuid } from "uuid";

const HOST = import.meta.env.VITE_HOST_URL as string;

// The main window holds the signed-in session. Tokens last about a minute, so
// ask for a new one before every request.
const authHeaders = async () => {
  const token = await window.ipcRenderer.invoke("getAuthToken");
  if (!token) throw new Error("Not signed in");
  return { Authorization: `Bearer ${token}` };
};

export type Recording = { file: Blob; pathname: string; uploaded: boolean };

export const createRecording = (chunks: Blob[], userId: string): Recording => ({
  file: new Blob(chunks, { type: "video/webm" }),
  pathname: `recordings/${userId}/${uuid()}.webm`,
  uploaded: false,
});

// Safe to call again after a failure: a finished upload is not repeated.
export const sendRecording = async (
  recording: Recording,
  onProgress: (percentage: number) => void
) => {
  if (!recording.uploaded) {
    await upload(recording.pathname, recording.file, {
      access: "public",
      contentType: "video/webm",
      handleUploadUrl: `${HOST}/api/recording/upload`,
      headers: await authHeaders(),
      multipart: true,
      onUploadProgress: ({ percentage }) => onProgress(percentage),
    });
    recording.uploaded = true;
  }

  await axios.post(
    `${HOST}/api/recording/save`,
    { pathname: recording.pathname },
    { headers: await authHeaders() }
  );
};
