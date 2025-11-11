# GitHub Actions Workflows

This directory contains CI/CD workflows for FlightSeer.

## Workflows

### `deploy.yml`

Automated deployment workflow that:
- Builds and tests the codebase
- Deploys infrastructure via AWS CDK
- Handles frontend deployment

**Triggers:**
- Push to `main` branch
- Manual trigger via GitHub Actions UI

## Required Secrets

Configure these secrets in GitHub repository settings:

### AWS Credentials
- `AWS_ACCESS_KEY_ID` - AWS access key with deployment permissions
- `AWS_SECRET_ACCESS_KEY` - AWS secret access key
- `AWS_ACCOUNT_ID` - Your AWS account ID (for CDK bootstrap)

### API Keys
- `OPENAI_API_KEY` - OpenAI API key for AI rescheduling
- `WEATHERAPI_KEY` - WeatherAPI.com key for weather data

### Optional
- `ALARM_EMAIL` - Email address for CloudWatch alarm notifications

## Setup Instructions

1. **Create AWS IAM User for CI/CD**
   ```bash
   # Create user with programmatic access
   aws iam create-user --user-name flightseer-ci-cd
   
   # Attach policies (or create custom policy)
   aws iam attach-user-policy --user-name flightseer-ci-cd --policy-arn arn:aws:iam::aws:policy/PowerUserAccess
   ```

2. **Get Access Keys**
   ```bash
   aws iam create-access-key --user-name flightseer-ci-cd
   ```

3. **Add Secrets to GitHub**
   - Go to repository Settings > Secrets and variables > Actions
   - Add each secret listed above

4. **Get AWS Account ID**
   ```bash
   aws sts get-caller-identity --query Account --output text
   ```

5. **Test the Workflow**
   - Push to `main` branch or manually trigger via Actions tab

## Workflow Steps

1. **Build and Test**
   - Checks out code
   - Installs dependencies
   - Lints code
   - Builds all workspaces

2. **Deploy Infrastructure**
   - Configures AWS credentials
   - Bootstraps CDK (if needed)
   - Shows CDK diff
   - Deploys infrastructure

3. **Deploy Frontend**
   - Builds frontend
   - Note: Currently deployed via CDK, but ready for Amplify integration

## Manual Deployment

You can also deploy manually:

```bash
# Build
npm run build:all

# Deploy infrastructure
cd infrastructure
npm run deploy
```

## Troubleshooting

### CDK Bootstrap Error
If you see "CDK toolkit stack not found", the bootstrap step will run automatically.

### Lambda Bundle Error
If Lambda bundling fails, check that `backend/scripts/bundle-lambdas.js` exists and is executable.

### Permission Errors
Ensure the IAM user has permissions for:
- CloudFormation (CDK)
- Lambda
- API Gateway
- RDS
- S3
- CloudFront
- CloudWatch
- IAM (for role creation)

## Future Enhancements

- [ ] Add unit tests to build step
- [ ] Add integration tests
- [ ] Add deployment approval gates
- [ ] Add rollback on failure
- [ ] Add Slack/Discord notifications
- [ ] Add deployment status badges



