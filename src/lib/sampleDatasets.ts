export interface DatasetColumn {
  name: string;
  type: "STRING" | "INT64" | "FLOAT64";
  description: string;
}

export interface SampleDatasetDefinition {
  id: string;
  industryId: "financial" | "retail" | "media" | "healthcare" | "manufacturing";
  industryName: string;
  name: string;
  desc: string;
  tableName: string;
  task: "Classification" | "Regression" | "Clustering";
  modelType: "LOGISTIC_REG" | "LINEAR_REG" | "KMEANS" | "BOOSTED_TREE_CLASSIFIER" | "BOOSTED_TREE_REGRESSOR";
  targetLabel: string;
  idColumn: string;
  columns: DatasetColumn[];
  generateRows: (count?: number) => Record<string, any>[];
}

export interface IndustryCategory {
  id: "financial" | "retail" | "media" | "healthcare" | "manufacturing";
  name: string;
  tagline: string;
  icon: string;
}

export const INDUSTRIES: IndustryCategory[] = [
  {
    id: "financial",
    name: "Financial and Banking",
    tagline: "Risk management, algorithmic trading & customer lifetime value",
    icon: "Landmark",
  },
  {
    id: "retail",
    name: "Retail & E-Commerce",
    tagline: "Demand forecasting, customer churn & market basket analysis",
    icon: "ShoppingBag",
  },
  {
    id: "media",
    name: "Media and Entertainment",
    tagline: "Viewer engagement, churn risk & personalized taste segmentation",
    icon: "Film",
  },
  {
    id: "healthcare",
    name: "Healthcare & Life Sciences",
    tagline: "Readmission prevention, patient length of stay & wellness clustering",
    icon: "Activity",
  },
  {
    id: "manufacturing",
    name: "Manufacturing & Industry 4.0",
    tagline: "Predictive maintenance, defect reduction & IoT telemetry analysis",
    icon: "Factory",
  },
];

export const SAMPLE_DATASETS: SampleDatasetDefinition[] = [
  // ==========================================
  // 1. FINANCIAL AND BANKING
  // ==========================================
  {
    id: "equity_price",
    industryId: "financial",
    industryName: "Financial and Banking",
    name: "Equity Price Forecasting",
    desc: "Predict daily closing stock prices based on market volume, sentiment, and technical indicators.",
    tableName: "sample_equity_price",
    task: "Regression",
    modelType: "LINEAR_REG",
    targetLabel: "closing_price",
    idColumn: "ticker_id",
    columns: [
      { name: "ticker_id", type: "STRING", description: "Symbol and trading date identifier" },
      { name: "pe_ratio", type: "FLOAT64", description: "Price-to-earnings ratio" },
      { name: "volume_millions", type: "FLOAT64", description: "Trading volume in millions" },
      { name: "volatility_index", type: "FLOAT64", description: "Market volatility indicator (VIX equivalent)" },
      { name: "sentiment_score", type: "FLOAT64", description: "Financial news and social sentiment (-1.0 to 1.0)" },
      { name: "moving_avg_50d", type: "FLOAT64", description: "50-day exponential moving average" },
      { name: "closing_price", type: "FLOAT64", description: "Target: End-of-day equity closing price in USD" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const pe = Math.round((12 + Math.random() * 28) * 10) / 10;
        const vol = Math.round((0.5 + Math.random() * 9.5) * 100) / 100;
        const vix = Math.round((12 + Math.random() * 25) * 10) / 10;
        const sentiment = Math.round((Math.random() * 2 - 1) * 100) / 100;
        const ma50 = Math.round((80 + Math.random() * 220) * 100) / 100;
        const noise = (Math.random() - 0.5) * 8;
        const close = Math.round((ma50 * 0.85 + pe * 2.2 + sentiment * 12 - vix * 0.5 + noise) * 100) / 100;

        rows.push({
          ticker_id: `EQ_${1000 + i}`,
          pe_ratio: pe,
          volume_millions: vol,
          volatility_index: vix,
          sentiment_score: sentiment,
          moving_avg_50d: ma50,
          closing_price: Math.max(15, close),
        });
      }
      return rows;
    },
  },
  {
    id: "fraud_detection",
    industryId: "financial",
    industryName: "Financial and Banking",
    name: "Transaction Fraud Detection",
    desc: "Classify high-risk fraudulent card transactions using location, velocity, and device anomalies.",
    tableName: "sample_fraud_detection",
    task: "Classification",
    modelType: "LOGISTIC_REG",
    targetLabel: "is_fraud",
    idColumn: "transaction_id",
    columns: [
      { name: "transaction_id", type: "STRING", description: "Transaction unique reference" },
      { name: "amount", type: "FLOAT64", description: "Transaction charge amount in USD" },
      { name: "distance_from_home", type: "FLOAT64", description: "Distance in miles from cardholder address" },
      { name: "failed_pin_attempts", type: "INT64", description: "Failed security attempts prior to authorization" },
      { name: "is_foreign_transaction", type: "INT64", description: "Flag if processed across international borders (0/1)" },
      { name: "device_risk_score", type: "FLOAT64", description: "Computed biometric/network threat score (0 to 1)" },
      { name: "hour_of_day", type: "INT64", description: "Hour of purchase (0-23)" },
      { name: "is_fraud", type: "INT64", description: "Target: Fraudulent transaction label (0: Legit, 1: Fraud)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const amount = Math.round((10 + Math.random() * 2500) * 100) / 100;
        const dist = Math.round((1 + Math.random() * 450) * 10) / 10;
        const failedPin = Math.random() < 0.12 ? Math.floor(Math.random() * 4) + 1 : 0;
        const isForeign = Math.random() < 0.18 ? 1 : 0;
        const deviceRisk = Math.round((Math.random() * 0.95) * 100) / 100;
        const hour = Math.floor(Math.random() * 24);

        const fraudRisk =
          (amount > 1200 ? 0.3 : 0.05) +
          (dist > 150 ? 0.25 : 0) +
          failedPin * 0.15 +
          isForeign * 0.2 +
          deviceRisk * 0.25;
        const isFraud = Math.random() < Math.min(0.9, Math.max(0.04, fraudRisk)) ? 1 : 0;

        rows.push({
          transaction_id: `TX_${5000 + i}`,
          amount,
          distance_from_home: dist,
          failed_pin_attempts: failedPin,
          is_foreign_transaction: isForeign,
          device_risk_score: deviceRisk,
          hour_of_day: hour,
          is_fraud: isFraud,
        });
      }
      return rows;
    },
  },
  {
    id: "credit_high_potential",
    industryId: "financial",
    industryName: "Financial and Banking",
    name: "High Potential Credit Customer",
    desc: "Identify affluent card applicants likely to become premium, high-spend account holders.",
    tableName: "sample_credit_high_potential",
    task: "Classification",
    modelType: "LOGISTIC_REG",
    targetLabel: "is_high_potential",
    idColumn: "customer_id",
    columns: [
      { name: "customer_id", type: "STRING", description: "Customer unique profile ID" },
      { name: "annual_income", type: "FLOAT64", description: "Verified annual income in USD" },
      { name: "credit_score", type: "INT64", description: "FICO credit score (300-850)" },
      { name: "monthly_spend", type: "FLOAT64", description: "Average monthly retail card spend" },
      { name: "revolving_balance", type: "FLOAT64", description: "Current revolving credit balance" },
      { name: "years_employed", type: "INT64", description: "Continuous employment history in years" },
      { name: "num_existing_accounts", type: "INT64", description: "Number of active credit lines" },
      { name: "is_high_potential", type: "INT64", description: "Target: High-potential customer qualification (0/1)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const income = Math.round((35000 + Math.random() * 165000) / 1000) * 1000;
        const score = Math.floor(580 + Math.random() * 260);
        const monthlySpend = Math.round((income / 12) * (0.15 + Math.random() * 0.25));
        const revolving = Math.round(Math.random() * 12000);
        const yearsEmp = Math.floor(Math.random() * 25) + 1;
        const numAccounts = Math.floor(Math.random() * 8) + 1;

        const scoreProb =
          (income > 90000 ? 0.35 : 0) +
          (score > 740 ? 0.35 : 0) +
          (monthlySpend > 2500 ? 0.2 : 0) -
          (revolving > 8000 ? 0.2 : 0);
        const isHigh = Math.random() < Math.min(0.92, Math.max(0.08, scoreProb)) ? 1 : 0;

        rows.push({
          customer_id: `CUST_${2000 + i}`,
          annual_income: income,
          credit_score: score,
          monthly_spend: monthlySpend,
          revolving_balance: revolving,
          years_employed: yearsEmp,
          num_existing_accounts: numAccounts,
          is_high_potential: isHigh,
        });
      }
      return rows;
    },
  },

  // ==========================================
  // 2. RETAIL & E-COMMERCE
  // ==========================================
  {
    id: "retail_churn",
    industryId: "retail",
    industryName: "Retail & E-Commerce",
    name: "Customer Churn Prediction",
    desc: "Predict e-commerce buyer churn based on tenure, support tickets, order activity, and spend velocity.",
    tableName: "sample_customer_churn",
    task: "Classification",
    modelType: "LOGISTIC_REG",
    targetLabel: "churned",
    idColumn: "customer_id",
    columns: [
      { name: "customer_id", type: "STRING", description: "Customer account reference" },
      { name: "age", type: "INT64", description: "Customer age in years" },
      { name: "tenure_months", type: "INT64", description: "Account age in months" },
      { name: "sessions_last_month", type: "INT64", description: "Web and app browsing sessions last 30 days" },
      { name: "support_tickets", type: "INT64", description: "Customer support cases logged" },
      { name: "total_spend", type: "FLOAT64", description: "Lifetime gross merchandise value in USD" },
      { name: "discount_usage_pct", type: "FLOAT64", description: "Percentage of orders using coupon promo codes" },
      { name: "churned", type: "INT64", description: "Target: Churn indicator within 60 days (0: Retained, 1: Churned)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const age = Math.floor(18 + Math.random() * 52);
        const tenure = Math.floor(1 + Math.random() * 60);
        const sessions = Math.floor(Math.random() * 45);
        const tickets = Math.floor(Math.random() * 7);
        const totalSpend = Math.round((tenure * (60 + Math.random() * 120)) * 100) / 100;
        const discountPct = Math.round(Math.random() * 75);

        const prob =
          tickets * 0.12 +
          (sessions < 6 ? 0.3 : 0) +
          (tenure < 4 ? 0.2 : 0) -
          (totalSpend > 2500 ? 0.2 : 0);
        const churned = Math.random() < Math.min(0.95, Math.max(0.05, prob)) ? 1 : 0;

        rows.push({
          customer_id: `RET_${1000 + i}`,
          age,
          tenure_months: tenure,
          sessions_last_month: sessions,
          support_tickets: tickets,
          total_spend: totalSpend,
          discount_usage_pct: discountPct,
          churned,
        });
      }
      return rows;
    },
  },
  {
    id: "store_demand",
    industryId: "retail",
    industryName: "Retail & E-Commerce",
    name: "Product Demand & Sales",
    desc: "Forecast weekly store merchandise units sold taking into account pricing, holidays, and promotions.",
    tableName: "sample_store_demand",
    task: "Regression",
    modelType: "LINEAR_REG",
    targetLabel: "units_sold",
    idColumn: "inventory_id",
    columns: [
      { name: "inventory_id", type: "STRING", description: "Store SKU record ID" },
      { name: "store_tier", type: "INT64", description: "Store footprint tier (1: Flagship, 2: Standard, 3: Outlet)" },
      { name: "price", type: "FLOAT64", description: "Unit retail price in USD" },
      { name: "is_promotion", type: "INT64", description: "Promotional flyer or discount active (0/1)" },
      { name: "is_holiday", type: "INT64", description: "Major retail holiday week (0/1)" },
      { name: "competitor_price", type: "FLOAT64", description: "Average local competitor price for substitute" },
      { name: "inventory_stock", type: "INT64", description: "Available on-shelf inventory" },
      { name: "units_sold", type: "INT64", description: "Target: Total product units sold during the cycle" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const tier = Math.floor(Math.random() * 3) + 1;
        const price = Math.round((15 + Math.random() * 120) * 100) / 100;
        const isPromo = Math.random() < 0.35 ? 1 : 0;
        const isHoliday = Math.random() < 0.2 ? 1 : 0;
        const compPrice = Math.round((price * (0.85 + Math.random() * 0.3)) * 100) / 100;
        const stock = Math.floor(50 + Math.random() * 300);

        const priceAdvantage = compPrice - price;
        const baseDemand = tier === 1 ? 95 : tier === 2 ? 65 : 40;
        const units = Math.max(
          5,
          Math.min(
            stock,
            Math.round(
              baseDemand + isPromo * 45 + isHoliday * 55 + priceAdvantage * 1.5 + (Math.random() - 0.5) * 15
            )
          )
        );

        rows.push({
          inventory_id: `SKU_${3000 + i}`,
          store_tier: tier,
          price,
          is_promotion: isPromo,
          is_holiday: isHoliday,
          competitor_price: compPrice,
          inventory_stock: stock,
          units_sold: units,
        });
      }
      return rows;
    },
  },
  {
    id: "shopper_segmentation",
    industryId: "retail",
    industryName: "Retail & E-Commerce",
    name: "Customer RFM Clustering",
    desc: "Group online shoppers by Recency, Frequency, Spend, and Return Behavior to discover VIP segments.",
    tableName: "sample_shopper_segmentation",
    task: "Clustering",
    modelType: "KMEANS",
    targetLabel: "",
    idColumn: "shopper_id",
    columns: [
      { name: "shopper_id", type: "STRING", description: "Shopper account reference" },
      { name: "recency_days", type: "INT64", description: "Days elapsed since the last completed order" },
      { name: "frequency_orders", type: "INT64", description: "Total orders placed across lifetime" },
      { name: "monetary_spend", type: "FLOAT64", description: "Total revenue generated from shopper in USD" },
      { name: "return_rate", type: "FLOAT64", description: "Ratio of purchased items returned (0.0 to 1.0)" },
      { name: "avg_basket_size", type: "FLOAT64", description: "Average units per transaction basket" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        // Create 3 distinct natural clusters
        const cluster = i % 3;
        let recency = 0, freq = 0, spend = 0, retRate = 0, basket = 0;

        if (cluster === 0) {
          // VIP Loyal High Spender
          recency = Math.floor(2 + Math.random() * 20);
          freq = Math.floor(18 + Math.random() * 40);
          spend = Math.round((1800 + Math.random() * 3200) * 100) / 100;
          retRate = Math.round((0.02 + Math.random() * 0.08) * 100) / 100;
          basket = Math.round((3.5 + Math.random() * 3.5) * 10) / 10;
        } else if (cluster === 1) {
          // Occasional / Discount Hunter
          recency = Math.floor(25 + Math.random() * 90);
          freq = Math.floor(3 + Math.random() * 12);
          spend = Math.round((250 + Math.random() * 750) * 100) / 100;
          retRate = Math.round((0.1 + Math.random() * 0.25) * 100) / 100;
          basket = Math.round((1.2 + Math.random() * 1.8) * 10) / 10;
        } else {
          // Churning / Low Activity
          recency = Math.floor(95 + Math.random() * 200);
          freq = Math.floor(1 + Math.random() * 3);
          spend = Math.round((35 + Math.random() * 180) * 100) / 100;
          retRate = Math.round((0.05 + Math.random() * 0.15) * 100) / 100;
          basket = Math.round((1.0 + Math.random() * 0.8) * 10) / 10;
        }

        rows.push({
          shopper_id: `SHP_${4000 + i}`,
          recency_days: recency,
          frequency_orders: freq,
          monetary_spend: spend,
          return_rate: retRate,
          avg_basket_size: basket,
        });
      }
      return rows;
    },
  },

  // ==========================================
  // 3. MEDIA AND ENTERTAINMENT
  // ==========================================
  {
    id: "stream_watch_time",
    industryId: "media",
    industryName: "Media and Entertainment",
    name: "Streaming Watch Time",
    desc: "Predict viewer session consumption hours based on engagement scores, catalog rating, and weekend status.",
    tableName: "sample_stream_watch_time",
    task: "Regression",
    modelType: "LINEAR_REG",
    targetLabel: "hours_watched",
    idColumn: "session_id",
    columns: [
      { name: "session_id", type: "STRING", description: "Streaming session log ID" },
      { name: "content_duration_hours", type: "FLOAT64", description: "Length of initiated film or series in hours" },
      { name: "user_rating", type: "FLOAT64", description: "IMDb / Community sentiment score (1.0 to 10.0)" },
      { name: "engagement_score", type: "FLOAT64", description: "Viewer historical catalog affinity (0.0 to 1.0)" },
      { name: "is_weekend", type: "INT64", description: "Stream initiated on Friday-Sunday (0/1)" },
      { name: "subscription_tier_rank", type: "INT64", description: "User plan tier (1: Ad-supported, 2: Standard, 3: Premium 4K)" },
      { name: "hours_watched", type: "FLOAT64", description: "Target: Total actual hours streamed during session" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const duration = Math.round((0.8 + Math.random() * 3.2) * 10) / 10;
        const rating = Math.round((4.5 + Math.random() * 5.2) * 10) / 10;
        const engagement = Math.round((0.2 + Math.random() * 0.78) * 100) / 100;
        const isWeekend = Math.random() < 0.4 ? 1 : 0;
        const tier = Math.floor(Math.random() * 3) + 1;

        const estHours =
          duration * 0.4 +
          rating * 0.18 +
          engagement * 1.5 +
          isWeekend * 0.85 +
          tier * 0.2 +
          (Math.random() - 0.5) * 0.4;
        const hours = Math.round(Math.max(0.2, Math.min(duration * 1.8, estHours)) * 100) / 100;

        rows.push({
          session_id: `STR_${6000 + i}`,
          content_duration_hours: duration,
          user_rating: rating,
          engagement_score: engagement,
          is_weekend: isWeekend,
          subscription_tier_rank: tier,
          hours_watched: hours,
        });
      }
      return rows;
    },
  },
  {
    id: "sub_cancellation",
    industryId: "media",
    industryName: "Media and Entertainment",
    name: "Subscriber Cancellation Risk",
    desc: "Detect churn probability before auto-renewal based on playback buffer errors, active profiles, and downloads.",
    tableName: "sample_subscription_cancellation",
    task: "Classification",
    modelType: "LOGISTIC_REG",
    targetLabel: "will_cancel",
    idColumn: "account_id",
    columns: [
      { name: "account_id", type: "STRING", description: "Subscriber billing account ID" },
      { name: "months_subscribed", type: "INT64", description: "Consecutive billing cycles active" },
      { name: "active_profiles", type: "INT64", description: "Number of unique sub-profiles stream-active" },
      { name: "offline_downloads", type: "INT64", description: "Mobile episodes downloaded in past month" },
      { name: "buffering_events", type: "INT64", description: "Quality-of-service playback stall occurrences" },
      { name: "monthly_bill", type: "FLOAT64", description: "Current monthly subscription charge in USD" },
      { name: "will_cancel", type: "INT64", description: "Target: Subscription cancelled at next renewal (0/1)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const months = Math.floor(1 + Math.random() * 36);
        const profiles = Math.floor(1 + Math.random() * 5);
        const downloads = Math.floor(Math.random() * 16);
        const bufferErrors = Math.floor(Math.random() * 12);
        const bill = profiles > 2 ? 19.99 : 11.99;

        const cancelProb =
          bufferErrors * 0.08 +
          (downloads === 0 ? 0.2 : 0) +
          (months < 3 ? 0.25 : 0) -
          profiles * 0.07;
        const willCancel = Math.random() < Math.min(0.92, Math.max(0.06, cancelProb)) ? 1 : 0;

        rows.push({
          account_id: `SUB_${7000 + i}`,
          months_subscribed: months,
          active_profiles: profiles,
          offline_downloads: downloads,
          buffering_events: bufferErrors,
          monthly_bill: bill,
          will_cancel: willCancel,
        });
      }
      return rows;
    },
  },
  {
    id: "content_clustering",
    industryId: "media",
    industryName: "Media and Entertainment",
    name: "Viewer Persona Segmentation",
    desc: "Segment media consumers into content affinity cohorts (Action enthusiasts, Binge watchers, Mobile casuals).",
    tableName: "sample_content_clustering",
    task: "Clustering",
    modelType: "KMEANS",
    targetLabel: "",
    idColumn: "viewer_id",
    columns: [
      { name: "viewer_id", type: "STRING", description: "Audience viewer identifier" },
      { name: "action_affinity", type: "FLOAT64", description: "Action & thrillers view share (0.0 to 1.0)" },
      { name: "comedy_affinity", type: "FLOAT64", description: "Comedy & sitcom view share (0.0 to 1.0)" },
      { name: "documentary_affinity", type: "FLOAT64", description: "Docs & education view share (0.0 to 1.0)" },
      { name: "binge_frequency_per_week", type: "INT64", description: "Sessions with 3+ consecutive episodes watched" },
      { name: "mobile_view_ratio", type: "FLOAT64", description: "Share of consumption on phones/tablets" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const cluster = i % 3;
        let action = 0, comedy = 0, doc = 0, binge = 0, mobile = 0;

        if (cluster === 0) {
          // Action Binger
          action = Math.round((0.6 + Math.random() * 0.35) * 100) / 100;
          comedy = Math.round((0.1 + Math.random() * 0.2) * 100) / 100;
          doc = Math.round((0.02 + Math.random() * 0.1) * 100) / 100;
          binge = Math.floor(4 + Math.random() * 6);
          mobile = Math.round((0.1 + Math.random() * 0.25) * 100) / 100;
        } else if (cluster === 1) {
          // Comedy Mobile Commuter
          action = Math.round((0.15 + Math.random() * 0.2) * 100) / 100;
          comedy = Math.round((0.55 + Math.random() * 0.4) * 100) / 100;
          doc = Math.round((0.05 + Math.random() * 0.15) * 100) / 100;
          binge = Math.floor(1 + Math.random() * 3);
          mobile = Math.round((0.7 + Math.random() * 0.28) * 100) / 100;
        } else {
          // Documentary Lean-back
          action = Math.round((0.1 + Math.random() * 0.2) * 100) / 100;
          comedy = Math.round((0.1 + Math.random() * 0.2) * 100) / 100;
          doc = Math.round((0.6 + Math.random() * 0.35) * 100) / 100;
          binge = Math.floor(1 + Math.random() * 2);
          mobile = Math.round((0.05 + Math.random() * 0.2) * 100) / 100;
        }

        rows.push({
          viewer_id: `VWR_${8000 + i}`,
          action_affinity: action,
          comedy_affinity: comedy,
          documentary_affinity: doc,
          binge_frequency_per_week: binge,
          mobile_view_ratio: mobile,
        });
      }
      return rows;
    },
  },

  // ==========================================
  // 4. HEALTHCARE & LIFE SCIENCES
  // ==========================================
  {
    id: "patient_readmission",
    industryId: "healthcare",
    industryName: "Healthcare & Life Sciences",
    name: "30-Day Hospital Readmission",
    desc: "Identify discharged clinical patients at high risk of unplanned 30-day hospital readmission.",
    tableName: "sample_patient_readmission",
    task: "Classification",
    modelType: "LOGISTIC_REG",
    targetLabel: "readmitted_30d",
    idColumn: "patient_id",
    columns: [
      { name: "patient_id", type: "STRING", description: "De-identified electronic health record ID" },
      { name: "patient_age", type: "INT64", description: "Patient age in years" },
      { name: "days_in_hospital", type: "INT64", description: "Inpatient stay duration in days" },
      { name: "num_lab_procedures", type: "INT64", description: "Total diagnostic tests and blood labs performed" },
      { name: "num_medications", type: "INT64", description: "Unique pharmaceutical prescriptions administered" },
      { name: "prior_inpatient_visits", type: "INT64", description: "Prior hospital admissions in past 12 months" },
      { name: "comorbidity_index", type: "INT64", description: "Charlson Comorbidity Score (0-8)" },
      { name: "readmitted_30d", type: "INT64", description: "Target: Unplanned readmission within 30 days (0/1)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const age = Math.floor(35 + Math.random() * 52);
        const days = Math.floor(1 + Math.random() * 14);
        const labs = Math.floor(8 + Math.random() * 70);
        const meds = Math.floor(2 + Math.random() * 22);
        const priorVisits = Math.floor(Math.random() * 5);
        const comorb = Math.floor(Math.random() * 6);

        const risk =
          (age > 65 ? 0.2 : 0) +
          priorVisits * 0.15 +
          comorb * 0.12 +
          (days > 7 ? 0.15 : 0) +
          (meds > 12 ? 0.1 : 0);
        const readmit = Math.random() < Math.min(0.9, Math.max(0.08, risk)) ? 1 : 0;

        rows.push({
          patient_id: `PT_${1000 + i}`,
          patient_age: age,
          days_in_hospital: days,
          num_lab_procedures: labs,
          num_medications: meds,
          prior_inpatient_visits: priorVisits,
          comorbidity_index: comorb,
          readmitted_30d: readmit,
        });
      }
      return rows;
    },
  },
  {
    id: "length_of_stay",
    industryId: "healthcare",
    industryName: "Healthcare & Life Sciences",
    name: "Inpatient Length of Stay",
    desc: "Forecast expected hospital admission duration to optimize bed capacity and staffing ratios.",
    tableName: "sample_length_of_stay",
    task: "Regression",
    modelType: "LINEAR_REG",
    targetLabel: "stay_days",
    idColumn: "admission_id",
    columns: [
      { name: "admission_id", type: "STRING", description: "Admission intake incident ID" },
      { name: "patient_age", type: "INT64", description: "Patient age" },
      { name: "bmi", type: "FLOAT64", description: "Body Mass Index" },
      { name: "severity_score", type: "INT64", description: "Emergency triage severity code (1: Mild, 5: Critical)" },
      { name: "systolic_bp", type: "INT64", description: "Intake systolic blood pressure in mmHg" },
      { name: "glucose_level", type: "FLOAT64", description: "Fasting blood glucose (mg/dL)" },
      { name: "stay_days", type: "FLOAT64", description: "Target: Total hospitalization stay duration in days" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const age = Math.floor(20 + Math.random() * 65);
        const bmi = Math.round((19 + Math.random() * 22) * 10) / 10;
        const severity = Math.floor(Math.random() * 5) + 1;
        const bp = Math.floor(110 + Math.random() * 55);
        const glucose = Math.round((80 + Math.random() * 140) * 10) / 10;

        const estDays =
          severity * 1.8 +
          (age > 60 ? 1.5 : 0.5) +
          (bmi > 30 ? 1.0 : 0) +
          (bp > 140 ? 0.8 : 0) +
          (glucose > 140 ? 1.2 : 0) +
          (Math.random() - 0.5) * 1.5;
        const stay = Math.round(Math.max(1.0, estDays) * 10) / 10;

        rows.push({
          admission_id: `ADM_${2000 + i}`,
          patient_age: age,
          bmi,
          severity_score: severity,
          systolic_bp: bp,
          glucose_level: glucose,
          stay_days: stay,
        });
      }
      return rows;
    },
  },
  {
    id: "patient_risk_clusters",
    industryId: "healthcare",
    industryName: "Healthcare & Life Sciences",
    name: "Chronic Risk Stratification",
    desc: "Cluster patient cohorts across metabolic, cardiac, and lifestyle markers for preventative care intervention.",
    tableName: "sample_patient_risk_clusters",
    task: "Clustering",
    modelType: "KMEANS",
    targetLabel: "",
    idColumn: "patient_id",
    columns: [
      { name: "patient_id", type: "STRING", description: "Patient clinic ID" },
      { name: "bmi", type: "FLOAT64", description: "Body Mass Index" },
      { name: "resting_heart_rate", type: "INT64", description: "Resting pulse in BPM" },
      { name: "cholesterol_total", type: "INT64", description: "Total serum cholesterol (mg/dL)" },
      { name: "hba1c_level", type: "FLOAT64", description: "Glycated hemoglobin percentage" },
      { name: "weekly_exercise_hours", type: "FLOAT64", description: "Self-reported physical exercise hours" },
      { name: "stress_index", type: "INT64", description: "Standardized biomarker stress rating (1-10)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const cluster = i % 3;
        let bmi = 0, hr = 0, chol = 0, hba1c = 0, exercise = 0, stress = 0;

        if (cluster === 0) {
          // Low Risk / Athletic
          bmi = Math.round((21 + Math.random() * 3.5) * 10) / 10;
          hr = Math.floor(54 + Math.random() * 12);
          chol = Math.floor(150 + Math.random() * 35);
          hba1c = Math.round((4.8 + Math.random() * 0.6) * 10) / 10;
          exercise = Math.round((4.5 + Math.random() * 6.0) * 10) / 10;
          stress = Math.floor(1 + Math.random() * 4);
        } else if (cluster === 1) {
          // Moderate Risk / Sedentary
          bmi = Math.round((26 + Math.random() * 4.5) * 10) / 10;
          hr = Math.floor(68 + Math.random() * 14);
          chol = Math.floor(190 + Math.random() * 40);
          hba1c = Math.round((5.6 + Math.random() * 0.7) * 10) / 10;
          exercise = Math.round((1.0 + Math.random() * 2.0) * 10) / 10;
          stress = Math.floor(4 + Math.random() * 4);
        } else {
          // High Metabolic Risk
          bmi = Math.round((31 + Math.random() * 8.0) * 10) / 10;
          hr = Math.floor(80 + Math.random() * 22);
          chol = Math.floor(235 + Math.random() * 65);
          hba1c = Math.round((6.5 + Math.random() * 2.5) * 10) / 10;
          exercise = Math.round(Math.random() * 1.2 * 10) / 10;
          stress = Math.floor(7 + Math.random() * 4);
        }

        rows.push({
          patient_id: `PT_RSK_${3000 + i}`,
          bmi,
          resting_heart_rate: hr,
          cholesterol_total: chol,
          hba1c_level: hba1c,
          weekly_exercise_hours: exercise,
          stress_index: Math.min(10, stress),
        });
      }
      return rows;
    },
  },

  // ==========================================
  // 5. MANUFACTURING & INDUSTRY 4.0
  // ==========================================
  {
    id: "predictive_maintenance",
    industryId: "manufacturing",
    industryName: "Manufacturing & Industry 4.0",
    name: "Predictive Equipment Failure",
    desc: "Predict industrial machine breakdown before downtime using vibration, temperature, and tool wear telemetry.",
    tableName: "sample_equipment_failure",
    task: "Classification",
    modelType: "LOGISTIC_REG",
    targetLabel: "failure_imminent",
    idColumn: "machine_id",
    columns: [
      { name: "machine_id", type: "STRING", description: "CNC milling or turbine asset tag" },
      { name: "operating_temp_c", type: "FLOAT64", description: "Spindle core temperature in Celsius" },
      { name: "rotational_speed_rpm", type: "INT64", description: "Shaft rotational velocity in RPM" },
      { name: "vibration_amplitude", type: "FLOAT64", description: "Tri-axis accelerometer vibration in mm/s" },
      { name: "operating_hours", type: "INT64", description: "Running hours since last preventative overhaul" },
      { name: "torque_nm", type: "FLOAT64", description: "Applied motor load torque in Newton-meters" },
      { name: "tool_wear_minutes", type: "INT64", description: "Cumulative cutter contact time" },
      { name: "failure_imminent", type: "INT64", description: "Target: Unscheduled failure in next 24 operating hours (0/1)" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const temp = Math.round((45 + Math.random() * 55) * 10) / 10;
        const rpm = Math.floor(1200 + Math.random() * 1600);
        const vibration = Math.round((0.8 + Math.random() * 6.5) * 100) / 100;
        const hours = Math.floor(200 + Math.random() * 2800);
        const torque = Math.round((25 + Math.random() * 45) * 10) / 10;
        const wear = Math.floor(30 + Math.random() * 260);

        const failureRisk =
          (temp > 80 ? 0.35 : 0) +
          (vibration > 4.5 ? 0.35 : 0) +
          (wear > 200 ? 0.2 : 0) +
          (hours > 2200 ? 0.15 : 0);
        const failure = Math.random() < Math.min(0.92, Math.max(0.05, failureRisk)) ? 1 : 0;

        rows.push({
          machine_id: `CNC_${9000 + i}`,
          operating_temp_c: temp,
          rotational_speed_rpm: rpm,
          vibration_amplitude: vibration,
          operating_hours: hours,
          torque_nm: torque,
          tool_wear_minutes: wear,
          failure_imminent: failure,
        });
      }
      return rows;
    },
  },
  {
    id: "quality_yield",
    industryId: "manufacturing",
    industryName: "Manufacturing & Industry 4.0",
    name: "Factory Defect Rate Prediction",
    desc: "Predict production batch defect percentages as a function of thermal curves, humidity, and line velocity.",
    tableName: "sample_quality_yield",
    task: "Regression",
    modelType: "LINEAR_REG",
    targetLabel: "defect_rate_pct",
    idColumn: "batch_id",
    columns: [
      { name: "batch_id", type: "STRING", description: "Manufacturing lot tracking number" },
      { name: "ambient_humidity", type: "FLOAT64", description: "Cleanroom relative humidity percentage" },
      { name: "furnace_temp_c", type: "FLOAT64", description: "Annealing furnace temperature in Celsius" },
      { name: "raw_material_purity", type: "FLOAT64", description: "Alloy supplier chemical purity rating (0.0 to 1.0)" },
      { name: "cycle_time_seconds", type: "FLOAT64", description: "Total stamping cycle elapsed seconds" },
      { name: "conveyor_speed_mps", type: "FLOAT64", description: "Assembly transport speed in meters per second" },
      { name: "defect_rate_pct", type: "FLOAT64", description: "Target: Percentage of rejected parts in batch inspection" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const humidity = Math.round((30 + Math.random() * 45) * 10) / 10;
        const furnace = Math.round((620 + Math.random() * 80) * 10) / 10;
        const purity = Math.round((0.92 + Math.random() * 0.075) * 1000) / 1000;
        const cycle = Math.round((35 + Math.random() * 25) * 10) / 10;
        const speed = Math.round((0.8 + Math.random() * 1.4) * 100) / 100;

        const defect =
          (humidity > 60 ? 1.8 : 0.4) +
          Math.abs(furnace - 660) * 0.04 +
          (1 - purity) * 35 +
          (speed > 1.8 ? 1.2 : 0) +
          (Math.random() - 0.5) * 0.5;
        const finalRate = Math.round(Math.max(0.1, Math.min(8.5, defect)) * 100) / 100;

        rows.push({
          batch_id: `LOT_${4000 + i}`,
          ambient_humidity: humidity,
          furnace_temp_c: furnace,
          raw_material_purity: purity,
          cycle_time_seconds: cycle,
          conveyor_speed_mps: speed,
          defect_rate_pct: finalRate,
        });
      }
      return rows;
    },
  },
  {
    id: "sensor_anomalies",
    industryId: "manufacturing",
    industryName: "Manufacturing & Industry 4.0",
    name: "IoT Sensor Telemetry Clustering",
    desc: "Cluster multi-sensor factory readings (pressure, acoustics, voltage, flow) to isolate atypical operating regimes.",
    tableName: "sample_sensor_anomalies",
    task: "Clustering",
    modelType: "KMEANS",
    targetLabel: "",
    idColumn: "sensor_id",
    columns: [
      { name: "sensor_id", type: "STRING", description: "Industrial gateway node ID" },
      { name: "pressure_psi", type: "FLOAT64", description: "Hydraulic circuit pressure in PSI" },
      { name: "voltage_fluctuation", type: "FLOAT64", description: "Root-mean-square electrical noise voltage" },
      { name: "acoustic_decibels", type: "FLOAT64", description: "Ultrasonic transducer sound pressure in dB" },
      { name: "flow_rate_lpm", type: "FLOAT64", description: "Coolant circulation rate in Liters Per Minute" },
      { name: "power_draw_kw", type: "FLOAT64", description: "Electrical power draw in Kilowatts" },
    ],
    generateRows: (count = 200) => {
      const rows = [];
      for (let i = 0; i < count; i++) {
        const cluster = i % 3;
        let pressure = 0, volt = 0, acoustic = 0, flow = 0, power = 0;

        if (cluster === 0) {
          // Standard Steady Operation
          pressure = Math.round((145 + Math.random() * 15) * 10) / 10;
          volt = Math.round((0.05 + Math.random() * 0.15) * 100) / 100;
          acoustic = Math.round((58 + Math.random() * 8) * 10) / 10;
          flow = Math.round((42 + Math.random() * 6) * 10) / 10;
          power = Math.round((18 + Math.random() * 4) * 10) / 10;
        } else if (cluster === 1) {
          // High-Load Peak Operation
          pressure = Math.round((175 + Math.random() * 20) * 10) / 10;
          volt = Math.round((0.18 + Math.random() * 0.25) * 100) / 100;
          acoustic = Math.round((74 + Math.random() * 10) * 10) / 10;
          flow = Math.round((56 + Math.random() * 8) * 10) / 10;
          power = Math.round((28 + Math.random() * 6) * 10) / 10;
        } else {
          // Cavitation / Unstable Flow Warning
          pressure = Math.round((120 + Math.random() * 25) * 10) / 10;
          volt = Math.round((0.4 + Math.random() * 0.5) * 100) / 100;
          acoustic = Math.round((86 + Math.random() * 14) * 10) / 10;
          flow = Math.round((28 + Math.random() * 12) * 10) / 10;
          power = Math.round((22 + Math.random() * 8) * 10) / 10;
        }

        rows.push({
          sensor_id: `IOT_${5000 + i}`,
          pressure_psi: pressure,
          voltage_fluctuation: volt,
          acoustic_decibels: acoustic,
          flow_rate_lpm: flow,
          power_draw_kw: power,
        });
      }
      return rows;
    },
  },
];

/**
 * Helper to generate BigQuery UNNEST([ STRUCT(...) ]) row literals
 */
export function formatBigQueryStructRows(
  rows: Record<string, any>[],
  columns: DatasetColumn[]
): string {
  return rows
    .map((r) => {
      const fieldLiterals = columns.map((col) => {
        const val = r[col.name];
        if (col.type === "STRING") {
          const escaped = String(val ?? "").replace(/'/g, "\\'");
          return `'${escaped}' AS \`${col.name}\``;
        } else if (col.type === "INT64") {
          return `${Number(val) || 0} AS \`${col.name}\``;
        } else {
          // FLOAT64
          return `CAST(${Number(val) || 0} AS FLOAT64) AS \`${col.name}\``;
        }
      });
      return `STRUCT(${fieldLiterals.join(", ")})`;
    })
    .join(",\n  ");
}

export function getSampleDatasetById(id: string): SampleDatasetDefinition | undefined {
  return SAMPLE_DATASETS.find((d) => d.id === id);
}

export function getSampleDatasetByTable(tableName: string): SampleDatasetDefinition | undefined {
  return SAMPLE_DATASETS.find(
    (d) =>
      d.tableName === tableName ||
      tableName.endsWith(`.${d.tableName}`) ||
      tableName.includes(d.tableName) ||
      tableName.includes(d.id)
  );
}
