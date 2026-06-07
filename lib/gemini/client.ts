import { VertexAI, SchemaType } from "@google-cloud/vertexai";
import dotenv from "dotenv";
import { extractionPrompt } from "@/app/api/gemini/extract/prompt";

dotenv.config();

const MODEL_NAME = "gemini-2.5-pro";

function getVertexClient(): VertexAI {
  const project = process.env.GOOGLE_CLOUD_PROJECT;
  const location = process.env.GOOGLE_CLOUD_LOCATION || "us-central1";
  const creds = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!project || !location || !creds) {
    throw new Error("AI extraction is not configured");
  }

  return new VertexAI({ project, location });
}

// Tool/function declaration: calculate_bedroom_shortfall
function calculateBedroomShortfall(household: string, current_bedrooms: number) {
  // Example logic — replace with your policy logic if needed
  // naive: 1 bedroom per household member
  const members = (household || "").split(",").map(s => s.trim()).filter(Boolean).length || 1;
  const requiredBedrooms = members;
  const shortfall = Math.max(0, requiredBedrooms - (Number(current_bedrooms) || 0));
  return { requiredBedrooms, shortfall };
}

// Build the tool schema for Gemini 2.5 function calling
const tools = [{
  functionDeclarations: [{
    name: "calculate_bedroom_shortfall",
    description: "Estimate bedroom requirements and shortfall based on household composition.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        household: { type: SchemaType.STRING },
        current_bedrooms: { type: SchemaType.NUMBER }
      },
      required: [ "household", "current_bedrooms" ]
    }
  }]
}];

// Core helper to run a single-turn request with optional tools and conversation history
async function generateWithTools(promptText: string, useTools = false, history: Array<Record<string, unknown>> = []) {
  const vertex = getVertexClient();
  const model = vertex.getGenerativeModel({ model: MODEL_NAME, tools: useTools ? tools : undefined });
  const contents = [
    ...history,
    { role: "user", parts: [{ text: promptText }] }
  ] as any;
  const res = await model.generateContent({ contents });

  return res;
}

// Public API: polish-only (no tools)
export async function geminiPolish(text: string): Promise<string> {
  const vertex = getVertexClient();
  const model = vertex.getGenerativeModel({ model: MODEL_NAME });
  const prompt = `Rewrite this text to be clear, concise, and professional. Do not change decisions, reasons, or policy references.\n\nTEXT:\n${text}`;
  const res = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }]
  });
  const part = res?.response?.candidates?.[0]?.content?.parts?.[0];
  const out = (part && (part.text || (part as any).stringValue)) || "";
  if (!out) throw new Error("Gemini returned empty text");
  return out;
}

// Public API: analyze raw text with RAG-lite + function calling
export async function analyzeTextWithRag(userText: string): Promise<Record<string, unknown>> {
  const prompt = [
    extractionPrompt,
    "",
    "Application text:",
    userText,
    "",
    "Return JSON only. Do not include decisions or policy outcomes."
  ].join("\n");

  // First turn — allow function calling
  const first = await generateWithTools(prompt, true);
  const firstPart = first?.response?.candidates?.[0]?.content?.parts?.[0];

  // If the model made a function call, execute and continue
  if (firstPart && (firstPart.functionCall || (firstPart as any).function_call)) {
    const fc = (firstPart.functionCall || (firstPart as any).function_call);
    if (fc?.name === "calculate_bedroom_shortfall") {
      const args = fc.args || {};
      const result = calculateBedroomShortfall(String(args.household || ""), Number(args.current_bedrooms || 0));
      
      // Continue the conversation with the function response
      const history = [
        { role: "user", parts: [{ text: prompt }] },
        { role: "model", parts: [ { functionCall: { name: fc.name, args: fc.args } } ] },
        { role: "user", parts: [ { functionResponse: { name: fc.name, response: { result } } } ] }
      ];

      const second = await generateWithTools("(continue with JSON only)", true, history);
                        const finalPart = second?.response?.candidates?.[0]?.content?.parts?.[0];
                  const finalText = finalPart && (finalPart.text || (finalPart as any).stringValue);
      if (!finalText) throw new Error("No final text after tool call");
      return safeParseJson(finalText);
    } 
  }

  // Otherwise just parse the first text response as JSON
  const text = first?.response?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  if (!text) throw new Error("Gemini returned no usable text content");
  return safeParseJson(text);
}

function safeParseJson(s: string): Record<string, unknown> {
  const cleaned = String(s).trim().replace(/```json/g, "").replace(/```/g, "");
  try { return JSON.parse(cleaned); } catch {
    throw new Error("Model returned non-JSON text");
  }
}
