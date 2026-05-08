import { GoogleGenAI, Type } from "@google/genai";
import axios from "axios";
import { type WordData, type Category } from "../types";
import { DATABASE } from "../constants";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
const GROK_API_KEY = process.env.GROK_API_KEY;

const CACHE_KEY = 'lexicode_cache_v1';

function getCache(): Record<string, WordData> {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    return cached ? JSON.parse(cached) : {};
  } catch {
    return {};
  }
}

function setCache(query: string, data: WordData) {
  try {
    const cache = getCache();
    cache[query.toLowerCase()] = data;
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn('Cache full or unavailable', e);
  }
}

export async function fetchWordDefinition(query: string, category: Category): Promise<WordData> {
  const lowerQuery = query.toLowerCase().trim();
  
  // 1. Check Hardcoded Database (Instant)
  if (DATABASE[lowerQuery]) {
    return DATABASE[lowerQuery];
  }

  // 1.5 Fuzzy Match (Simple) for common misspellings
  const dbKeys = Object.keys(DATABASE);
  const nearMatch = dbKeys.find(key => {
    // Basic heuristics: starts with, ends with, or contains if long enough
    if (key.length > 4 && lowerQuery.includes(key)) return true;
    if (lowerQuery.length > 4 && key.includes(lowerQuery)) return true;
    return false;
  });

  if (nearMatch) {
    return DATABASE[nearMatch];
  }

  // 2. Check Local Storage Cache (Fast)
  const cache = getCache();
  if (cache[lowerQuery]) {
    return cache[lowerQuery];
  }

  // 3. Fallback to AI (Dynamic) with Retry and Fallback Logic
  async function fetchFromGrok(): Promise<WordData> {
    if (!GROK_API_KEY) {
      throw new Error("GROK_API_KEY is not configured and Gemini is unavailable.");
    }

    const prompt = `
      You are LexiCode, an expert academic dictionary assistant.
      Perform a comprehensive dictionary lookup for: "${query}".
      ${category && category !== 'All' ? `Context: ${category}.` : ''}

      IMPORTANT: 
      1. Return ONLY a raw JSON object. Do not include markdown blocks.
      2. Ensure you include a valid Wikipedia URL for this term in the "references" array.
      
      JSON Schema:
      {
        "word": string,
        "definition": string,
        "detailedExplanation": string,
        "pronunciation": string,
        "category": string,
        "examples": string[],
        "codeExample": string | null,
        "synonyms": string[],
        "useCases": string[],
        "relatedConcepts": string[],
        "summary": string,
        "references": string[]
      }
    `;

    try {
      const response = await axios.post(
        "https://api.x.ai/v1/chat/completions",
        {
          model: "grok-beta",
          messages: [
            { role: "system", content: "You are a helpful assistant that outputs only JSON." },
            { role: "user", content: prompt }
          ],
          response_format: { type: "json_object" },
          temperature: 0
        },
        {
          headers: {
            "Authorization": `Bearer ${GROK_API_KEY}`,
            "Content-Type": "application/json"
          }
        }
      );

      const data = JSON.parse(response.data.choices[0].message.content);
      return data as WordData;
    } catch (err: any) {
      console.error("Grok Fallback Error:", err.message);
      throw new Error(`Both AI services failed. (Grok: ${err.message})`);
    }
  }

  async function callAIWithRetry(attempt = 1): Promise<WordData> {
    const MAX_ATTEMPTS = 2;
    try {
      // ... prompt logic same as before ...
      const prompt = `
        You are LexiCode, an expert academic dictionary assistant specializing in Computer Science, Engineering, and General Education.
        Perform a comprehensive dictionary lookup for the term: "${query}".
        ${category && category !== 'All' ? `The context is specifically for the category: ${category}.` : ''}

        MANDATORY: You MUST include at least one official Wikipedia reference link in the "references" array for this term.

        Return the result in a structured format. Ensure absolute technical accuracy. 
        If the word is not found, return text explaining why.
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              definition: { type: Type.STRING },
              detailedExplanation: { type: Type.STRING },
              pronunciation: { type: Type.STRING },
              category: { type: Type.STRING },
              examples: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              codeExample: { type: Type.STRING },
              synonyms: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              useCases: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              relatedConcepts: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              summary: { type: Type.STRING },
              references: { 
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            }
          }
        }
      });

      const text = response.text || "";
      if (!text) {
        throw new Error("Empty response from AI service");
      }

      const data = JSON.parse(text);
      
      if (!data.word || !data.definition) {
        throw new Error("Invalid dictionary entry returned from AI");
      }

      return data as WordData;
    } catch (err: any) {
      if (!err) throw new Error("Unknown error in AI search");

      const errorMessage = typeof err === 'string' ? err : (err.message || String(err));
      console.error(`Attempt ${attempt} failed:`, errorMessage);

      const is503 = errorMessage.includes('503') || 
                    err.status === 503 || 
                    errorMessage.includes('high demand') ||
                    errorMessage.includes('UNAVAILABLE') ||
                    errorMessage.includes('overloaded');
      
      if (is503) {
        if (attempt < MAX_ATTEMPTS) {
          console.warn(`Gemini 503 (Attempt ${attempt}). Retrying...`);
          await new Promise(resolve => setTimeout(resolve, attempt * 1500));
          return callAIWithRetry(attempt + 1);
        } else {
          console.warn("Gemini is struggling. Falling back to Grok AI...");
          return fetchFromGrok();
        }
      }
      throw err;
    }
  }

  const data = await callAIWithRetry();
  setCache(query, data);
  return data;
}
