import { MandalaConfig } from "../types";

// AI Service has been disabled per user request.
// These functions are stubs to prevent import errors if referenced, 
// though all references should be removed in the UI components.

export const getConstructionAdvice = async (
  prompt: string,
  config: MandalaConfig
): Promise<string> => {
  return "AI Assistant is disabled.";
};

export const analyzeMandalaImage = async (base64Image: string): Promise<number[] | null> => {
  return null;
};