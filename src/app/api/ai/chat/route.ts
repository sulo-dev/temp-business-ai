// src/app/api/ai/chat/route.ts
import { NextResponse } from "next/server";
import {
  getAiPermissions,
  normalizeUserRole,
  type UserRole,
} from "@/lib/rbac";
import {
  formatAiSnapshotForSystemPrompt,
  type AiBusinessSnapshot,
} from "@/lib/ai-context";
import type { AiAnalyticsCard } from "@/store/types";

export type UnifiedAiActionType =
  | "RECORD_OPEX"
  | "SETTLE_RECEIVABLE"
  | "SETTLE_PAYABLE"
  | "DRAFT_RESTOCK_PO"
  | "CREATE_MULTI_PO"
  | "STOCK_OPNAME_ADJUST"
  | "INBOUND_RECEIVING"
  | "REGISTER_CUSTOMER"
  | "SEND_WA_REMINDER"
  | "ADJUST_SELLING_PRICE";

export interface UnifiedAiActionPayload {
  nominal?: number;
  amount?: number;
  qty?: number;
  unitCost?: number;
  productId?: string;
  productSku?: string;
  productName?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  supplierId?: string;
  supplierName?: string;
  transactionId?: string;
  refNumber?: string;
  dueDate?: string;
  paymentTerm?: "LUNAS" | "TEMPO";
  paymentMethod?: "Tunai" | "Transfer Bank" | "QRIS" | "Tempo";
  category?: string;
  note?: string;
  waMessageDraft?: string;
  currentSellingPrice?: number;
  recommendedSellingPrice?: number;
  poItems?: {
    productId: string;
    sku?: string;
    productName: string;
    unit?: string;
    quantity: number;
    unitCost: number;
  }[];
}

export interface UnifiedAiProposedAction {
  id: string;
  type: UnifiedAiActionType;
  title: string;
  targetModuleLabel: string;
  summary: string;
  impactFields: { label: string; value: string }[];
  allowedRoles: readonly UserRole[];
  status: "PENDING" | "EXECUTED" | "REJECTED";
  payload?: UnifiedAiActionPayload;
}

interface ChatHistoryItem {
  sender: "USER" | "AI";
  content: string;
}

interface AiChatRequestBody {
  message: string;
  history?: ChatHistoryItem[];
  routeRole: UserRole;
  actorName: string;
  contextSnapshot: AiBusinessSnapshot | Record<string, unknown>;
  /** Aktifkan SSE streaming jika klien mengirim stream: true */
  stream?: boolean;
}

interface StructuredLlmOutput {
  reply: string;
  analyticsCards?: AiAnalyticsCard[];
  proposedAction?: {
    type: UnifiedAiActionType;
    title: string;
    targetModuleLabel: string;
    summary: string;
    impactFields: { label: string; value: string }[];
    payload?: UnifiedAiActionPayload;
  } | null;
}

const ACTION_ALLOWED_ROLES: Record<UnifiedAiActionType, readonly UserRole[]> =
  {
    RECORD_OPEX: ["OWNER", "ADMIN"],
    SETTLE_RECEIVABLE: ["OWNER", "ADMIN"],
    SETTLE_PAYABLE: ["OWNER", "ADMIN"],
    DRAFT_RESTOCK_PO: ["OWNER", "ADMIN", "MANAGER"],
    CREATE_MULTI_PO: ["OWNER", "ADMIN", "MANAGER"],
    ADJUST_SELLING_PRICE: ["OWNER", "MANAGER"],
    STOCK_OPNAME_ADJUST: ["OWNER", "ADMIN", "MANAGER"],
    SEND_WA_REMINDER: ["OWNER", "ADMIN", "MANAGER"],
    INBOUND_RECEIVING: ["OWNER", "ADMIN", "MANAGER", "STAF"],
    REGISTER_CUSTOMER: ["OWNER", "ADMIN", "MANAGER", "STAF"],
  };

const VALID_ACTION_TYPES = Object.keys(
  ACTION_ALLOWED_ROLES
) as UnifiedAiActionType[];

function isFullAiSnapshot(
  snapshot: unknown
): snapshot is AiBusinessSnapshot {
  return Boolean(
    snapshot &&
      typeof snapshot === "object" &&
      "actorContext" in snapshot &&
      "inventorySummary" in snapshot
  );
}

function buildSystemInstruction(
  routeRole: UserRole,
  actorName: string,
  contextSnapshot: AiBusinessSnapshot | Record<string, unknown>
): string {
  const aiPerm = getAiPermissions(routeRole);
  const permittedActions = VALID_ACTION_TYPES.filter((t) =>
    ACTION_ALLOWED_ROLES[t].includes(routeRole)
  );

  const formattedContext = isFullAiSnapshot(contextSnapshot)
    ? formatAiSnapshotForSystemPrompt(contextSnapshot)
    : `CONTEXT_SNAPSHOT (Data Real-Time Terisolasi untuk ${routeRole}):\n${JSON.stringify(
        contextSnapshot,
        null,
        2
      )}`;

  return `Anda adalah SULO Neural Core, Co-Pilot operasional ERP & POS berbahasa Indonesia untuk SULO Business OS.
Operator aktif: ${actorName} (Peran RBAC: ${routeRole} • ${aiPerm.roleScopeLabel}).

ATURAN KEAMANAN RBAC MUTLAK:
1. Peran ${routeRole} HANYA diizinkan mengusulkan tipe aksi berikut: ${permittedActions.join(", ")}.
2. Batasan Akses Data: ${aiPerm.restrictedTopicsNote}
3. JANGAN PERNAH mengusulkan proposedAction di luar daftar izin ${routeRole}. Jika pengguna meminta aksi atau data terlarang, tolak secara sopan di field "reply" dan biarkan "proposedAction" bernilai null.
4. Gunakan ID & nomor referensi nyata (productId, customerId, supplierId, transactionId, refNumber) yang tersedia pada snapshot di bawah. Jangan pernah mengarang ID atau angka.
5. Format mata uang dalam Rupiah Indonesia (contoh: Rp 850.000).
6. Jika pertanyaan bersifat analitis (audit stok menipis, piutang lewat tempo, atau simulasi margin), sertakan ringkasan terstruktur di "analyticsCards" agar mudah dipindai operator.

${formattedContext}

KELUARKAN HANYA JSON VALID sesuai skema berikut tanpa markdown code fence:
{
  "reply": "Penjelasan ringkas, tajam, dan akurat dalam bahasa Indonesia",
  "analyticsCards": [] atau [
    {
      "kind": "MARGIN_SIMULATION" | "CRITICAL_STOCK" | "OVERDUE_AR_SUMMARY",
      "title": "Judul kartu metrik",
      "subtitle": "Subjudul ringkas",
      "metrics": [{ "label": "Label", "value": "Nilai", "tone": "navy" | "flame" | "emerald" | "amber" }],
      "rows": [{ "id": "id-unik", "primary": "Teks utama", "secondary": "Detail", "badge": "Status" }]
    }
  ],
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
      "nominal": number (untuk RECORD_OPEX),
      "amount": number (untuk SETTLE_RECEIVABLE / SETTLE_PAYABLE / SEND_WA_REMINDER),
      "qty": number (untuk DRAFT_RESTOCK_PO / STOCK_OPNAME_ADJUST / INBOUND_RECEIVING),
      "unitCost": number (untuk DRAFT_RESTOCK_PO),
      "productId": "string id produk nyata dari snapshot",
      "productSku": "string SKU produk",
      "productName": "string nama produk",
      "customerId": "string id pelanggan nyata",
      "customerName": "string nama pelanggan",
      "customerPhone": "string nomor telepon",
      "supplierId": "string id pemasok nyata",
      "supplierName": "string nama pemasok",
      "transactionId": "string id faktur/PO nyata",
      "refNumber": "string nomor referensi INV-... atau PO-...",
      "dueDate": "YYYY-MM-DD",
      "paymentTerm": "LUNAS" | "TEMPO",
      "paymentMethod": "Tunai" | "Transfer Bank" | "QRIS" | "Tempo",
      "category": "string kategori",
      "note": "string catatan",
      "waMessageDraft": "string draf pesan WhatsApp sopan",
      "currentSellingPrice": number,
      "recommendedSellingPrice": number,
      "poItems": [{ "productId": "id", "sku": "SKU", "productName": "Nama", "unit": "pcs", "quantity": 10, "unitCost": 15000 }]
    }
  }
}`;
}

function sanitizeStructuredResponse(
  raw: StructuredLlmOutput,
  routeRole: UserRole
): {
  reply: string;
  analyticsCards: AiAnalyticsCard[];
  proposedAction?: UnifiedAiProposedAction;
} {
  const reply =
    typeof raw.reply === "string" && raw.reply.trim()
      ? raw.reply.trim()
      : "Permintaan telah diproses.";

  const safeAnalyticsCards: AiAnalyticsCard[] = Array.isArray(
    raw.analyticsCards
  )
    ? raw.analyticsCards
        .filter(
          (card) =>
            card &&
            typeof card.title === "string" &&
            Array.isArray(card.metrics)
        )
        .slice(0, 2)
    : [];

  const candidate = raw.proposedAction;
  if (
    !candidate ||
    typeof candidate !== "object" ||
    !VALID_ACTION_TYPES.includes(candidate.type)
  ) {
    return { reply, analyticsCards: safeAnalyticsCards };
  }

  const allowedRoles = ACTION_ALLOWED_ROLES[candidate.type];
  if (!allowedRoles.includes(routeRole)) {
    return {
      reply: `Akses ditolak oleh kebijakan RBAC server: peran ${routeRole} tidak memiliki otoritas untuk aksi ${candidate.type}.`,
      analyticsCards: [],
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
    analyticsCards: safeAnalyticsCards,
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

function createSseResponse(payload: {
  provider: string;
  reply: string;
  analyticsCards: AiAnalyticsCard[];
  proposedAction: UnifiedAiProposedAction | null;
}) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const chunks = payload.reply.match(/.{1,32}(\s|$)|\S+/g) ?? [
        payload.reply,
      ];
      for (const delta of chunks) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "text", delta })}\n\n`)
        );
        await new Promise((r) => setTimeout(r, 10));
      }

      controller.enqueue(
        encoder.encode(
          `data: ${JSON.stringify({
            type: "meta",
            mode: "LLM",
            provider: payload.provider,
            analyticsCards: payload.analyticsCards,
            proposedAction: payload.proposedAction,
          })}\n\n`
        )
      );
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
      );
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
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

    const routeRole: UserRole = normalizeUserRole(body.routeRole) ?? "STAF";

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
    const providerName = geminiKey ? "Gemini" : "OpenAI";

    if (body.stream) {
      return createSseResponse({
        provider: providerName,
        reply: sanitized.reply,
        analyticsCards: sanitized.analyticsCards,
        proposedAction: sanitized.proposedAction ?? null,
      });
    }

    return NextResponse.json({
      mode: "LLM",
      provider: providerName,
      reply: sanitized.reply,
      analyticsCards: sanitized.analyticsCards,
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