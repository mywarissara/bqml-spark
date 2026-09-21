import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

function cleanPrivateKey(key: string): string {
  if (!key) return "";
  let k = key.trim();
  if ((k.startsWith('"') && k.endsWith('"')) || (k.startsWith("'") && k.endsWith("'"))) {
    k = k.slice(1, -1);
  }
  return k.replace(/\\n/g, "\n");
}

/**
 * Robust CSV line parser that respects quoted fields and escaped quotes
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Sanitizes column names to be strictly compliant with BigQuery identifiers:
 * - Replaces commas, spaces, currency symbols, and special chars with underscores
 * - Collapses consecutive underscores
 * - Ensures valid starting character
 * - Ensures unique column names
 */
function sanitizeColumnName(name: string, index: number, seenNames: Set<string>): string {
  let clean = name.replace(/^["']+|["']+$/g, "").trim();

  // Replace invalid characters with underscore
  clean = clean.replace(/[^a-zA-Z0-9_]/g, "_");

  // Collapse consecutive underscores
  clean = clean.replace(/_+/g, "_");

  // Strip leading/trailing underscores
  clean = clean.replace(/^_+|_+$/g, "");

  // If empty or starts with number, prefix with col_
  if (!clean) {
    clean = `col_${index + 1}`;
  } else if (/^[0-9]/.test(clean)) {
    clean = `col_${clean}`;
  }

  // Enforce BigQuery max length of 300
  if (clean.length > 280) {
    clean = clean.slice(0, 280);
  }

  // Deduplicate
  let uniqueName = clean;
  let counter = 2;
  while (seenNames.has(uniqueName.toLowerCase())) {
    uniqueName = `${clean}_${counter}`;
    counter++;
  }
  seenNames.add(uniqueName.toLowerCase());

  return uniqueName;
}

/**
 * Normalizes CSV headers and reconstructs clean CSV for BigQuery loading
 */
function sanitizeCsvText(csvText: string): {
  sanitizedCsv: string;
  originalHeaders: string[];
  sanitizedHeaders: string[];
  wasModified: boolean;
} {
  const lines = csvText.split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => l.trim().length > 0);

  if (headerIdx === -1) {
    throw new Error("The uploaded CSV file is empty.");
  }

  const rawHeaderLine = lines[headerIdx];
  const originalHeaders = parseCsvLine(rawHeaderLine);
  const seen = new Set<string>();
  const sanitizedHeaders = originalHeaders.map((h, i) => sanitizeColumnName(h, i, seen));

  const wasModified = originalHeaders.some((h, i) => h !== sanitizedHeaders[i]);

  // Re-encode header row cleanly
  const remainingLines = lines.slice(headerIdx + 1);
  const sanitizedCsv = [sanitizedHeaders.join(","), ...remainingLines].join("\n");

  return {
    sanitizedCsv,
    originalHeaders,
    sanitizedHeaders,
    wasModified,
  };
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const projectId = formData.get("projectId") as string;
    const datasetName = formData.get("datasetName") as string;
    const clientEmail = formData.get("clientEmail") as string;
    const privateKey = formData.get("privateKey") as string;
    const csvFile = formData.get("file") as File;

    if (!csvFile) {
      return NextResponse.json({ success: false, error: "CSV file is required." }, { status: 400 });
    }

    const rawCsvText = await csvFile.text();

    // Sanitize headers to resolve "Field name not supported by character map" issues
    const { sanitizedCsv, sanitizedHeaders, wasModified } = sanitizeCsvText(rawCsvText);

    const sanitizedFileName = csvFile.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_]/g, "_");
    const tableName = `csv_${sanitizedFileName.toLowerCase()}_${Date.now().toString().slice(-6)}`;

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;

    if (isSimulatedMode) {
      const lines = sanitizedCsv.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
      const columns = sanitizedHeaders.map((h) => ({ name: h, type: "STRING" }));

      const mockRows = lines.slice(1, 21).map((line, idx) => {
        const values = parseCsvLine(line);
        const rowObj: Record<string, any> = {};
        sanitizedHeaders.forEach((h, i) => {
          rowObj[h] = values[i] !== undefined ? values[i] : `val_${idx}`;
        });
        return rowObj;
      });

      return NextResponse.json({
        success: true,
        tableName: `simulated_project.simulated_dataset.${tableName}`,
        columns,
        rows: mockRows,
        isSimulated: true,
        wasModified,
      });
    }

    const bq = new BigQuery({
      projectId,
      credentials: {
        client_email: clientEmail.trim(),
        private_key: cleanPrivateKey(privateKey),
      },
    });

    const cleanDatasetName = datasetName.trim().replace(/^`|`$/g, "");
    const dataset = bq.dataset(cleanDatasetName);
    const table = dataset.table(tableName);

    const tempDir = path.join(process.cwd(), "scratch");
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    const tempFilePath = path.join(tempDir, `${tableName}.csv`);
    fs.writeFileSync(tempFilePath, sanitizedCsv, "utf8");

    // Configure BigQuery Load Job with Character Map V2 and robust CSV flags
    const metadata: any = {
      sourceFormat: "CSV",
      skipLeadingRows: 1,
      autodetect: true,
      writeDisposition: "WRITE_TRUNCATE",
      columnNameCharacterMap: "V2",
      allowQuotedNewlines: true,
      allowJaggedRows: true,
      ignoreUnknownValues: true,
    };

    const [job] = await table.createLoadJob(tempFilePath, metadata);
    await job.promise();

    try {
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    } catch (err) {
      console.warn("Could not delete temp file:", err);
    }

    const fullTableName = `${projectId}.${cleanDatasetName}.${tableName}`;

    const [tableMetadata] = await table.getMetadata();
    const schemaFields = tableMetadata.schema?.fields || [];
    const columns = schemaFields.map((f: any) => ({
      name: f.name,
      type: f.type,
    }));

    const [rows] = await table.getRows({ maxResults: 20 });

    return NextResponse.json({
      success: true,
      tableName: fullTableName,
      columns,
      rows,
      isSimulated: false,
      wasModified,
    });
  } catch (error: any) {
    console.error("GCP BigQuery CSV Load Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load CSV file into BigQuery." },
      { status: 500 }
    );
  }
}
