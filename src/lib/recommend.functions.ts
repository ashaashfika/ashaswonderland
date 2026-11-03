import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { filterRecommendations } from "./recommend-rules";

export type Recommendation = { gameId: string; reason: string };
export type RecommendResult = { recommendations: Recommendation[]; error?: string };

export const recommendGames = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ preferences: z.string().trim().min(3).max(500) }).parse(d))
  .handler(async ({ data }): Promise<RecommendResult> => {
    const { GAMES } = await import("@/games/registry");
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    const catalog = GAMES.map((g) => ({
      id: g.id,
      title: g.title,
      tagline: g.tagline,
      description: g.description,
      tags: g.tags,
      controls: g.controls,
    }));
    try {
      const res = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions:
          "You recommend games from Asha's Wonderland, a friendly family gaming website. Only recommend games from the provided catalog, using their exact id. Rank 1 to 3 best matches for the player's description. Write each reason as one short, warm sentence (max 25 words) addressed to the player. If nothing fits well, still suggest the closest game and say why gently.",
        input: [
          {
            role: "user",
            content: `Catalog:\n${JSON.stringify(catalog)}\n\nPlayer says: ${data.preferences}`,
          },
        ],
        text: {
          format: {
            type: "json_schema",
            name: "recommendations",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["recommendations"],
              properties: {
                recommendations: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["gameId", "reason"],
                    properties: {
                      gameId: { type: "string", enum: catalog.map((c) => c.id) },
                      reason: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
      });
      const text = (res as { output_text?: string }).output_text ?? extractText(res);
      const parsed = JSON.parse(text) as { recommendations?: Recommendation[] };
      return {
        recommendations: filterRecommendations(
          parsed.recommendations ?? [],
          catalog.map((c) => c.id),
        ),
      };
    } catch (e) {
      console.error("recommendGames failed", e);
      if (e instanceof GatewayError && e.code === "rate_limited")
        return { recommendations: [], error: "Lots of players are asking right now — try again in a moment." };
      return { recommendations: [], error: "The game finder couldn't answer just now. Please try again." };
    }
  });

function extractText(res: unknown): string {
  const out = (res as { output?: { content?: { type: string; text?: string }[] }[] }).output ?? [];
  for (const item of out)
    for (const c of item.content ?? []) if (c.type === "output_text" && c.text) return c.text;
  return "{}";
}
