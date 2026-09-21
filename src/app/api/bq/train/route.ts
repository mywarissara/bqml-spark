import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { projectId, datasetName, clientEmail, privateKey, modelName, sql } = await req.json();

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;

    if (isSimulatedMode) {
      // Simulate 1.5s training latency
      await new Promise((resolve) => setTimeout(resolve, 1500));

      return NextResponse.json({
        success: true,
        jobId: `simulated-bqml-job-${Math.floor(Math.random() * 899999) + 100000}`,
        message: `Model '${modelName || "bqml_model"}' successfully trained in simulated mode.`,
        isSimulated: true,
      });
    }

    if (!modelName || !sql) {
      return NextResponse.json(
        { success: false, error: "Missing required modelName or sql query." },
        { status: 400 }
      );
    }

    const bq = new BigQuery({
      projectId,
      credentials: {
        client_email: clientEmail,
        private_key: privateKey.replace(/\\n/g, "\n"),
      },
    });

    // Create the query job to train the BQML model
    const [job] = await bq.createQueryJob({
      query: sql,
      location: "US", // Default location
    });

    // Wait for the query execution (model training) to complete
    await job.promise();

    // Extract actual feature columns that BigQuery trained the model with
    let trainedFeatures: string[] = [];
    const cleanDataset = datasetName.includes(".") ? datasetName.split(".").pop()! : datasetName;

    try {
      const [modelMeta] = await bq.dataset(cleanDataset).model(modelName).getMetadata();
      if (modelMeta?.featureColumns && Array.isArray(modelMeta.featureColumns)) {
        trainedFeatures = modelMeta.featureColumns.map((c: any) => c.name).filter(Boolean);
      }
    } catch (metaErr) {
      console.warn("Could not query model getMetadata after training:", metaErr);
    }

    if (trainedFeatures.length === 0) {
      try {
        const [featureRows] = await bq.query({
          query: `SELECT input FROM ML.FEATURE_INFO(MODEL \`${projectId}.${cleanDataset}.${modelName}\`)`,
        });
        trainedFeatures = (featureRows || []).map((r: any) => String(r.input || "")).filter(Boolean);
      } catch (featErr) {
        console.warn("Could not query ML.FEATURE_INFO after training:", featErr);
      }
    }

    return NextResponse.json({
      success: true,
      jobId: job.id,
      message: `Model '${modelName}' successfully trained.`,
      trainedFeatures,
      isSimulated: false,
    });
  } catch (error: any) {
    console.error("GCP BigQuery ML Training Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to train BigQuery ML model." },
      { status: 500 }
    );
  }
}
