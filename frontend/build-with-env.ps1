# Build script with environment variables
# Set these values from your CDK deployment outputs
$env:VITE_API_GATEWAY_URL = "https://<YOUR-API-ID>.execute-api.<REGION>.amazonaws.com/prod/"
$env:VITE_COGNITO_USER_POOL_ID = "<YOUR-USER-POOL-ID>"
$env:VITE_COGNITO_CLIENT_ID = "<YOUR-CLIENT-ID>"
$env:VITE_COGNITO_IDENTITY_POOL_ID = "<YOUR-IDENTITY-POOL-ID>"
$env:VITE_AWS_REGION = "us-west-2"

Write-Host "Building frontend with environment variables..."
npm run build

Write-Host "Build complete!"

