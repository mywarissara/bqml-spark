# Spark: BigQuery & BQML Enterprise Playground & Demo Guide

Welcome to **Spark** — an interactive, full-stack enterprise playground built to showcase the full power of **Google Cloud BigQuery**, **BigQuery ML (BQML)**, and **Gemini AI Agents**.

This guide is designed for **Go-To-Market (GTM) teams, Customer Engineers (CEs), Sellers, and Hackathon Leaders**. It provides both a high-level value proposition for customer-facing conversations and a technical step-by-step onboarding guide to deploy and run live demos or hands-on workshops in minutes.

---

## 🎯 Executive Overview & GTM Value Proposition

### Why Spark?
Customers often perceive Machine Learning as complex, requiring dedicated data science infrastructure, specialized Python libraries, and tedious data export/import pipelines. **Spark shatters this friction.**

Spark visually demonstrates how enterprises can:
1. **Train ML Models Inside BigQuery** using standard SQL syntax without exporting data out of Google Cloud.
2. **Accelerate Time-to-Insight** by training, evaluating, and predicting using BigQuery ML algorithms (Logistic Regression, Boosted Trees, K-Means Clustering, etc.).
3. **Augment Data Operations with Gemini AI** to generate SQL queries, auto-sample prompts, synthesize insights, and power conversational data analytics.
4. **Collaborate Live in Hackathon Rooms** for hands-on team building, workshops, and competitive challenges.

### Target Audience & Use Cases
| Persona | Key Benefit / Takeaway |
| :--- | :--- |
| **Enterprise Executives & Data Leaders** | Cost efficiency, unified governance, and zero data movement overhead. |
| **Data Engineers & Analytics Engineers** | In-database ML using familiar SQL syntax without managing Spark/Python clusters. |
| **Customer Engineers (CEs) & Sellers** | Turnkey 5-minute live demo environment for customer meetings, POCs, and workshops. |
| **Hackathon Attendees / Developers** | Ready-to-go sandbox for rapid prototyping of BigQuery ML + Vertex AI solutions. |

---

## ⚡ Core Capabilities Demonstrated

- **📊 In-Database Machine Learning (BQML):** Train, evaluate, and predict on BigQuery tables using `CREATE OR REPLACE MODEL` directly in SQL.
- **🤖 Gemini-Powered Conversational Analytics:** Natural language interface to ask data questions, auto-generate SQL queries, and inspect results.
- **📁 Dynamic CSV & Dataset Ingestion:** Instantly upload CSV files to BigQuery or select existing public/demo datasets.
- **📈 Real-Time Metrics & Visualizations:** Visual dashboards for model accuracy, loss curves, confusion matrices, and cluster centroids.
- **🚀 Agent Engine Deployment:** One-click integration with Vertex AI Reasoning Engine / Agent Engine.
- **🤝 Live Hackathon Rooms:** Multi-user collaborative rooms for competitive workshops and team hackathons.

---

## 🛠️ Step-by-Step Technical Onboarding & Deployment Guide

This section guides anyone from zero to a live, working deployment on **Google Cloud Run** in under 5 minutes.

### 📋 Prerequisites
1. **Google Cloud Project** with billing enabled (e.g., `your-gcp-project-id`).
2. **Google Cloud CLI (`gcloud`)** installed locally ([Installation Guide](https://cloud.google.com/sdk/docs/install)).
3. **Permissions required**:
   - BigQuery Admin (`roles/bigquery.admin`)
   - Cloud Run Admin (`roles/run.admin`)
   - Cloud Build Editor (`roles/cloudbuild.builds.editor`)
   - Service Account User (`roles/iam.serviceAccountUser`)

---

### Option 1: One-Command Automatic Cloud Run Deployment (Recommended)

Run the included automated deployment script:

```bash
# 1. Clone or navigate to the repository directory
cd spark

# 2. Log in to Google Cloud
gcloud auth login
gcloud auth application-default login

# 3. Set your active target GCP Project ID
export GCP_PROJECT_ID="your-gcp-project-id"
export GCP_REGION="us-central1"
gcloud config set project $GCP_PROJECT_ID

# 4. Make the deployment script executable and run it
chmod +x deploy_whole_agent.sh
./deploy_whole_agent.sh
```

#### What `deploy_whole_agent.sh` Does Automatically:
1. Enables required GCP APIs (`bigquery`, `run`, `cloudbuild`, `artifactregistry`, `aiplatform`, `storage`).
2. Packages the application source and submits a multi-stage Docker build to **Cloud Build**.
3. Deploys the container to **Cloud Run** with unauthenticated access enabled for easy demo access.
4. Returns your live production URL (e.g., `https://spark-app-s5kpuae5pq-uc.a.run.app`).

---

### Option 2: Local Development Setup

If you want to run Spark locally on your machine for quick iteration:

```bash
# 1. Install dependencies
npm install

# 2. Set up Application Default Credentials for BigQuery access
gcloud auth application-default login
gcloud config set project your-gcp-project-id

# 3. Launch dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🎬 Recommended Demo & Workshop Flow for Customer Engineers (CEs)

When presenting Spark to a customer or leading a hackathon workshop, follow this 4-step flow:

```
┌─────────────────┐     ┌──────────────────┐     ┌───────────────────┐     ┌─────────────────┐
│ 1. Data Ingest  │ ──> │  2. SQL & Gemini │ ──> │ 3. BQML Training  │ ──> │ 4. Real-time    │
│  Upload CSV /   │     │  Natural Prompt  │     │   In-Database     │     │   Prediction &  │
│ Select Dataset  │     │   Querying       │     │     Model         │     │   Evaluation    │
└─────────────────┘     └──────────────────┘     └───────────────────┘     └─────────────────┘
```

### Step 1: Dataset Selection or CSV Upload
- Show how easy it is to select a pre-populated dataset or drag-and-drop a custom customer CSV.
- Emphasize that data goes straight into BigQuery without requiring complex ETL jobs.

### Step 2: Gemini Natural Language & SQL Preview
- Type a plain-text prompt (e.g., *"Predict customer churn based on past 90 days activity"*).
- Watch Gemini translate intent into executable BigQuery SQL in real time.

### Step 3: Train BQML Model Live
- Select a model type (`LOGISTIC_REG`, `BOOSTED_TREE_CLASSIFIER`, `KMEANS`).
- Click **Train Model** — highlight that training executes **directly inside BigQuery engine** using GCP compute.

### Step 4: Inspect Metrics & Run Predictions
- View accuracy scores, confusion matrices, or cluster visualizations instantly on the dashboard.
- Execute live row predictions on new data points.

---

## 📁 Repository Structure Overview

```
spark/
├── Dockerfile               # Multi-stage container build optimized for Next.js standalone
├── deploy_whole_agent.sh    # One-click end-to-end Cloud Run deployment script
├── deploy_agent_engine.sh  # Deployment script for Vertex AI Agent Engine reasoning endpoints
├── next.config.ts           # Next.js standalone output configuration
├── package.json             # App dependencies (@google-cloud/bigquery, recharts, lucide-react)
└── src/
    ├── app/
    │   ├── api/bq/          # BigQuery ML API endpoints (train, eval, predict, upload, chat)
    │   ├── manager/         # Enterprise admin and hackathon management view
    │   └── agent-testing/   # Agent engine testing sandbox
    ├── components/          # UI components (DatasetSelector, MetricsVisualizer, GeminiBuddy, etc.)
    └── context/             # React context provider for global BQ state management
```

---

## 💡 Top Sales & CE Talking Points

1. **"No Data Leaves BigQuery"**: Security & compliance win. ML models are trained co-located with the data.
2. **"SQL-First Machine Learning"**: Millions of SQL users can become ML practitioners overnight without needing Python/SageMaker expertise.
3. **"Built for Scale"**: BigQuery serverless architecture scales transparently from gigabytes to petabytes.
4. **"Integrated Generative AI & Predictive AI"**: Spark unifies Gemini (GenAI) with BQML (Predictive AI) in a single workflow.

---

## 🤝 Support & Feedback

Have questions or want to contribute new BQML templates? Feel free to extend the API endpoints in `src/app/api/bq/` or customize the UI components!



This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
