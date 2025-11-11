# End-to-End Test Script for FlightSeer API
# Tests all major endpoints and features

param(
    [string]$APIEndpoint = "https://<YOUR-API-ID>.execute-api.<REGION>.amazonaws.com/prod",
    [string]$Username = "<YOUR-TEST-USERNAME>",
    [string]$Password = "<YOUR-TEST-PASSWORD>",
    [string]$UserPoolId = "<YOUR-USER-POOL-ID>",
    [string]$ClientId = "<YOUR-CLIENT-ID>",
    [string]$Region = "us-west-2"
)

Write-Host "🧪 FlightSeer End-to-End Test Suite" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

# Install required modules if not present
if (-not (Get-Module -ListAvailable -Name AWSPowerShell)) {
    Write-Host "Installing AWS PowerShell module..." -ForegroundColor Yellow
    Install-Module -Name AWSPowerShell -Force -Scope CurrentUser
}

# Function to authenticate and get ID token
function Get-AuthToken {
    Write-Host "🔐 Authenticating..." -ForegroundColor Yellow
    
    try {
        # Use AWS CLI to authenticate (simpler than PowerShell SDK)
        $authResult = aws cognito-idp initiate-auth `
            --auth-flow USER_PASSWORD_AUTH `
            --client-id $ClientId `
            --auth-parameters "USERNAME=$Username,PASSWORD=$Password" `
            --region $Region 2>&1
        
        if ($LASTEXITCODE -ne 0) {
            Write-Host "❌ Authentication failed: $authResult" -ForegroundColor Red
            return $null
        }
        
        $authJson = $authResult | ConvertFrom-Json
        $idToken = $authJson.AuthenticationResult.IdToken
        
        Write-Host "✅ Authentication successful!" -ForegroundColor Green
        return $idToken
    } catch {
        Write-Host "❌ Authentication error: $_" -ForegroundColor Red
        return $null
    }
}

# Function to make API request
function Invoke-FlightSeerAPI {
    param(
        [string]$Method,
        [string]$Path,
        [hashtable]$Body = $null,
        [string]$Token
    )
    
    $headers = @{
        "Authorization" = "Bearer $Token"
        "Content-Type" = "application/json"
    }
    
    $uri = "$APIEndpoint$Path"
    
    try {
        if ($Body) {
            $bodyJson = $Body | ConvertTo-Json -Depth 10
            $response = Invoke-RestMethod -Uri $uri -Method $Method -Headers $headers -Body $bodyJson
        } else {
            $response = Invoke-RestMethod -Uri $uri -Method $Method -Headers $headers
        }
        return @{ Success = $true; Data = $response }
    } catch {
        return @{ Success = $false; Error = $_.Exception.Message; StatusCode = $_.Exception.Response.StatusCode.value__ }
    }
}

# Get authentication token
$token = Get-AuthToken
if (-not $token) {
    Write-Host "❌ Cannot proceed without authentication" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Test 1: Get Students
Write-Host "📋 Test 1: Get Students" -ForegroundColor Cyan
$result = Invoke-FlightSeerAPI -Method "GET" -Path "/students" -Token $token
if ($result.Success) {
    $studentCount = $result.Data.data.Count
    Write-Host "   ✅ Found $studentCount students" -ForegroundColor Green
    if ($studentCount -gt 0) {
        $testStudentId = $result.Data.data[0].id
        Write-Host "   📝 Using student: $($result.Data.data[0].name) ($testStudentId)" -ForegroundColor Gray
    }
} else {
    Write-Host "   ❌ Failed: $($result.Error)" -ForegroundColor Red
    exit 1
}

Write-Host ""

# Test 2: Get Bookings
Write-Host "📋 Test 2: Get Bookings" -ForegroundColor Cyan
$result = Invoke-FlightSeerAPI -Method "GET" -Path "/bookings" -Token $token
if ($result.Success) {
    $bookingCount = $result.Data.data.Count
    Write-Host "   ✅ Found $bookingCount bookings" -ForegroundColor Green
} else {
    Write-Host "   ❌ Failed: $($result.Error)" -ForegroundColor Red
}

Write-Host ""

# Test 3: Check Weather (LAX coordinates)
Write-Host "🌤️  Test 3: Check Weather (LAX: 33.9425, -118.4081)" -ForegroundColor Cyan
$result = Invoke-FlightSeerAPI -Method "GET" -Path "/weather/33.9425/-118.4081?trainingLevel=Student" -Token $token
if ($result.Success) {
    $weather = $result.Data.data
    Write-Host "   ✅ Weather data retrieved:" -ForegroundColor Green
    Write-Host "      Location: $($weather.location.latitude), $($weather.location.longitude)" -ForegroundColor Gray
    Write-Host "      Visibility: $($weather.visibility) mi" -ForegroundColor Gray
    Write-Host "      Wind: $([math]::Round($weather.windSpeed, 1)) kt @ $($weather.windDirection)°" -ForegroundColor Gray
    Write-Host "      Conditions: $($weather.conditions)" -ForegroundColor Gray
    Write-Host "      Temperature: $($weather.temperature)°F" -ForegroundColor Gray
} else {
    Write-Host "   ❌ Failed: $($result.Error)" -ForegroundColor Red
    if ($result.StatusCode -eq 500) {
        Write-Host "   ⚠️  WeatherAPI key may not be configured correctly" -ForegroundColor Yellow
    }
}

Write-Host ""

# Test 4: Get Conflicts
Write-Host "⚠️  Test 4: Get Conflicts" -ForegroundColor Cyan
$result = Invoke-FlightSeerAPI -Method "GET" -Path "/conflicts" -Token $token
if ($result.Success) {
    $conflictCount = $result.Data.data.Count
    Write-Host "   ✅ Found $conflictCount conflicts" -ForegroundColor Green
    if ($conflictCount -gt 0) {
        $unresolved = ($result.Data.data | Where-Object { -not $_.resolved }).Count
        Write-Host "   📊 Unresolved: $unresolved" -ForegroundColor Gray
    }
} else {
    Write-Host "   ❌ Failed: $($result.Error)" -ForegroundColor Red
}

Write-Host ""

# Test 5: Get TFRs
Write-Host "🚫 Test 5: Get TFRs" -ForegroundColor Cyan
$result = Invoke-FlightSeerAPI -Method "GET" -Path "/tfrs" -Token $token
if ($result.Success) {
    $tfrCount = $result.Data.data.Count
    Write-Host "   ✅ Found $tfrCount TFRs" -ForegroundColor Green
} else {
    Write-Host "   ❌ Failed: $($result.Error)" -ForegroundColor Red
}

Write-Host ""

# Test 6: Create a test booking (if we have a student)
if ($testStudentId) {
    Write-Host "📅 Test 6: Create Test Booking" -ForegroundColor Cyan
    $futureDate = (Get-Date).AddHours(24).ToString("yyyy-MM-ddTHH:mm:ss")
    $testBooking = @{
        studentId = $testStudentId
        scheduledDate = $futureDate
        departureLocation = @{
            latitude = 33.9425
            longitude = -118.4081
            name = "Los Angeles International Airport (LAX)"
        }
        instructorName = "Test Instructor"
        aircraftId = "N12345"
        notes = "End-to-end test booking"
    }
    
    $result = Invoke-FlightSeerAPI -Method "POST" -Path "/bookings" -Body $testBooking -Token $token
    if ($result.Success) {
        $bookingId = $result.Data.data.id
        Write-Host "   ✅ Created booking: $bookingId" -ForegroundColor Green
        Write-Host "   📝 Scheduled: $futureDate" -ForegroundColor Gray
        Write-Host "   ⚠️  Scheduler will check this booking in the next hour" -ForegroundColor Yellow
    } else {
        Write-Host "   ❌ Failed: $($result.Error)" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "✅ Test Suite Complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "1. Check CloudWatch logs for scheduler execution" -ForegroundColor Gray
Write-Host "2. Verify conflicts are detected for the test booking" -ForegroundColor Gray
Write-Host "3. Test AI rescheduling in the frontend" -ForegroundColor Gray



