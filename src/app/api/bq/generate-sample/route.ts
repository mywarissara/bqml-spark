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
    const { projectId, datasetName, clientEmail, privateKey, type } = await req.json();

    const isSimulatedMode = !projectId || !datasetName || !clientEmail || !privateKey;
    const sampleType = type || "churn";
    const tableName = sampleType === "house_price" 
      ? "sample_house_prices" 
      : sampleType === "anomaly" 
      ? "sample_fraud_transactions" 
      : "sample_customer_churn";

    if (isSimulatedMode) {
      await new Promise((r) => setTimeout(r, 1000));
      return NextResponse.json({
        success: true,
        tableName: `simulated_project.simulated_dataset.${tableName}`,
        message: `Sample table ${tableName} created in simulated mode.`,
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

    let structRows = "";

    if (sampleType === "churn") {
      const rows = [];
      for (let i = 0; i < 200; i++) {
        const customerId = `CUST_${1000 + i}`;
        const age = Math.floor(Math.random() * (70 - 18 + 1)) + 18;
        const tenureMonths = Math.floor(Math.random() * 60) + 1;
        const sessionsLastMonth = Math.floor(Math.random() * 50);
        const supportTickets = Math.floor(Math.random() * 8);
        const totalSpend = Math.round((tenureMonths * (50 + Math.random() * 100)) * 100) / 100;
        
        let churned = 0;
        const prob = (supportTickets * 0.12) + (sessionsLastMonth < 8 ? 0.25 : 0) + (tenureMonths < 6 ? 0.2 : 0) - (totalSpend > 2000 ? 0.15 : 0);
        if (Math.random() < Math.min(0.95, Math.max(0.05, prob))) {
          churned = 1;
        }

        rows.push({
          customer_id: customerId,
          age,
          tenure_months: tenureMonths,
          sessions_last_month: sessionsLastMonth,
          support_tickets: supportTickets,
          total_spend: totalSpend,
          churned,
        });
      }
      structRows = rows
        .map(
          (r) =>
            `STRUCT('${r.customer_id}' AS customer_id, ${r.age} AS age, ${r.tenure_months} AS tenure_months, ${r.sessions_last_month} AS sessions_last_month, ${r.support_tickets} AS support_tickets, CAST(${r.total_spend} AS FLOAT64) AS total_spend, ${r.churned} AS churned)`
        )
        .join(",\n  ");
    } else if (sampleType === "house_price") {
      const rows = [];
      for (let i = 0; i < 200; i++) {
        const houseId = `HOUSE_${100 + i}`;
        const sqft = Math.floor(Math.random() * (4500 - 800 + 1)) + 800;
        const bedrooms = Math.floor(Math.random() * 5) + 1;
        const bathrooms = Math.floor(Math.random() * 4) + 1;
        const ageYears = Math.floor(Math.random() * 50);
        const price = Math.round((sqft * 250 + bedrooms * 15000 + bathrooms * 20000 - ageYears * 1000 + (Math.random() * 50000)) * 100) / 100;

        rows.push({
          house_id: houseId,
          sqft,
          bedrooms,
          bathrooms,
          age_years: ageYears,
          price,
        });
      }
      structRows = rows
        .map(
          (r) =>
            `STRUCT('${r.house_id}' AS house_id, ${r.sqft} AS sqft, ${r.bedrooms} AS bedrooms, ${r.bathrooms} AS bathrooms, ${r.age_years} AS age_years, CAST(${r.price} AS FLOAT64) AS price)`
        )
        .join(",\n  ");
    } else if (sampleType === "anomaly") {
      const rows = [];
      for (let i = 0; i < 200; i++) {
        const transactionId = `TX_${5000 + i}`;
        const amount = Math.round((Math.random() * (5000 - 10) + 10) * 100) / 100;
        const hourOfDay = Math.floor(Math.random() * 24);
        const isInternational = Math.random() < 0.15 ? 1 : 0;
        const failedAttempts = Math.random() < 0.1 ? Math.floor(Math.random() * 4) + 1 : 0;
        const riskScore = Math.round(((amount / 5000) * 0.4 + (failedAttempts * 0.2) + (isInternational * 0.3) + Math.random() * 0.1) * 100) / 100;

        rows.push({
          transaction_id: transactionId,
          amount,
          hour_of_day: hourOfDay,
          is_international: isInternational,
          failed_attempts: failedAttempts,
          risk_score: riskScore,
        });
      }
      structRows = rows
        .map(
          (r) =>
            `STRUCT('${r.transaction_id}' AS transaction_id, CAST(${r.amount} AS FLOAT64) AS amount, ${r.hour_of_day} AS hour_of_day, ${r.is_international} AS is_international, ${r.failed_attempts} AS failed_attempts, CAST(${r.risk_score} AS FLOAT64) AS risk_score)`
        )
        .join(",\n  ");
    }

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
      message: `Table ${tableName} successfully generated and populated.`,
      isSimulated: false
    });
  } catch (error: any) {
    console.error("GCP BigQuery Data Generation Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to generate sample data." },
      { status: 500 }
    );
  }
}
