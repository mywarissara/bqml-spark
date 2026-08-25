import { BigQuery } from "@google-cloud/bigquery";
import { NextResponse } from "next/server";
import { rooms } from "@/lib/rooms";

// Helper row generators
function generateCustomerSegmentation(count: number, offset: number) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const custId = `CUST_${offset + i}`;
    const segment = i % 3; // 0: VIP, 1: Bargain Hunter, 2: Inactive
    let recencyDays, frequencyOrders, monetarySpend, discountUsagePct, avgBasketSize;
    if (segment === 0) {
      recencyDays = Math.floor(Math.random() * 5) + 1;
      frequencyOrders = Math.floor(Math.random() * 25) + 12;
      monetarySpend = Math.round((frequencyOrders * (85 + Math.random() * 45)) * 100) / 100;
      discountUsagePct = Math.round((Math.random() * 0.12) * 100) / 100;
      avgBasketSize = Math.round((4.2 + Math.random() * 3.8) * 100) / 100;
    } else if (segment === 1) {
      recencyDays = Math.floor(Math.random() * 25) + 6;
      frequencyOrders = Math.floor(Math.random() * 7) + 3;
      monetarySpend = Math.round((frequencyOrders * (28 + Math.random() * 22)) * 100) / 100;
      discountUsagePct = Math.round((0.35 + Math.random() * 0.4) * 100) / 100;
      avgBasketSize = Math.round((1.8 + Math.random() * 1.8) * 100) / 100;
    } else {
      recencyDays = Math.floor(Math.random() * 170) + 35;
      frequencyOrders = Math.floor(Math.random() * 2) + 1;
      monetarySpend = Math.round((frequencyOrders * (14 + Math.random() * 16)) * 100) / 100;
      discountUsagePct = Math.round((Math.random() * 0.25) * 100) / 100;
      avgBasketSize = Math.round((1.1 + Math.random() * 1.2) * 100) / 100;
    }
    rows.push({
      customer_id: custId,
      recency_days: recencyDays,
      frequency_orders: frequencyOrders,
      monetary_spend: monetarySpend,
      discount_usage_pct: discountUsagePct,
      avg_basket_size: avgBasketSize,
    });
  }
  return rows;
}

function generateProductDemand(count: number, offset: number) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const storeId = `STORE_${101 + (i % 4)}`;
    const productId = `PROD_${201 + (i % 8)}`;
    const dayOfWeek = (i % 7) + 1;
    const isHoliday = (dayOfWeek === 6 || dayOfWeek === 7 || Math.random() > 0.88) ? 1 : 0;
    const price = Math.round((6.5 + Math.random() * 40) * 100) / 100;
    const promoActive = Math.random() > 0.7 ? 1 : 0;
    
    const noise = (Math.random() - 0.5) * 12;
    const unitsSold = Math.max(0, Math.round(115 - price * 2.0 + promoActive * 22 + isHoliday * 30 + noise));
    rows.push({
      store_id: storeId,
      product_id: productId,
      day_of_week: dayOfWeek,
      is_holiday: isHoliday,
      price,
      promo_active: promoActive,
      units_sold: unitsSold,
    });
  }
  return rows;
}

function generateForecasting(count: number, isEval: boolean) {
  const rows = [];
  const startOffset = isEval ? 90 : 0;
  const baseDate = new Date();
  baseDate.setDate(baseDate.getDate() - 90);
  
  for (let i = 0; i < count; i++) {
    const targetDate = new Date(baseDate.getTime());
    targetDate.setDate(baseDate.getDate() + startOffset + i);
    const dateStr = targetDate.toISOString().slice(0, 10) + " 00:00:00 UTC";
    
    const trend = (startOffset + i) * 0.45;
    const day = targetDate.getDay();
    const seasonality = (day === 5 || day === 6) ? 35 : -15;
    const noise = (Math.random() - 0.5) * 10;
    const unitsSold = Math.max(0, Math.round(120 + trend + seasonality + noise));
    rows.push({
      timestamp: dateStr,
      units_sold: unitsSold
    });
  }
  return rows;
}

function generateFraud(count: number, offset: number) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const txId = `TX_${offset + i}`;
    const isFraud = Math.random() < 0.09 ? 1 : 0;
    let amount, distanceFromHome, onlineOrder, deviceRiskScore;
    if (isFraud) {
      amount = Math.round((350 + Math.random() * 7500) * 100) / 100;
      distanceFromHome = Math.round((95 + Math.random() * 1400) * 100) / 100;
      onlineOrder = 1;
      deviceRiskScore = Math.round((0.72 + Math.random() * 0.28) * 100) / 100;
    } else {
      amount = Math.round((3 + Math.random() * 175) * 100) / 100;
      distanceFromHome = Math.round((0.2 + Math.random() * 40) * 100) / 100;
      onlineOrder = Math.random() > 0.35 ? 1 : 0;
      deviceRiskScore = Math.round((Math.random() * 0.38) * 100) / 100;
    }
    rows.push({
      transaction_id: txId,
      amount,
      distance_from_home: distanceFromHome,
      online_order: onlineOrder,
      device_risk_score: deviceRiskScore,
      is_fraud: isFraud,
    });
  }
  return rows;
}

function generateLoanRisk(count: number, offset: number) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const loanId = `LOAN_${offset + i}`;
    const applicantAge = Math.floor(Math.random() * (62 - 22 + 1)) + 22;
    const annualIncome = Math.round((32000 + Math.random() * 165000) * 100) / 100;
    const creditScore = Math.floor(Math.random() * (850 - 520 + 1)) + 520;
    const debtToIncomeRatio = Math.round((0.18 + Math.random() * 0.55) * 100) / 100;
    const loanAmount = Math.round(((annualIncome * (0.25 + Math.random() * 0.35))) * 100) / 100;
    
    let isHighRisk = 0;
    const riskFactor = (creditScore < 590 ? 0.65 : 0) + (debtToIncomeRatio > 0.48 ? 0.4 : 0) + (loanAmount > 130000 && annualIncome < 50000 ? 0.3 : 0);
    if (Math.random() < Math.min(0.95, Math.max(0.05, riskFactor))) {
      isHighRisk = 1;
    }
    rows.push({
      loan_id: loanId,
      applicant_age: applicantAge,
      annual_income: annualIncome,
      credit_score: creditScore,
      debt_to_income_ratio: debtToIncomeRatio,
      loan_amount: loanAmount,
      is_high_risk: isHighRisk,
    });
  }
  return rows;
}

function generateLtv(count: number, offset: number) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const userId = `USER_${offset + i}`;
    const monthsActive = Math.floor(Math.random() * 45) + 2;
    const totalPurchases = Math.floor(monthsActive * (0.9 + Math.random() * 2.8));
    const refundCount = Math.random() > 0.82 ? Math.floor(Math.random() * 3) + 1 : 0;
    const averageSessionDuration = Math.round((3.0 + Math.random() * 22) * 10) / 10;
    
    const noise = (Math.random() - 0.5) * 85;
    const ltvValue = Math.round(Math.max(0, totalPurchases * 52 - refundCount * 28 + monthsActive * 7.5 + averageSessionDuration * 1.8 + noise));
    rows.push({
      user_id: userId,
      months_active: monthsActive,
      total_purchases: totalPurchases,
      refund_count: refundCount,
      average_session_duration: averageSessionDuration,
      ltv_value: ltvValue,
    });
  }
  return rows;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const useCase = body.useCase;
    const industry = body.industry || "General";
    const type = body.type || "Classification";

    const reqProjectId = body.projectId || process.env.GCP_PROJECT_ID || process.env.NEXT_PUBLIC_GCP_PROJECT_ID;
    const reqDatasetName = body.datasetName || process.env.GCP_DATASET_NAME || process.env.NEXT_PUBLIC_GCP_DATASET_NAME || "bqml_playground";
    const reqClientEmail = body.clientEmail || process.env.GCP_CLIENT_EMAIL || process.env.NEXT_PUBLIC_GCP_CLIENT_EMAIL;
    const reqPrivateKey = body.privateKey || process.env.GCP_PRIVATE_KEY || process.env.NEXT_PUBLIC_GCP_PRIVATE_KEY;

    if (!useCase) {
      return NextResponse.json(
        { success: false, error: "Missing required parameter: useCase" },
        { status: 400 }
      );
    }

    const accessId = `HACK-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const hasCredentials = reqProjectId && reqDatasetName && reqClientEmail && reqPrivateKey;

    if (!hasCredentials) {
      // Create room in Simulated Mode
      rooms[accessId] = {
        accessId,
        projectId: reqProjectId || "simulated-gcp-project",
        datasetName: reqDatasetName || "simulated_dataset",
        clientEmail: reqClientEmail || "simulated-account@gserviceaccount.com",
        privateKey: reqPrivateKey || "simulated-key",
        useCase,
        trainingTable: `simulated-gcp-project.simulated_dataset.hackathon_${useCase}_training`,
        evaluationTable: `simulated-gcp-project.simulated_dataset.hackathon_${useCase}_evaluation`,
        industry,
        type,
      };

      return NextResponse.json({
        success: true,
        accessId,
        room: rooms[accessId],
        isSimulated: true,
        message: `Simulated Hackathon Room ${accessId} successfully created.`,
      });
    }

    const cleanDatasetName = reqDatasetName.includes(".") ? reqDatasetName.split(".").pop()! : reqDatasetName;

    const bq = new BigQuery({
      projectId: reqProjectId,
      credentials: {
        client_email: reqClientEmail,
        private_key: reqPrivateKey.replace(/\\n/g, "\n"),
      },
    });

    let trainRows: any[] = [];
    let evalRows: any[] = [];
    let sqlMapString = "";
    let trainingTableName = `hackathon_${useCase}_training`;
    let evaluationTableName = `hackathon_${useCase}_evaluation`;

    if (useCase === "customer_segmentation") {
      trainRows = generateCustomerSegmentation(200, 1000);
      evalRows = generateCustomerSegmentation(50, 1200);
      sqlMapString = trainRows
        .map(
          (r) =>
            `STRUCT('${r.customer_id}' AS customer_id, ${r.recency_days} AS recency_days, ${r.frequency_orders} AS frequency_orders, CAST(${r.monetary_spend} AS FLOAT64) AS monetary_spend, CAST(${r.discount_usage_pct} AS FLOAT64) AS discount_usage_pct, CAST(${r.avg_basket_size} AS FLOAT64) AS avg_basket_size)`
        )
        .join(",\n  ");
    } else if (useCase === "product_demand") {
      trainRows = generateProductDemand(200, 1000);
      evalRows = generateProductDemand(50, 1200);
      sqlMapString = trainRows
        .map(
          (r) =>
            `STRUCT('${r.store_id}' AS store_id, '${r.product_id}' AS product_id, ${r.day_of_week} AS day_of_week, ${r.is_holiday} AS is_holiday, CAST(${r.price} AS FLOAT64) AS price, ${r.promo_active} AS promo_active, CAST(${r.units_sold} AS FLOAT64) AS units_sold)`
        )
        .join(",\n  ");
    } else if (useCase === "fraud_detection") {
      trainRows = generateFraud(200, 1000);
      evalRows = generateFraud(50, 1200);
      sqlMapString = trainRows
        .map(
          (r) =>
            `STRUCT('${r.transaction_id}' AS transaction_id, CAST(${r.amount} AS FLOAT64) AS amount, CAST(${r.distance_from_home} AS FLOAT64) AS distance_from_home, ${r.online_order} AS online_order, CAST(${r.device_risk_score} AS FLOAT64) AS device_risk_score, ${r.is_fraud} AS is_fraud)`
        )
        .join(",\n  ");
    } else if (useCase === "loan_risk") {
      trainRows = generateLoanRisk(200, 1000);
      evalRows = generateLoanRisk(50, 1200);
      sqlMapString = trainRows
        .map(
          (r) =>
            `STRUCT('${r.loan_id}' AS loan_id, ${r.applicant_age} AS applicant_age, CAST(${r.annual_income} AS FLOAT64) AS annual_income, ${r.credit_score} AS credit_score, CAST(${r.debt_to_income_ratio} AS FLOAT64) AS debt_to_income_ratio, CAST(${r.loan_amount} AS FLOAT64) AS loan_amount, ${r.is_high_risk} AS is_high_risk)`
        )
        .join(",\n  ");
    } else if (useCase === "customer_ltv") {
      trainRows = generateLtv(200, 1000);
      evalRows = generateLtv(50, 1200);
      sqlMapString = trainRows
        .map(
          (r) =>
            `STRUCT('${r.user_id}' AS user_id, ${r.months_active} AS months_active, ${r.total_purchases} AS total_purchases, ${r.refund_count} AS refund_count, CAST(${r.average_session_duration} AS FLOAT64) AS average_session_duration, CAST(${r.ltv_value} AS FLOAT64) AS ltv_value)`
        )
        .join(",\n  ");
    } else if (useCase === "retail_forecasting") {
      trainRows = generateForecasting(90, false);
      evalRows = generateForecasting(30, true);
      sqlMapString = trainRows
        .map(
          (r) =>
            `STRUCT(CAST('${r.timestamp}' AS TIMESTAMP) AS timestamp, CAST(${r.units_sold} AS FLOAT64) AS units_sold)`
        )
        .join(",\n  ");
    }

    let evalSqlMapString = "";
    if (useCase === "customer_segmentation") {
      evalSqlMapString = evalRows
        .map(
          (r) =>
            `STRUCT('${r.customer_id}' AS customer_id, ${r.recency_days} AS recency_days, ${r.frequency_orders} AS frequency_orders, CAST(${r.monetary_spend} AS FLOAT64) AS monetary_spend, CAST(${r.discount_usage_pct} AS FLOAT64) AS discount_usage_pct, CAST(${r.avg_basket_size} AS FLOAT64) AS avg_basket_size)`
        )
        .join(",\n  ");
    } else if (useCase === "product_demand") {
      evalSqlMapString = evalRows
        .map(
          (r) =>
            `STRUCT('${r.store_id}' AS store_id, '${r.product_id}' AS product_id, ${r.day_of_week} AS day_of_week, ${r.is_holiday} AS is_holiday, CAST(${r.price} AS FLOAT64) AS price, ${r.promo_active} AS promo_active, CAST(${r.units_sold} AS FLOAT64) AS units_sold)`
        )
        .join(",\n  ");
    } else if (useCase === "fraud_detection") {
      evalSqlMapString = evalRows
        .map(
          (r) =>
            `STRUCT('${r.transaction_id}' AS transaction_id, CAST(${r.amount} AS FLOAT64) AS amount, CAST(${r.distance_from_home} AS FLOAT64) AS distance_from_home, ${r.online_order} AS online_order, CAST(${r.device_risk_score} AS FLOAT64) AS device_risk_score, ${r.is_fraud} AS is_fraud)`
        )
        .join(",\n  ");
    } else if (useCase === "loan_risk") {
      evalSqlMapString = evalRows
        .map(
          (r) =>
            `STRUCT('${r.loan_id}' AS loan_id, ${r.applicant_age} AS applicant_age, CAST(${r.annual_income} AS FLOAT64) AS annual_income, ${r.credit_score} AS credit_score, CAST(${r.debt_to_income_ratio} AS FLOAT64) AS debt_to_income_ratio, CAST(${r.loan_amount} AS FLOAT64) AS loan_amount, ${r.is_high_risk} AS is_high_risk)`
        )
        .join(",\n  ");
    } else if (useCase === "customer_ltv") {
      evalSqlMapString = evalRows
        .map(
          (r) =>
            `STRUCT('${r.user_id}' AS user_id, ${r.months_active} AS months_active, ${r.total_purchases} AS total_purchases, ${r.refund_count} AS refund_count, CAST(${r.average_session_duration} AS FLOAT64) AS average_session_duration, CAST(${r.ltv_value} AS FLOAT64) AS ltv_value)`
        )
        .join(",\n  ");
    } else if (useCase === "retail_forecasting") {
      evalSqlMapString = evalRows
        .map(
          (r) =>
            `STRUCT(CAST('${r.timestamp}' AS TIMESTAMP) AS timestamp, CAST(${r.units_sold} AS FLOAT64) AS units_sold)`
        )
        .join(",\n  ");
    }

    const trainingFQN = `${reqProjectId}.${cleanDatasetName}.${trainingTableName}`;
    const evaluationFQN = `${reqProjectId}.${cleanDatasetName}.${evaluationTableName}`;

    // Create Training Table
    const [trainJob] = await bq.createQueryJob({ query: `CREATE OR REPLACE TABLE \`${trainingFQN}\` AS SELECT * FROM UNNEST([\n  ${sqlMapString}\n]);` });
    await trainJob.promise();

    // Create Evaluation Table
    const [evalJob] = await bq.createQueryJob({ query: `CREATE OR REPLACE TABLE \`${evaluationFQN}\` AS SELECT * FROM UNNEST([\n  ${evalSqlMapString}\n]);` });
    await evalJob.promise();

    // Save configuration in the global room store
    rooms[accessId] = {
      accessId,
      projectId: reqProjectId,
      datasetName: cleanDatasetName,
      clientEmail: reqClientEmail,
      privateKey: reqPrivateKey,
      useCase,
      trainingTable: trainingFQN,
      evaluationTable: evaluationFQN,
      industry,
      type,
    };

    // Store room in BigQuery history log table!
    try {
      const historyTableFQN = `${reqProjectId}.${cleanDatasetName}.hackathon_rooms_history`;
      
      const createHistoryTableSql = `CREATE TABLE IF NOT EXISTS \`${historyTableFQN}\` (
        access_id STRING,
        creator_email STRING,
        use_case STRING,
        industry STRING,
        created_at TIMESTAMP
      );`;
      const [histTableJob] = await bq.createQueryJob({ query: createHistoryTableSql });
      await histTableJob.promise();

      const insertHistorySql = `INSERT INTO \`${historyTableFQN}\` (access_id, creator_email, use_case, industry, created_at)
      VALUES ('${accessId}', '${reqClientEmail || "creator@google.com"}', '${useCase}', '${industry}', CURRENT_TIMESTAMP());`;
      const [insertJob] = await bq.createQueryJob({ query: insertHistorySql });
      await insertJob.promise();
    } catch (histError) {
      console.warn("Could not log room history to BigQuery table:", histError);
    }

    return NextResponse.json({
      success: true,
      accessId,
      room: rooms[accessId],
      isSimulated: false,
      message: `Hackathon Room ${accessId} successfully created.`,
    });
  } catch (error: any) {
    console.error("GCP BigQuery Hackathon Room Creation Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create hackathon room and tables." },
      { status: 500 }
    );
  }
}
