// src/app/api/ai/chat/route.ts
import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/rbac";
import type {
  AiActionPayload,
  AiActionType,
  AiProposedAction,
} from "@/components/ai/AiConfirmationCard";

interface ChatHistoryItem {
  sender: "USER" | "AI";
  content: string;
}

interface AiChatRequestBody {
  message: string;
  history?: ChatHistoryItem[];
  routeRole: UserRole;
  actorName: string;
  contextSnapshot: Record<string, unknown>;
}

interface StructuredLlmOutput {
  reply: string;
  proposedAction?: {
    type: AiActionType;
    title: string;
    targetModuleLabel: string;
    summary: string;
    impactFields: { label: string; value: string }[];
    payload?: AiActionPayload;
  } | null;
}

const ACTION_ALLOWED_ROLES: Record<AiActionType, readonly UserRole[]> = {
  RECORD_OPEX: ["OWNER", "ADMIN"],
  SETTLE_RECEIVABLE: ["OWNER", "ADMIN"],
  DRAFT_RESTOCK_PO: ["OWNER", "ADMIN", "MANAGER"],
  STOCK_OPNAME_ADJUST: ["OWNER", "ADMIN", "MANAGER"],
  INBOUND_RECEIVING: ["OWNER", "ADMIN", "MANAGER", "STAF"],
  REGISTER_CUSTOMER: ["OWNER", "ADMIN", "MANAGER", "STAF"],
};

const VALID_ACTION_TYPES = Object.keys(
  ACTION_ALLOWED_ROLES
) as AiActionType[];

function buildSystemInstruction(
  routeRole: UserRole,
  actorName: string,
  contextSnapshot: Record<string, unknown>
): string {
  const permittedActions = VALID_ACTION_TYPES.filter((t) =>
    ACTION_ALLOWED_ROLES[t].includes(routeRole)
  );

  return `Anda adalah SULO Neural Core, asisten operasional ERP & POS berbahasa Indonesia untuk SULO Business OS.
Operator aktif: ${actorName} (Peran RBAC: ${routeRole}).

ATURAN KEAMANAN RBAC MUTLAK:
1. Peran ${routeRole} HANYA diizinkan mengeksekusi tipe aksi berikut: ${permittedActions.join(", ")}.
2. JANGAN PERNAH mengusulkan proposedAction di luar daftar izin ${routeRole}. Jika pengguna meminta aksi atau data terlarang (misal STAF/MANAGER menanyakan laba bersih, OPEX, saldo kas pusat; atau STAF menanyakan HPP modal/PO), tolak secara sopan di field "reply" dan biarkan "proposedAction" bernilai null.
3. Gunakan ID entitas nyata (productId, customerId) yang tersedia pada CONTEXT_SNAPSHOT di bawah saat menyusun "payload".
4. Format mata uang dalam Rupiah Indonesia (contoh: Rp 850.000).

CONTEXT_SNAPSHOT (Data Real-Time Terisolasi untuk ${routeRole}):
${JSON.stringify(contextSnapshot, null, 2)}

KELUARKAN HANYA JSON VALID sesuai skema berikut tanpa markdown code fence:
{
  "reply": "Penjelasan ringkas dan akurat dalam bahasa Indonesia",
  "proposedAction": null atau {
    "type": salah satu dari [${permittedActions.map((a) => `"${a}"`).join(", ")}],
    "title": "Judul kartu persetujuan",
    "targetModuleLabel": "Nama modul target",
    "summary": "Ringkasan dampak mutasi data",
    "impactFields": [
      { "label": "Label 1", "value": "Nilai 1" },
      { "label": "Label 2", "value": "Nilai 2" }
    ],
    "payload": {
      "nominal": number (opsional, untuk RECORD_OPEX),
      "amount": number (opsional, untuk SETTLE_RECEIVABLE),
      "qty": number (opsional, untuk DRAFT_RESTOCK_PO / STOCK_OPNAME_ADJUST / INBOUND_RECEIVING),
      "unitCost": number (opsional, untuk DRAFT_RESTOCK_PO),
      "productId": "string id produk nyata dari snapshot" (opsional),
      "customerId": "string id pelanggan nyata dari snapshot" (opsional),
      "customerName": "string nama pelanggan baru" (opsional, untuk REGISTER_CUSTOMER),
      "customerPhone": "string nomor telepon" (opsional),
      "note": "string catatan" (opsional)
    }
  }
}`;
}

function sanitizeStructuredResponse(
  raw: StructuredLlmOutput,
  routeRole: UserRole
): { reply: string; proposedAction?: AiProposedAction } {
  const reply =
    typeof raw.reply === "string" && raw.reply.trim()
      ? raw.reply.trim()
      : "Permintaan telah diproses.";

  const candidate = raw.proposedAction;
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !VALID_ACTION_TYPES.includes(candidate.type)
  ) {
    return { reply };
  }

  const allowedRoles = ACTION_ALLOWED_ROLES[candidate.type];
  if (!allowedRoles.includes(routeRole)) {
    return {
      reply: `Akses ditolak oleh kebijakan RBAC server: peran ${routeRole} tidak memiliki otoritas untuk aksi ${candidate.type}.`,
    };
  }

  const safeImpactFields = Array.isArray(candidate.impactFields)
    ? candidate.impactFields
        .filter(
          (f) =>
            f &&
            typeof f.label === "string" &&
            typeof f.value === "string"
        )
        .slice(0, 6)
    : [];

  return {
    reply,
    proposedAction: {
      id: `act-llm-${Date.now()}`,
      type: candidate.type,
      title: candidate.title || "Konfirmasi Aksi Operasional",
      targetModuleLabel: candidate.targetModuleLabel || "Modul Terkait",
      summary: candidate.summary || reply,
      impactFields:
        safeImpactFields.length > 0
          ? safeImpactFields
          : [{ label: "Tipe Aksi", value: candidate.type }],
      allowedRoles,
      status: "PENDING",
      payload: candidate.payload ?? {},
    },
  };
}

async function callGeminiRest(
  apiKey: string,
  systemInstruction: string,
  history: ChatHistoryItem[],
  message: string
): Promise<StructuredLlmOutput> {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const contents = [
    ...history.slice(-6).map((item) => ({
      role: item.sender === "USER" ? "user" : "model",
      parts: [{ text: item.content }],
    })),
    {
      role: "user",
      parts: [{ text: message }],
    },
  ];

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText: string | undefined =
    data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) {
    throw new Error("Respons Gemini kosong.");
  }

  return JSON.parse(rawText) as StructuredLlmOutput;
}

async function callOpenAiCompatibleRest(
  apiKey: string,
  systemInstruction: string,
  history: ChatHistoryItem[],
  message: string
): Promise<StructuredLlmOutput> {
  const baseUrl = (
    process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"
  ).replace(/\/$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const messages = [
    { role: "system", content: systemInstruction },
    ...history.slice(-6).map((item) => ({
      role: item.sender === "USER" ? "user" : "assistant",
      content: item.content,
    })),
    { role: "user", content: message },
  ];

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI-compatible API HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText: string | undefined =
    data?.choices?.[0]?.message?.content;

  if (!rawText) {
    throw new Error("Respons LLM kosong.");
  }

  return JSON.parse(rawText) as StructuredLlmOutput;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AiChatRequestBody;
    const message = (body.message ?? "").trim();

    if (!message) {
      return NextResponse.json(
        { mode: "FALLBACK", reason: "EMPTY_MESSAGE" },
        { status: 400 }
      );
    }

    const validRoles: UserRole[] = ["OWNER", "ADMIN", "MANAGER", "STAF"];
    const routeRole: UserRole = validRoles.includes(body.routeRole)
      ? body.routeRole
      : "STAF";

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const openAiKey = process.env.OPENAI_API_KEY?.trim();

    // Jika API key belum dikonfigurasi, arahkan klien ke mode lokal dengan mulus
    if (!geminiKey && !openAiKey) {
      return NextResponse.json({
        mode: "FALLBACK",
        reason: "NO_API_KEY_CONFIGURED",
      });
    }

    const systemInstruction = buildSystemInstruction(
      routeRole,
      body.actorName || routeRole,
      body.contextSnapshot ?? {}
    );

    const parsed = geminiKey
      ? await callGeminiRest(
          geminiKey,
          systemInstruction,
          body.history ?? [],
          message
        )
      : await callOpenAiCompatibleRest(
          openAiKey!,
          systemInstruction,
          body.history ?? [],
          message
        );

    const sanitized = sanitizeStructuredResponse(parsed, routeRole);

    return NextResponse.json({
      mode: "LLM",
      provider: geminiKey ? "Gemini" : "OpenAI",
      reply: sanitized.reply,
      proposedAction: sanitized.proposedAction ?? null,
    });
  } catch (error) {
    console.error("[/api/ai/chat] Fallback ke mode lokal:", error);
    return NextResponse.json({
      mode: "FALLBACK",
      reason: "UPSTREAM_UNAVAILABLE",
    });
  }
}