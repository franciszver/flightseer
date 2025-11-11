# Update Secrets Manager with API keys
# Usage: .\update-api-keys.ps1 -WeatherAPIKey "your-key" -OpenAIKey "your-key"

param(
    [string]$WeatherAPIKey = "",
    [string]$OpenAIKey = ""
)

$secretName = "flightseer/api-keys"
$region = "us-west-2"

# Get keys from environment variables if not provided
if ([string]::IsNullOrEmpty($WeatherAPIKey)) {
    $WeatherAPIKey = $env:WEATHERAPI_KEY
}

if ([string]::IsNullOrEmpty($OpenAIKey)) {
    $OpenAIKey = $env:OPENAI_API_KEY
}

# Create secret value as JSON
$secretValue = @{
    WEATHERAPI_KEY = if ($WeatherAPIKey) { $WeatherAPIKey } else { "" }
    OPENAI_API_KEY = if ($OpenAIKey) { $OpenAIKey } else { "" }
} | ConvertTo-Json -Compress

Write-Host "Updating secret: $secretName"
Write-Host "Region: $region"

# Try to update the secret
$result = aws secretsmanager update-secret `
    --secret-id $secretName `
    --secret-string $secretValue `
    --region $region 2>&1

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Secret updated successfully!"
} else {
    Write-Host "Error updating secret. Attempting to create it..."
    $createResult = aws secretsmanager create-secret `
        --name $secretName `
        --secret-string $secretValue `
        --region $region 2>&1
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Secret created successfully!"
    } else {
        Write-Host "Error creating secret: $createResult"
        exit 1
    }
}
