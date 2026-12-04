import { NextResponse } from "next/server";
import { z } from "zod";
import { getIndexedDocCount } from "@/lib/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const serverEnvSchema = z.object({
  LLM_API_KEY: z.string().trim().optional(),
});

export async function GET() {
  const env = serverEnvSchema.parse({
    LLM_API_KEY: process.env.LLM_API_KEY,
  });

  const mode: "live" | "fallback" =
    env.LLM_API_KEY && env.LLM_API_KEY.length > 0 ? "live" : "fallback";

  return NextResponse.json(
    {
      status: "ok" as const,
      mode,
      indexedDocs: getIndexedDocCount(),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
