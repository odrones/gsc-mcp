import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { google } from "googleapis";
import { z } from "zod";
import { getAuthClient } from "./auth.js";

const server = new McpServer({
  name: "gsc-mcp",
  version: "1.0.0",
});

// ─────────────────────────────────────────────────────────────────────────────
// 1. Listar sites / propriedades
// ─────────────────────────────────────────────────────────────────────────────
server.tool(
  "list_sites",
  "Lista todos os sites e propriedades verificadas no Google Search Console da conta autenticada.",
  {},
  async () => {
    const auth = getAuthClient();
    const webmasters = google.webmasters({ version: "v3", auth });

    const res = await webmasters.sites.list();
    const sites = res.data.siteEntry ?? [];

    if (sites.length === 0) {
      return {
        content: [{ type: "text", text: "Nenhum site encontrado na conta." }],
      };
    }

    const lines = sites.map((s) => `• ${s.siteUrl}  [permissão: ${s.permissionLevel}]`);

    return {
      content: [
        {
          type: "text",
          text: `${sites.length} site(s) encontrado(s):\n\n${lines.join("\n")}`,
        },
      ],
    };
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// 2. Buscar performance (Search Analytics)
// ─────────────────────────────────────────────────────────────────────────────
const VALID_DIMENSIONS = [
  "date",
  "query",
  "page",
  "country",
  "device",
  "searchAppearance",
] as const;

server.tool(
  "get_performance",
  "Busca dados de performance do Search Console (clicks, impressions, CTR, posição média) com suporte a dimensões e filtros.",
  {
    siteUrl: z
      .string()
      .describe('URL da propriedade, ex: "https://example.com/" ou "sc-domain:example.com"'),
    startDate: z.string().describe("Data de início no formato YYYY-MM-DD"),
    endDate: z.string().describe("Data de fim no formato YYYY-MM-DD"),
    dimensions: z
      .array(z.enum(VALID_DIMENSIONS))
      .optional()
      .describe(
        'Dimensões para agrupar. Padrão: ["query"]. Opções: date, query, page, country, device, searchAppearance',
      ),
    rowLimit: z
      .number()
      .int()
      .min(1)
      .max(25000)
      .optional()
      .describe("Número máximo de linhas a retornar (1–25000). Padrão: 100"),
    startRow: z.number().int().min(0).optional().describe("Offset para paginação. Padrão: 0"),
  },
  async ({ siteUrl, startDate, endDate, dimensions, rowLimit, startRow }) => {
    const auth = getAuthClient();
    const webmasters = google.webmasters({ version: "v3", auth });

    const res = await webmasters.searchanalytics.query({
      siteUrl,
      requestBody: {
        startDate,
        endDate,
        dimensions: dimensions ?? ["query"],
        rowLimit: rowLimit ?? 100,
        startRow: startRow ?? 0,
      },
    });

    const rows = res.data.rows ?? [];

    if (rows.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `Nenhum dado encontrado para ${siteUrl} no período ${startDate} → ${endDate}.`,
          },
        ],
      };
    }

    const usedDimensions = dimensions ?? ["query"];
    const header = [...usedDimensions, "clicks", "impressions", "ctr", "position"].join("\t");

    const dataRows = rows.map((row) => {
      const keys = (row.keys ?? []).join("\t");
      const clicks = row.clicks ?? 0;
      const impressions = row.impressions ?? 0;
      const ctr = ((row.ctr ?? 0) * 100).toFixed(2) + "%";
      const position = (row.position ?? 0).toFixed(1);
      return `${keys}\t${clicks}\t${impressions}\t${ctr}\t${position}`;
    });

    const summary = `${rows.length} linha(s) | período: ${startDate} → ${endDate} | propriedade: ${siteUrl}`;

    return {
      content: [
        {
          type: "text",
          text: `${summary}\n\n${header}\n${dataRows.join("\n")}`,
        },
      ],
    };
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// 3. Inspecionar URL (URL Inspection API)
// ─────────────────────────────────────────────────────────────────────────────
server.tool(
  "inspect_url",
  "Inspeciona uma URL no Google Search Console: cobertura de índice, canonicals, status de rastreamento e AMP.",
  {
    siteUrl: z
      .string()
      .describe('Propriedade no GSC, ex: "https://example.com/" ou "sc-domain:example.com"'),
    inspectionUrl: z
      .string()
      .url()
      .describe("URL exata a inspecionar (deve pertencer à propriedade)"),
  },
  async ({ siteUrl, inspectionUrl }) => {
    const auth = getAuthClient();
    const searchconsole = google.searchconsole({ version: "v1", auth });

    const res = await searchconsole.urlInspection.index.inspect({
      requestBody: {
        siteUrl,
        inspectionUrl,
      },
    });

    const result = res.data.inspectionResult;
    if (!result) {
      return {
        content: [{ type: "text", text: "Sem resultado de inspeção." }],
      };
    }

    const index = result.indexStatusResult;
    const lines: string[] = [
      `URL inspecionada: ${inspectionUrl}`,
      "",
      "── Cobertura de Índice ──────────────────────────",
      `  Veredicto: ${index?.verdict ?? "—"}`,
      `  Cobertura: ${index?.coverageState ?? "—"}`,
      `  Rastreável: ${index?.robotsTxtState ?? "—"}`,
      `  Indexável: ${index?.indexingState ?? "—"}`,
      `  Último rastreamento: ${index?.lastCrawlTime ?? "—"}`,
      `  URL canônica (Google): ${index?.googleCanonical ?? "—"}`,
      `  URL canônica (usuário): ${index?.userCanonical ?? "—"}`,
    ];

    if (result.ampResult) {
      const amp = result.ampResult;
      lines.push(
        "",
        "── AMP ──────────────────────────────────────────",
        `  Veredicto: ${amp.verdict ?? "—"}`,
        `  URL: ${amp.ampUrl ?? "—"}`,
      );
    }

    if (result.mobileUsabilityResult) {
      const mob = result.mobileUsabilityResult;
      lines.push(
        "",
        "── Usabilidade Mobile ───────────────────────────",
        `  Veredicto: ${mob.verdict ?? "—"}`,
      );
      if (mob.issues && mob.issues.length > 0) {
        mob.issues.forEach((issue) => lines.push(`  • ${issue.issueType}: ${issue.message}`));
      }
    }

    return {
      content: [{ type: "text", text: lines.join("\n") }],
    };
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// 4. Listar sitemaps
// ─────────────────────────────────────────────────────────────────────────────
server.tool(
  "list_sitemaps",
  "Lista todos os sitemaps enviados para uma propriedade no Google Search Console.",
  {
    siteUrl: z.string().describe('URL da propriedade, ex: "https://example.com/"'),
    sitemapIndex: z.string().optional().describe("Filtrar por sitemap index específico (opcional)"),
  },
  async ({ siteUrl, sitemapIndex }) => {
    const auth = getAuthClient();
    const webmasters = google.webmasters({ version: "v3", auth });

    const res = await webmasters.sitemaps.list({
      siteUrl,
      sitemapIndex,
    });

    const sitemaps = res.data.sitemap ?? [];

    if (sitemaps.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `Nenhum sitemap encontrado para ${siteUrl}.`,
          },
        ],
      };
    }

    const lines = sitemaps.map((s) => {
      const errors = s.errors ?? "0";
      const warnings = s.warnings ?? "0";
      const lastDownloaded = s.lastDownloaded ?? "—";
      const isPending = s.isPending ? " [pendente]" : "";
      const isSitemapsIndex = s.isSitemapsIndex ? " [índice]" : "";
      return (
        `• ${s.path}${isSitemapsIndex}${isPending}\n` +
        `    Erros: ${errors} | Avisos: ${warnings} | Último download: ${lastDownloaded}`
      );
    });

    return {
      content: [
        {
          type: "text",
          text: `${sitemaps.length} sitemap(s) em ${siteUrl}:\n\n${lines.join("\n\n")}`,
        },
      ],
    };
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// 5. Submeter sitemap
// ─────────────────────────────────────────────────────────────────────────────
server.tool(
  "submit_sitemap",
  "Envia ou atualiza um sitemap no Google Search Console para uma propriedade.",
  {
    siteUrl: z.string().describe('URL da propriedade, ex: "https://example.com/"'),
    feedpath: z
      .string()
      .url()
      .describe('URL completa do sitemap, ex: "https://example.com/sitemap.xml"'),
  },
  async ({ siteUrl, feedpath }) => {
    const auth = getAuthClient();
    const webmasters = google.webmasters({ version: "v3", auth });

    await webmasters.sitemaps.submit({ siteUrl, feedpath });

    return {
      content: [
        {
          type: "text",
          text: `✓ Sitemap enviado com sucesso!\n  Propriedade: ${siteUrl}\n  Sitemap: ${feedpath}`,
        },
      ],
    };
  },
);

// ─────────────────────────────────────────────────────────────────────────────
// Inicialização
// ─────────────────────────────────────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("GSC MCP server iniciado (stdio)");
}

main().catch((err) => {
  console.error("Erro fatal:", err);
  process.exit(1);
});
