#!/usr/bin/env bash
# ==============================================================================
# Gemini Enterprise Agent Platform - Source Code Agent Engine Deployment Script
# Official Guide: https://docs.cloud.google.com/gemini-enterprise-agent-platform/scale/runtime/deploy-an-agent
# ==============================================================================

set -e

# Configuration Variables
PROJECT_ID="${GCP_PROJECT_ID:-your-gcp-project-id}"
REGION="${GCP_REGION:-us-central1}"
SERVICE_NAME="conversational-analytics-agent-engine"
SERVICE_ACCOUNT="${GCP_SERVICE_ACCOUNT:-bqml-agent-sa@${PROJECT_ID}.iam.gserviceaccount.com}"
REPO_NAME="agent-engine-repo"

echo "======================================================================"
echo "Starting Gemini Enterprise Agent Engine Source Deployment..."
echo "Project ID: ${PROJECT_ID}"
echo "Region:     ${REGION}"
echo "Service:    ${SERVICE_NAME}"
echo "======================================================================"

# 1. Enable required GCP Services
echo -e "\n[1/5] Enabling GCP APIs..."
gcloud services enable \
  aiplatform.googleapis.com \
  bigquery.googleapis.com \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  storage.googleapis.com \
  serviceusage.googleapis.com \
  --project="${PROJECT_ID}"

# 2. Create Artifact Registry Repository if not exists
echo -e "\n[2/5] Setting up Artifact Registry Repository..."
gcloud artifacts repositories create "${REPO_NAME}" \
  --repository-format=docker \
  --location="${REGION}" \
  --description="Gemini Enterprise Agent Platform Container Repository" \
  --project="${PROJECT_ID}" || true

# 3. Grant IAM Policy Bindings to Service Account
echo -e "\n[3/5] Granting IAM Policy Bindings..."
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/aiplatform.user" || true

gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/bigquery.admin" || true

gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SERVICE_ACCOUNT}" \
  --role="roles/storage.objectAdmin" || true

# 4. Deploy Agent Engine Container from Source Code using Dockerfile
echo -e "\n[4/5] Building & Deploying Agent Engine Container from Source..."
gcloud run deploy "${SERVICE_NAME}" \
  --source . \
  --region "${REGION}" \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars AGENT_ENGINE_TYPE="GEMINI_ENTERPRISE_AGENT_PLATFORM" \
  --project="${PROJECT_ID}"

# 5. Register Reasoning Engine Endpoint
echo -e "\n[5/5] Registering Agent Engine Endpoint in Vertex AI..."
gcloud ai reasoning-engines create \
  --display-name="${SERVICE_NAME}" \
  --description="Gemini 3.6 Flash Agent Engine with BigQuery ML Webhook Tool" \
  --region="${REGION}" \
  --project="${PROJECT_ID}" || true

echo -e "\n======================================================================"
echo "✓ Agent Engine Successfully Deployed from Source Code!"
echo "======================================================================"
