#!/usr/bin/env bash
# ==============================================================================
# End-to-End GCP Agent Runtime & Cloud Run Deployment Script
# Project: milestone-365207 | Region: us-central1
# ==============================================================================

set -e

PROJECT_ID="${GCP_PROJECT_ID:-milestone-365207}"
REGION="${GCP_REGION:-us-central1}"
SERVICE_NAME="spark-app"
IMAGE_TAG="gcr.io/${PROJECT_ID}/${SERVICE_NAME}"

echo "======================================================================"
echo "Deploying Next.js Container Application to GCP Cloud Run..."
echo "Project ID: ${PROJECT_ID}"
echo "Region:     ${REGION}"
echo "Image Tag:  ${IMAGE_TAG}"
echo "======================================================================"

# 1. Enable required GCP Services
echo -e "\n[1/3] Enabling required GCP API services..."
gcloud services enable \
  aiplatform.googleapis.com \
  bigquery.googleapis.com \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  containerregistry.googleapis.com \
  artifactregistry.googleapis.com \
  storage.googleapis.com \
  --project="${PROJECT_ID}"

# 2. Build Container Image via Cloud Build (Docker)
echo -e "\n[2/3] Submitting Docker build to Cloud Build..."
gcloud builds submit --tag "${IMAGE_TAG}" --project="${PROJECT_ID}" .

# 3. Deploy Container Image to Cloud Run
echo -e "\n[3/3] Deploying Container Image to Cloud Run..."
gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE_TAG}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --port 8080 \
  --project="${PROJECT_ID}"

echo -e "\n======================================================================"
echo "✓ Application Successfully Deployed to GCP Cloud Run!"
echo "Service URL: $(gcloud run services describe ${SERVICE_NAME} --platform managed --region ${REGION} --project ${PROJECT_ID} --format 'value(status.url)')"
echo "======================================================================"
