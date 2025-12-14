import { GoogleGenAI, Modality, Type } from '@google/genai';
import { MasteringSettings } from '../types';

const API_KEY = process.env.API_KEY || ''; 

const ai = new GoogleGenAI({ apiKey: API_KEY });

export const generateSpeech = async (text: string, voiceName: string = 'Puck'): Promise<ArrayBuffer> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) throw new Error("No audio data returned from Gemini");

  const binaryString = atob(base64Audio);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return bytes.buffer;
};

export const getMasteringSettings = async (genre: string): Promise<MasteringSettings> => {
    const prompt = `You are a professional audio mastering engineer. 
    Provide mastering settings for a "${genre}" track.
    Return JSON with:
    - eq: low (dB), mid (dB), high (dB)
    - compressor: threshold (dB, usually -10 to -30), ratio (1.2 to 20)`;

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    eq: {
                        type: Type.OBJECT,
                        properties: {
                            low: { type: Type.NUMBER },
                            mid: { type: Type.NUMBER },
                            high: { type: Type.NUMBER },
                        }
                    },
                    compressor: {
                         type: Type.OBJECT,
                         properties: {
                             threshold: { type: Type.NUMBER },
                             ratio: { type: Type.NUMBER },
                         }
                    }
                }
            }
        }
    });

    const text = response.text;
    if (!text) throw new Error("Failed to get mastering settings");
    
    return JSON.parse(text) as MasteringSettings;
}