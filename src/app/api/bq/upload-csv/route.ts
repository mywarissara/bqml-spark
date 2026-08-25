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

    const csvText = await csvFile.text();
    const sanitizedFileName = csvFile.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_]/g, "_");
    const tableName = `csv_${sanitizedFileName.toLowerCase()}_${Date.now().toString().slice(-6)}`;

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;

    if (isSimulatedMode) {
      // Parse local CSV text headers and preview rows
      const lines = csvText.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      const headers = lines[0] ? lines[0].split(",").map(h => h.trim().replace(/^["']|["']$/g, "")) : ["col1", "col2"];
      const columns = headers.map(h => ({ name: h, type: "STRING" }));

      const mockRows = lines.slice(1, 21).map((line, idx) => {
        const values = line.split(",").map(v => v.trim().replace(/^["']|["']$/g, ""));
        const rowObj: Record<string, any> = {};
        headers.forEach((h, i) => {
          rowObj[h] = values[i] !== undefined ? values[i] : `val_${idx}`;
        });
        return rowObj;
      });

      return NextResponse.json({
        success: true,
        tableName: `simulated_project.simulated_dataset.${tableName}`,
        columns,
        rows: mockRows,
        isSimulated: true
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
    fs.writeFileSync(tempFilePath, csvText);

    const metadata = {
      sourceFormat: "CSV",
      skipLeadingRows: 1,
      autodetect: true,
      writeDisposition: "WRITE_TRUNCATE",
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
      isSimulated: false
    });
  } catch (error: any) {
    console.error("GCP BigQuery CSV Load Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load CSV file into BigQuery." },
      { status: 500 }
    );
  }
}
