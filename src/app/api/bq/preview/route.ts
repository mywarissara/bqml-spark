import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";
import { 
  SAMPLE_DATASETS, 
  getSampleDatasetByTable, 
  getSampleDatasetById 
} from "@/lib/sampleDatasets";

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
    const body = await req.json().catch(() => ({}));
    const { projectId, datasetName, clientEmail, privateKey, tableId } = body;

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;

    if (isSimulatedMode) {
      const match =
        getSampleDatasetByTable(tableId || "") ||
        getSampleDatasetById(tableId || "") ||
        SAMPLE_DATASETS[0];

      const mockColumns = match.columns.map((c) => ({
        name: c.name,
        type: c.type,
      }));
      const mockRows = match.generateRows(15);

      return NextResponse.json({
        success: true,
        columns: mockColumns,
        rows: mockRows,
        isSimulated: true,
      });
    }

    if (!tableId) {
      return NextResponse.json({ success: false, error: "Missing required tableId." }, { status: 400 });
    }

    const formattedPrivateKey = cleanPrivateKey(privateKey);

    // Parse project, dataset, and table from tableId
    const parts = tableId.replace(/`/g, "").split(".");
    let targetProject = projectId;
    let targetDataset = datasetName;
    let targetTable = tableId;

    if (parts.length === 3) {
      targetProject = parts[0].trim();
      targetDataset = parts[1].trim();
      targetTable = parts[2].trim();
    } else if (parts.length === 2) {
      targetDataset = parts[0].trim();
      targetTable = parts[1].trim();
    } else {
      targetTable = parts[0].trim();
    }

    const bqClient = new BigQuery({
      projectId: targetProject,
      credentials: {
        client_email: clientEmail.trim(),
        private_key: formattedPrivateKey,
      },
    });

    const table = bqClient.dataset(targetDataset).table(targetTable);
    const [metadata] = await table.getMetadata();

    const schemaFields = metadata.schema?.fields || [];
    const columns = schemaFields.map((f: any) => ({
      name: f.name,
      type: f.type,
    }));

    // Fetch up to 20 rows for preview
    const [rows] = await table.getRows({ maxResults: 20 });

    return NextResponse.json({
      success: true,
      columns,
      rows,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("GCP BigQuery Table Preview Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to preview BigQuery table." },
      { status: 500 }
    );
  }
}
