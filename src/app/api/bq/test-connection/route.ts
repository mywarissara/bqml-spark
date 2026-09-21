import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";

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
    const { projectId, datasetName, clientEmail, privateKey } = body;

    if (!projectId || !datasetName || !clientEmail || !privateKey) {
      return NextResponse.json(
        { success: false, error: "Missing required GCP credentials or configuration parameters." },
        { status: 400 }
      );
    }

    const formattedPrivateKey = cleanPrivateKey(privateKey);

    const bq = new BigQuery({
      projectId,
      credentials: {
        client_email: clientEmail.trim(),
        private_key: formattedPrivateKey,
      },
    });

    // 1. Test basic BigQuery query authentication
    try {
      await bq.query({ query: "SELECT 1" });
    } catch (authError: any) {
      console.error("GCP BigQuery Auth Failure:", authError);
      return NextResponse.json(
        { success: false, error: `Authentication Failed: ${authError.message || "Invalid Private Key or Client Email"}` },
        { status: 401 }
      );
    }

    // 2. Check if dataset exists or attempt creation
    const cleanDatasetName = datasetName.trim().replace(/^`|`$/g, "");
    const dataset = bq.dataset(cleanDatasetName);

    try {
      const [exists] = await dataset.exists();
      if (!exists) {
        try {
          await dataset.create({ location: "US" });
        } catch (createErr: any) {
          console.warn("Dataset creation warning:", createErr.message);
        }
      }
    } catch (dsErr: any) {
      console.warn("Dataset existence check warning:", dsErr.message);
    }

    return NextResponse.json({ 
      success: true,
      message: "BigQuery connection successfully verified."
    });
  } catch (error: any) {
    console.error("GCP BigQuery Connection Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to connect to BigQuery." },
      { status: 500 }
    );
  }
}
