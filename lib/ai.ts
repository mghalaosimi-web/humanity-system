import { prisma } from "@/lib/prisma";
import { AuthSession } from "@/types/auth";
import { parseAssistantQuery } from "./assistant-query-parser";
import { buildAssistantResponse, AssistantResponse } from "./assistant-response-builder";

// Simple In-Memory Cache (TTL: 60s)
const queryCache = new Map<string, { response: AssistantResponse, expiresAt: number }>();

function getCacheKey(question: string, userId: number, role: string) {
  // Normalize question for caching
  return `${userId}-${role}-${question.trim().toLowerCase()}`;
}

export async function processAssistantQuery(question: string, user: AuthSession) {
  // 1. Log query
  const assistantQuery = await prisma.assistantQuery.create({
    data: {
      userId: user.id,
      question: question.trim(),
      answerSummary: "Processing..."
    }
  });

  try {
    // 2. Check Cache
    const cacheKey = getCacheKey(question, user.id, user.role);
    const cached = queryCache.get(cacheKey);

    if (cached && cached.expiresAt > Date.now()) {
      // Update Log with the cached answer summary
      await prisma.assistantQuery.update({
        where: { id: assistantQuery.id },
        data: { answerSummary: "[Cached] " + cached.response.summary }
      });
      return cached.response;
    }

    // 3. Parse Query to understand Intent & Entities
    const parsed = parseAssistantQuery(question);

    // 4. Build Response using Prisma based on RBAC & Intent
    const responseData = await buildAssistantResponse(parsed, user);

    // 5. Save to Cache
    queryCache.set(cacheKey, {
      response: responseData,
      expiresAt: Date.now() + 60 * 1000 // 60 seconds TTL
    });

    // 6. Update Log with the actual answer summary
    await prisma.assistantQuery.update({
      where: { id: assistantQuery.id },
      data: { answerSummary: responseData.summary }
    });

    return responseData;
  } catch (error: any) {
    console.error("AI Assistant Error:", error);
    
    const fallbackResponse: AssistantResponse = {
      summary: "عذرًا، حدث خطأ أثناء معالجة سؤالك. هل يمكنك إعادة الصياغة؟",
      numbers: [],
      details: error.message || "حدث خطأ داخلي",
      warnings: [],
      relatedLinks: []
    };

    await prisma.assistantQuery.update({
      where: { id: assistantQuery.id },
      data: { answerSummary: fallbackResponse.summary }
    });

    return fallbackResponse;
  }
}
