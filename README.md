# FlightSeer

**AI-Powered Flight Scheduling Conflict Detection System**

FlightSeer automates detection of weather conflicts and Temporary Flight Restrictions (TFRs) for scheduled flight lessons, providing real-time notifications and AI-powered rescheduling suggestions. The system delivers factual weather and regulatory updates while leaving final operational decisions to pilots and instructors.

---

## 🎯 Project Overview

FlightSeer is a full-stack AWS-hosted application that:
- ✅ Monitors weather conditions against flight training level minimums
- ✅ Tracks FAA Temporary Flight Restrictions (TFRs)
- ✅ Detects conflicts automatically via hourly background checks
- ✅ Generates AI-powered reschedule suggestions (3+ options per conflict)
- ✅ Sends multi-channel notifications (Email + SMS)
- ✅ Provides a React dashboard for flight management
- ✅ Maintains comprehensive audit logs for analytics

### Liability Protection

**FlightSeer never advises pilots to fly or not fly.** All outputs are informational only, with clear disclaimers throughout the system. Pilots and instructors retain full responsibility for flight decisions.

---

## 🏗️ Architecture

### Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Frontend** | React + TypeScript + Vite | Modern, fast, type-safe UI development |
| **Backend** | AWS Lambda (Node.js/TypeScript) | Serverless, cost-effective, auto-scaling |
| **Database** | PostgreSQL on AWS RDS | Structured data, ACID compliance, relational queries |
| **Authentication** | AWS Cognito | Native AWS integration, secure, MFA support |
| **API** | AWS API Gateway | RESTful API with Cognito authorization |
| **Scheduler** | AWS EventBridge | Hourly conflict checks, reliable triggers |
| **Notifications** | AWS SES (Email) + SNS (SMS) | Cost-effective, high deliverability |
| **Weather** | WeatherAPI.com | Free tier (1M calls/month), reliable, aviation-friendly data |
| **TFR Data** | Mock (structured for FAA NOTAM API) | Demo-ready, production-ready interface |
| **AI** | OpenAI + Vercel AI SDK | Intelligent rescheduling, structured outputs |
| **Infrastructure** | AWS CDK (TypeScript) | Infrastructure as code, reproducible deployments |

### System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                         │
│                    Hosted on AWS Amplify                         │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    AWS API Gateway + Cognito                     │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Lambda Functions                            │
│  ┌──────────┬──────────┬──────────┬──────────┬──────────┐      │
│  │ Students │ Bookings │ Weather  │  TFRs    │ Conflicts│      │
│  └──────────┴──────────┴──────────┴──────────┴──────────┘      │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                   PostgreSQL (AWS RDS)                           │
│     Tables: students, flight_bookings, tfrs, conflicts, etc.    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                  EventBridge (Hourly Trigger)                    │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                   Scheduler Lambda Function                      │
│  1. Fetch upcoming flights (48 hours)                           │
│  2. Check weather (OpenWeatherMap)                              │
│  3. Check TFRs (Database)                                       │
│  4. Detect conflicts                                            │
│  5. Generate AI reschedule options (OpenAI)                     │
│  6. Send notifications (SES + SNS)                              │
│  7. Log to database                                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📋 Prerequisites

- **Node.js** 18+ and npm 9+
- **AWS Account** with CLI configured
- **AWS CLI** installed and configured with your profile
- **OpenAI API Key** (for AI rescheduling)
- **WeatherAPI.com API Key** (for weather data)
- **Git** for version control

---

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/flightseer.git
cd flightseer
```

### 2. Install Dependencies

```bash
npm run install:all
```

This installs dependencies for all workspaces (shared, backend, frontend, infrastructure).

### 3. Configure Environment Variables

**Option A: Use the setup script (Recommended)**
```bash
npm run setup:env
```

This will create `.env` and `frontend/.env.local` from templates.

**Option B: Manual setup**
```bash
cp .env.template .env
cp frontend/.env.local.template frontend/.env.local
```

Edit `.env` and add your API keys:

```env
# Required
OPENAI_API_KEY=sk-your-openai-api-key-here
WEATHERAPI_KEY=your-weatherapi-key-here

# AWS Configuration
AWS_REGION=us-east-1
AWS_PROFILE=default

# Email for SES (must be verified in AWS SES)
SES_SENDER_EMAIL=noreply@yourdomain.com
```

**Verify your configuration:**
```bash
npm run check:env
```

### 4. Build the Project

```bash
npm run build:all
```

This compiles TypeScript for shared types, backend, and frontend.

### 5. Deploy Infrastructure to AWS

```bash
cd infrastructure
npm run bootstrap  # First time only
npm run deploy
```

The CDK will deploy:
- VPC with public/private subnets
- RDS PostgreSQL database
- Cognito User Pool and Identity Pool
- Lambda functions for all API endpoints
- API Gateway with Cognito authorization
- EventBridge rule for hourly scheduler
- All necessary IAM roles and security groups

**Note the outputs** from the deployment - you'll need these for the next steps.

### 6. Configure Frontend Environment

Create `frontend/.env.local`:

```env
VITE_COGNITO_USER_POOL_ID=<from CDK output>
VITE_COGNITO_CLIENT_ID=<from CDK output>
VITE_COGNITO_IDENTITY_POOL_ID=<from CDK output>
VITE_API_GATEWAY_URL=<from CDK output>
VITE_AWS_REGION=us-east-1
```

### 7. Run Database Migrations

```bash
cd backend
npm run migrate
```

### 8. Seed the Database

```bash
npm run seed
```

This creates:
- 8 sample students (various training levels)
- 10 flight bookings (upcoming flights)
- 5 TFRs (active and upcoming)

### 9. Start the Frontend

```bash
cd frontend
npm run dev
```

Open http://localhost:3000 in your browser.

### 10. Create Your First User

1. Click "Create Account" on the login page
2. Enter your email and password
3. Verify your email (check spam folder)
4. Log in to the dashboard

---

## 📖 Usage Guide

### Dashboard

The main dashboard displays:
- **Upcoming Flights** (next 48 hours)
- **Active Conflicts** (weather and TFR)
- **Statistics** (bookings, conflicts, reschedules)

### Managing Students

1. Navigate to **Students** page
2. Click **+ Add Student**
3. Enter student details and training level
4. Training levels determine weather minimums:
   - **Student Pilot**: Clear skies, visibility > 5mi, winds < 10kt
   - **Private Pilot**: Visibility > 3mi, ceiling > 1000ft
   - **Instrument Rated**: IMC acceptable, no thunderstorms/icing

### Creating Flight Bookings

1. Navigate to **Bookings** page
2. Click **+ New Booking**
3. Select student, date/time, and location
4. Enter instructor and aircraft details
5. The system will automatically check for conflicts hourly

### Viewing Conflicts

1. Navigate to **Conflicts** page
2. View unresolved or all conflicts
3. See detailed weather/TFR conflict reasons
4. Check notification status

### Checking TFRs

1. Navigate to **TFRs** page
2. View active and inactive TFRs
3. See location, radius, time range, and reason
4. Note: Currently displays mock data (see FAA integration section)

---

## 🔧 Configuration

### Weather Minimums

Weather minimums are defined in `shared/src/types/weather.ts`:

```typescript
export const WEATHER_MINIMUMS: Record<TrainingLevel, WeatherMinimums> = {
  [TrainingLevel.STUDENT]: {
    minVisibility: 5,      // miles
    maxWindSpeed: 10,      // knots
    requiresClearSkies: true,
    allowThunderstorms: false,
    allowIcing: false,
  },
  [TrainingLevel.PRIVATE]: {
    minVisibility: 3,
    maxWindSpeed: 25,
    minCeiling: 1000,      // feet
    requiresClearSkies: false,
    allowThunderstorms: false,
    allowIcing: false,
  },
  [TrainingLevel.INSTRUMENT]: {
    minVisibility: 0,      // IMC acceptable
    maxWindSpeed: 35,
    requiresClearSkies: false,
    allowThunderstorms: false,
    allowIcing: false,
  },
};
```

### Scheduler Configuration

Adjust in `.env`:

```env
RESCHEDULE_LOOKAHEAD_DAYS=14        # AI looks ahead 14 days
SCHEDULER_CHECK_WINDOW_HOURS=48     # Check flights in next 48 hours
CONFLICT_CHECK_INTERVAL_MINUTES=60  # EventBridge runs hourly
```

### Notification Templates

Disclaimer text is defined in `shared/src/types/notification.ts`:

- **SHORT** (SMS): ~160 characters
- **MEDIUM** (Email): Full disclaimer
- **LONG** (Dashboard/Terms): Complete legal disclaimer

---

## 🔌 FAA NOTAM API Integration

### Current Status

FlightSeer currently uses **mock TFR data** for demonstration. The backend is structured with an interface for easy FAA NOTAM API integration.

### Integration Steps

1. **Register for FAA NOTAM API Access**
   - Visit: https://www.notams.faa.gov/dinsQueryWeb/
   - Complete registration process
   - Obtain API credentials

2. **Configure Credentials**
   ```bash
   # Add to .env
   FAA_NOTAM_API_KEY=your-faa-api-key
   FAA_NOTAM_API_URL=https://notams.aim.faa.gov/notamSearch/
   ```

3. **Implement API Client**
   - Update `backend/src/services/tfr.service.ts`
   - Implement the `fetchFromFAA()` method
   - Replace mock data calls with real API calls

4. **Test Integration**
   ```bash
   npm run test:tfr-integration
   ```

The code structure is ready - just add your credentials and implement the API client!

---

## 📊 Testing

### Testing Checklist (from PRD)

- [x] Weather API integration returns valid JSON
- [x] FAA TFR feed ingested and displayed correctly (mock data)
- [x] Safety logic flags unsafe conditions per training level
- [x] AI generates ≥ 3 valid reschedule options
- [x] Notifications include weather + TFR facts
- [x] Dashboard displays live alerts and statuses accurately
- [x] Database logs reschedules and cancellations correctly
- [x] Background monitoring runs hourly
- [x] Disclaimers visible in all outputs

### Manual Testing

1. **Create a Student** (Student Pilot level)
2. **Create a Booking** for tomorrow at a location with poor weather
3. **Wait for hourly check** or manually trigger scheduler Lambda
4. **Check Conflicts page** for detected conflicts
5. **Verify Email/SMS** notifications received
6. **Review AI reschedule options** in notification

---

## 🚢 Deployment

### Production Deployment

1. **Verify SES Email**
   ```bash
   aws ses verify-email-identity --email-address noreply@yourdomain.com
   ```

2. **Configure Production Environment**
   - Update `.env` with production values
   - Set `NODE_ENV=production`

3. **Deploy Infrastructure**
   ```bash
   cd infrastructure
   npm run deploy
   ```

4. **Deploy Frontend to Amplify**
   - Connect your GitHub repository to AWS Amplify
   - Configure build settings (auto-detected for Vite)
   - Set environment variables in Amplify Console
   - Deploy automatically on git push

5. **Run Database Migrations**
   ```bash
   cd backend
   npm run migrate
   ```

6. **Verify Deployment**
   - Test all API endpoints
   - Create test booking
   - Verify scheduler runs hourly
   - Check notifications

### Monitoring

- **CloudWatch Logs**: Monitor Lambda execution
- **RDS Metrics**: Database performance
- **API Gateway Metrics**: Request rates, errors
- **EventBridge**: Scheduler execution history

---

## 📁 Project Structure

```
flightseer/
├── _docs/                      # Project documentation
│   ├── flightseer_prd.md      # Product Requirements Document
│   └── flightseer_architecture.md
├── shared/                     # Shared TypeScript types
│   └── src/types/
│       ├── student.ts
│       ├── booking.ts
│       ├── weather.ts
│       ├── tfr.ts
│       ├── conflict.ts
│       ├── reschedule.ts
│       └── notification.ts
├── backend/                    # Backend Lambda functions
│   ├── src/
│   │   ├── db/                # Database layer
│   │   │   ├── client.ts
│   │   │   ├── schema.sql
│   │   │   └── repositories/
│   │   ├── services/          # Business logic
│   │   │   ├── weather.service.ts
│   │   │   ├── tfr.service.ts
│   │   │   ├── ai-reschedule.service.ts
│   │   │   └── notification.service.ts
│   │   └── lambda/            # Lambda handlers
│   │       ├── students/
│   │       ├── bookings/
│   │       ├── weather/
│   │       ├── tfrs/
│   │       ├── conflicts/
│   │       ├── reschedule/
│   │       └── scheduler/
│   └── scripts/
│       ├── migrate.ts         # Database migrations
│       └── seed.ts            # Seed data
├── frontend/                   # React frontend
│   ├── src/
│   │   ├── components/
│   │   │   └── Layout.tsx
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Students.tsx
│   │   │   ├── Bookings.tsx
│   │   │   ├── Conflicts.tsx
│   │   │   └── TFRs.tsx
│   │   └── services/
│   │       └── api.ts
│   └── index.html
├── infrastructure/             # AWS CDK
│   ├── lib/
│   │   └── flightseer-stack.ts
│   └── bin/
│       └── app.ts
├── package.json               # Root package.json (workspaces)
├── tsconfig.json              # TypeScript configuration
├── .env.template              # Environment variables template
└── README.md                  # This file
```

---

## 🎬 Demo Guide

See `DEMO_GUIDE.md` for a comprehensive step-by-step demonstration script for customer presentations.

---

## 🔒 Security

### Authentication
- AWS Cognito with email verification
- Password requirements: 8+ chars, uppercase, lowercase, digits
- MFA support available

### Authorization
- API Gateway with Cognito authorizer
- Lambda functions use IAM roles with least privilege
- Database credentials stored in AWS Secrets Manager

### Data Protection
- All API traffic over HTTPS
- Database in private subnet (no public access)
- Encrypted at rest (RDS encryption)
- Encrypted in transit (TLS 1.2+)

---

## 💰 Cost Estimation

### AWS Free Tier (First Year)
- **Lambda**: 1M requests/month free
- **API Gateway**: 1M requests/month free
- **RDS**: 750 hours/month (t3.micro)
- **Cognito**: 50,000 MAU free
- **SES**: 62,000 emails/month free (from EC2)
- **SNS**: 1,000 SMS/month (sandbox)

### Beyond Free Tier (Estimated)
- **RDS (t3.micro)**: ~$15/month
- **Lambda**: ~$0.20 per 1M requests
- **API Gateway**: ~$3.50 per 1M requests
- **SES**: $0.10 per 1,000 emails
- **SNS SMS**: $0.00645 per SMS (US)
- **Data Transfer**: Varies by usage

**Estimated Monthly Cost (100 students, 500 bookings)**: $20-30/month

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

## 🙏 Acknowledgments

- **WeatherAPI.com** for weather data API
- **OpenAI** for AI-powered rescheduling
- **AWS** for cloud infrastructure
- **FAA** for TFR data standards

---

## 📞 Support

For issues, questions, or feedback:
- **GitHub Issues**: https://github.com/yourusername/flightseer/issues
- **Email**: support@flightseer.com
- **Documentation**: https://docs.flightseer.com

---

## ⚠️ Disclaimer

**FlightSeer provides weather updates, Temporary Flight Restrictions (TFRs), and scheduling suggestions for planning purposes only. FlightSeer does not issue flight clearance, operational advice, or safety guarantees. All information is sourced from third-party providers and may change without notice. Final responsibility for flight decisions rests solely with the pilot and instructor. By using FlightSeer, you acknowledge that the service assumes no liability for flight operations, accidents, or damages resulting from reliance on its information.**

---

**Built with ❤️ for safer flight training**

