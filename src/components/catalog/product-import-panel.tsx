"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  MAX_PRODUCT_IMPORT_BYTES,
  MAX_PRODUCT_IMPORT_ROWS,
  PRODUCT_CSV_HEADERS,
  previewProductCsv,
  type ProductCsvPreview,
} from "@/domain/catalog/csv-import";

function makeTemplateCsv(): string {
  return `${PRODUCT_CSV_HEADERS.join(",")}\r\n`;
}

export function ProductImportPanel() {
  const [preview, setPreview] = useState<ProductCsvPreview | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPreview(null);
    setMessage("");
    if (!file) return;
    if (file.size > MAX_PRODUCT_IMPORT_BYTES) {
      setMessage("CSV file 1 MB se chhoti honi chahiye. Koi data save nahi hua.");
      event.target.value = "";
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setMessage("Sirf .csv file select karein. Koi data save nahi hua.");
      event.target.value = "";
      return;
    }

    setBusy(true);
    try {
      const text = await file.text();
      setPreview(previewProductCsv(text));
      setMessage("Preview browser mein locally tayyar hua hai. Koi record upload ya save nahi hua.");
    } catch {
      setMessage("File parhi nahi ja saki. Koi data save nahi hua.");
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const blob = new Blob([makeTemplateCsv()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "shahcart-products-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const validCount = preview?.rows.filter((row) => row.valid).length ?? 0;
  const invalidCount = preview?.rows.filter((row) => !row.valid).length ?? 0;

  return (
    <Card className="border-primary/15">
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><FileSpreadsheet className="h-5 w-5" aria-hidden="true" /></span>
          <div>
            <p className="eyebrow">Future catalog workflow</p>
            <CardTitle className="mt-2 text-xl">Prepare a product CSV</CardTitle>
            <CardDescription className="mt-2 leading-6">Preview and validate genuine product rows locally before any future import. This step never writes to Supabase.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4" aria-hidden="true" /> Download empty template
          </Button>
          <label className="inline-flex cursor-pointer items-center rounded-md border border-input bg-white px-4 py-2 text-sm font-medium shadow-sm hover:bg-secondary focus-within:ring-2 focus-within:ring-ring">
            {busy ? "Reading CSV…" : "Choose CSV to preview"}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={handleFileChange} disabled={busy} aria-label="Choose product CSV for local preview" />
          </label>
        </div>

        <p className="text-xs leading-5 text-muted-foreground">Supported columns: {PRODUCT_CSV_HEADERS.join(", ")}. Required: name, SKU, price, inventory quantity. Maximum {MAX_PRODUCT_IMPORT_ROWS} rows and 1 MB. Sizes, colours, variants, categories, and binary image uploads are not supported by the current schema.</p>

        <div role="note" className="flex gap-3 rounded-xl border border-amber-300/70 bg-amber-50/70 p-4 text-sm leading-6 text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p><strong>Import is disabled.</strong> The inspected hosted public schema has no product tables, and no product-media storage setup is verified. A valid preview does not create products. Wait for approved database and storage setup before importing real catalog data.</p>
        </div>

        {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
        {preview ? (
          <section aria-label="CSV validation preview" className="space-y-3 border-t border-border pt-4">
            {preview.errors.length ? (
              <ul role="alert" className="space-y-1 text-sm text-destructive">{preview.errors.map((error) => <li key={error}>{error}</li>)}</ul>
            ) : (
              <>
                <p className="text-sm font-medium">Preview only: {validCount} valid row(s), {invalidCount} row(s) need attention. Nothing was saved.</p>
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="min-w-full text-left text-xs">
                    <thead className="bg-secondary/70 text-muted-foreground"><tr><th className="px-3 py-2">CSV row</th><th className="px-3 py-2">Product</th><th className="px-3 py-2">SKU</th><th className="px-3 py-2">Price</th><th className="px-3 py-2">Result</th></tr></thead>
                    <tbody>{preview.rows.slice(0, 10).map((row) => (
                      <tr key={row.rowNumber} className="border-t border-border align-top">
                        <td className="px-3 py-2 tabular-nums">{row.rowNumber}</td>
                        <td className="px-3 py-2">{row.product?.name ?? "—"}</td>
                        <td className="px-3 py-2">{row.product?.sku ?? "—"}</td>
                        <td className="px-3 py-2">{row.product?.price ?? "—"}</td>
                        <td className="max-w-sm px-3 py-2">{row.valid ? <span className="text-emerald-800">Valid preview</span> : <span className="text-destructive">{row.errors.join(" ")}</span>}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
                {preview.rows.length > 10 ? <p className="text-xs text-muted-foreground">Pehli 10 rows dikhai gayi hain; tamam {preview.rows.length} rows locally validate hui hain.</p> : null}
                <Button type="button" disabled aria-disabled="true">Import unavailable — database setup pending</Button>
              </>
            )}
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}
