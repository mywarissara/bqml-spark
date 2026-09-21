import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";
import { 
  SAMPLE_DATASETS, 
  getSampleDatasetById, 
  formatBigQueryStructRows 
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
    const { projectId, datasetName, clientEmail, privateKey, type } = body;

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;
    const datasetDef = getSampleDatasetById(type) || SAMPLE_DATASETS[0];
    const tableName = datasetDef.tableName;

    if (isSimulatedMode) {
      await new Promise((r) => setTimeout(r, 600));
      return NextResponse.json({
        success: true,
        tableName: `simulated_project.simulated_dataset.${tableName}`,
        datasetId: datasetDef.id,
        message: `Sample table ${tableName} created in simulated mode.`,
        isSimulated: true,
      });
    }

    const bq = new BigQuery({
      projectId,
      credentials: {
        client_email: clientEmail.trim(),
        private_key: cleanPrivateKey(privateKey),
      },
    });

    const rows = datasetDef.generateRows(200);
    const structRows = formatBigQueryStructRows(rows, datasetDef.columns);

    const cleanDatasetName = datasetName.trim().replace(/^`|`$/g, "");
    const fullTableName = `${projectId}.${cleanDatasetName}.${tableName}`;

    const sqlQuery = `CREATE OR REPLACE TABLE \`${fullTableName}\` AS
SELECT * FROM UNNEST([
  ${structRows}
]);`;

    const [job] = await bq.createQueryJob({ query: sqlQuery });
    await job.getQueryResults();

    return NextResponse.json({
      success: true,
      tableName: fullTableName,
      datasetId: datasetDef.id,
      message: `Table ${tableName} successfully generated and populated with 200 industry sample records.`,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("GCP BigQuery Data Generation Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate sample data." },
      { status: 500 }
    );
  }
}
