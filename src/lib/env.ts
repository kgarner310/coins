/**
 * Central env access. Everything is read lazily so `next build` and unit tests
 * work with no env at all; each integration reports whether it is configured
 * and the pipeline degrades explicitly instead of crashing.
 */

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const env = {
  get databaseUrl() {
    return read("DATABASE_URL");
  },
  get openaiApiKey() {
    return read("OPENAI_API_KEY");
  },
  get openaiVisionModel() {
    return read("OPENAI_VISION_MODEL") ?? "gpt-5";
  },
  get numistaApiKey() {
    return read("NUMISTA_API_KEY");
  },
  get numistaBaseUrl() {
    return read("NUMISTA_BASE_URL") ?? "https://api.numista.com/api/v3";
  },
  get pcgsApiToken() {
    return read("PCGS_API_TOKEN");
  },
  get storageDir() {
    return read("STORAGE_DIR") ?? "./storage";
  },
  get demoMode() {
    const v = read("DEMO_MODE");
    return v === "1" || v?.toLowerCase() === "true";
  },
};

export const flags = {
  get hasVision() {
    return env.demoMode || Boolean(env.openaiApiKey);
  },
  get hasCatalog() {
    return env.demoMode || Boolean(env.numistaApiKey);
  },
  get hasPcgs() {
    return Boolean(env.pcgsApiToken);
  },
};
