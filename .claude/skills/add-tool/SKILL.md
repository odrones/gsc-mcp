---
name: add-tool
description: Step-by-step guide for adding a new GSC API tool to the MCP server. Invoke when the user wants to expose a new Google Search Console endpoint as an MCP tool.
---

Follow these steps to add a new tool to `src/index.ts`:

1. **Identify the GSC API endpoint** — check which Google API client to use:
   - `google.webmasters({ version: 'v3', auth })` — Search Analytics, Sites, Sitemaps
   - `google.searchconsole({ version: 'v1', auth })` — URL Inspection

2. **Define the tool** using the pattern already in the file:
   ```ts
   server.tool(
     "tool_name",
     "Descrição em português do que a ferramenta faz.",
     {
       // Zod schema for each parameter, with .describe() in Portuguese
       siteUrl: z.string().describe('URL da propriedade, ex: "https://example.com/"'),
     },
     async ({ siteUrl }) => {
       const auth = getAuthClient();
       const client = google.webmasters({ version: "v3", auth });
       // ... call API
       return { content: [{ type: "text", text: "..." }] };
     }
   );
   ```

3. **Add a Unicode section divider** before the tool, following the existing style:
   ```ts
   // ─────────────────────────────────────────────────────────────────────────────
   // N. Nome da ferramenta
   // ─────────────────────────────────────────────────────────────────────────────
   ```

4. **Handle empty results** — always return a Portuguese message when the API returns no data.

5. **Run `/verify`** after adding the tool to confirm TypeScript compiles cleanly.

6. **Document in README.md** — add the tool to the features table and update examples if needed.
