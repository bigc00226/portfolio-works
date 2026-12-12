# コンテナのビルド → Cloud Run ジョブ → Cloud Scheduler（毎朝 5:30・日本時間）
$PROJECT = "mihon-dwh-dev"
$REGION = "asia-northeast1"
$IMAGE = "$REGION-docker.pkg.dev/$PROJECT/etl/mihon-etl:20261104"

gcloud builds submit --tag $IMAGE --project $PROJECT
gcloud run jobs replace deploy/job.yaml --region $REGION --project $PROJECT

gcloud scheduler jobs create http mihon-etl-daily-0530 `
  --location $REGION --project $PROJECT `
  --schedule "30 5 * * *" --time-zone "Asia/Tokyo" `
  --uri "https://run.googleapis.com/v2/projects/$PROJECT/locations/$REGION/jobs/mihon-etl-daily:run" `
  --http-method POST `
  --oauth-service-account-email "scheduler-invoker@$PROJECT.iam.gserviceaccount.com"
