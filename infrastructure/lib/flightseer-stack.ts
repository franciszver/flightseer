import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cloudwatch_actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import { Construct } from 'constructs';

export class FlightSeerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ========== VPC ==========
    const vpc = new ec2.Vpc(this, 'FlightSeerVPC', {
      maxAzs: 2,
      natGateways: 1,
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
        },
        {
          cidrMask: 24,
          name: 'Private',
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
        {
          cidrMask: 28,
          name: 'Database',
          subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
        },
      ],
    });

    // ========== Secrets Manager ==========
    const dbPassword = new secretsmanager.Secret(this, 'DBPassword', {
      secretName: 'flightseer/db-password',
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: 'flightseer_admin' }),
        generateStringKey: 'password',
        excludePunctuation: true,
        includeSpace: false,
        passwordLength: 32,
      },
    });

    const apiKeys = new secretsmanager.Secret(this, 'APIKeys', {
      secretName: 'flightseer/api-keys',
      secretStringValue: cdk.SecretValue.unsafePlainText(
        JSON.stringify({
          OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
          WEATHERAPI_KEY: process.env.WEATHERAPI_KEY || '',
        })
      ),
    });

    // ========== RDS PostgreSQL ==========
    const dbSecurityGroup = new ec2.SecurityGroup(this, 'DBSecurityGroup', {
      vpc,
      description: 'Security group for FlightSeer RDS database',
      allowAllOutbound: false,
    });

    const database = new rds.DatabaseInstance(this, 'FlightSeerDB', {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_15,
      }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
      },
      securityGroups: [dbSecurityGroup],
      databaseName: 'flightseer',
      credentials: rds.Credentials.fromSecret(dbPassword),
      allocatedStorage: 20,
      maxAllocatedStorage: 100,
      backupRetention: cdk.Duration.days(7),
      deleteAutomatedBackups: false,
      removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
      deletionProtection: true,
    });

    // ========== Cognito User Pool ==========
    const userPool = new cognito.UserPool(this, 'FlightSeerUserPool', {
      userPoolName: 'flightseer-users',
      selfSignUpEnabled: true,
      signInAliases: {
        email: true,
        username: true,
      },
      autoVerify: {
        email: true,
      },
      standardAttributes: {
        email: {
          required: true,
          mutable: true,
        },
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const userPoolClient = userPool.addClient('FlightSeerWebClient', {
      authFlows: {
        userPassword: true,
        userSrp: true,
      },
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
          implicitCodeGrant: true,
        },
        scopes: [cognito.OAuthScope.EMAIL, cognito.OAuthScope.OPENID, cognito.OAuthScope.PROFILE],
      },
    });

    const identityPool = new cognito.CfnIdentityPool(this, 'FlightSeerIdentityPool', {
      identityPoolName: 'flightseer-identity-pool',
      allowUnauthenticatedIdentities: false,
      cognitoIdentityProviders: [
        {
          clientId: userPoolClient.userPoolClientId,
          providerName: userPool.userPoolProviderName,
        },
      ],
    });

    // ========== Lambda Layer for Dependencies ==========
    const lambdaSecurityGroup = new ec2.SecurityGroup(this, 'LambdaSecurityGroup', {
      vpc,
      description: 'Security group for FlightSeer Lambda functions',
      allowAllOutbound: true,
    });

    dbSecurityGroup.addIngressRule(
      lambdaSecurityGroup,
      ec2.Port.tcp(5432),
      'Allow Lambda to access RDS'
    );

    // Lambda environment variables
    const lambdaEnvironment = {
      DATABASE_HOST: database.dbInstanceEndpointAddress,
      DATABASE_PORT: database.dbInstanceEndpointPort,
      DATABASE_NAME: 'flightseer',
      DATABASE_USER: 'flightseer_admin',
      RESCHEDULE_LOOKAHEAD_DAYS: '14',
      SCHEDULER_CHECK_WINDOW_HOURS: '48',
      SES_SENDER_EMAIL: process.env.SES_SENDER_EMAIL || 'noreply@flightseer.com',
      SNS_SMS_SENDER_ID: 'FlightSeer',
    };

    // ========== Lambda Functions ==========
    // Students API
    const listStudentsFunction = new lambda.Function(this, 'ListStudentsFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'students/list.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    const createStudentFunction = new lambda.Function(this, 'CreateStudentFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'students/create.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    const getStudentFunction = new lambda.Function(this, 'GetStudentFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'students/get.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    // Bookings API
    const listBookingsFunction = new lambda.Function(this, 'ListBookingsFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'bookings/list.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    const createBookingFunction = new lambda.Function(this, 'CreateBookingFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'bookings/create.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    const updateBookingFunction = new lambda.Function(this, 'UpdateBookingFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'bookings/update.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    // Weather API
    const checkWeatherFunction = new lambda.Function(this, 'CheckWeatherFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'weather/check.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    // TFR API
    const listTFRsFunction = new lambda.Function(this, 'ListTFRsFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'tfrs/list.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    const checkTFRFunction = new lambda.Function(this, 'CheckTFRFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'tfrs/check.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    // Conflicts API
    const listConflictsFunction = new lambda.Function(this, 'ListConflictsFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'conflicts/list.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(30),
    });

    // Reschedule API
    const generateRescheduleFunction = new lambda.Function(this, 'GenerateRescheduleFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'reschedule/generate.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.seconds(60),
      memorySize: 512,
    });

    // Scheduler Lambda
    const schedulerFunction = new lambda.Function(this, 'SchedulerFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'scheduler/check-conflicts.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(5),
      memorySize: 512,
    });

    // Admin Lambda Functions (for database setup)
    const migrateFunction = new lambda.Function(this, 'MigrateFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'admin/migrate.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(2),
      memorySize: 512,
    });

    const seedFunction = new lambda.Function(this, 'SeedFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'admin/seed.handler',
      code: lambda.Code.fromAsset('../backend/lambda-bundle'),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [lambdaSecurityGroup],
      environment: lambdaEnvironment,
      timeout: cdk.Duration.minutes(2),
      memorySize: 512,
    });

    // Grant secrets access to Lambda functions
    const allLambdas = [
      listStudentsFunction,
      createStudentFunction,
      getStudentFunction,
      listBookingsFunction,
      createBookingFunction,
      updateBookingFunction,
      checkWeatherFunction,
      listTFRsFunction,
      checkTFRFunction,
      listConflictsFunction,
      generateRescheduleFunction,
      schedulerFunction,
      migrateFunction,
      seedFunction,
    ];

    allLambdas.forEach((fn) => {
      dbPassword.grantRead(fn);
      apiKeys.grantRead(fn);
    });

    // Grant SES and SNS permissions to notification-sending functions
    [schedulerFunction, generateRescheduleFunction].forEach((fn) => {
      fn.addToRolePolicy(
        new iam.PolicyStatement({
          actions: ['ses:SendEmail', 'ses:SendRawEmail'],
          resources: ['*'],
        })
      );
      fn.addToRolePolicy(
        new iam.PolicyStatement({
          actions: ['sns:Publish'],
          resources: ['*'],
        })
      );
    });

    // ========== EventBridge Rule for Scheduler ==========
    const schedulerRule = new events.Rule(this, 'SchedulerRule', {
      schedule: events.Schedule.rate(cdk.Duration.hours(1)),
      description: 'Trigger FlightSeer conflict checker hourly',
    });

    schedulerRule.addTarget(new targets.LambdaFunction(schedulerFunction));

    // ========== API Gateway ==========
    const api = new apigateway.RestApi(this, 'FlightSeerAPI', {
      restApiName: 'FlightSeer API',
      description: 'API for FlightSeer flight scheduling system',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    // Cognito Authorizer
    const authorizer = new apigateway.CognitoUserPoolsAuthorizer(this, 'APIAuthorizer', {
      cognitoUserPools: [userPool],
    });

    // Students endpoints
    const students = api.root.addResource('students');
    students.addMethod('GET', new apigateway.LambdaIntegration(listStudentsFunction), {
      authorizer,
    });
    students.addMethod('POST', new apigateway.LambdaIntegration(createStudentFunction), {
      authorizer,
    });

    const student = students.addResource('{id}');
    student.addMethod('GET', new apigateway.LambdaIntegration(getStudentFunction), {
      authorizer,
    });

    // Bookings endpoints
    const bookings = api.root.addResource('bookings');
    bookings.addMethod('GET', new apigateway.LambdaIntegration(listBookingsFunction), {
      authorizer,
    });
    bookings.addMethod('POST', new apigateway.LambdaIntegration(createBookingFunction), {
      authorizer,
    });

    const booking = bookings.addResource('{id}');
    booking.addMethod('PATCH', new apigateway.LambdaIntegration(updateBookingFunction), {
      authorizer,
    });

    // Weather endpoints
    const weather = api.root.addResource('weather');
    const weatherLocation = weather.addResource('{lat}').addResource('{lon}');
    weatherLocation.addMethod('GET', new apigateway.LambdaIntegration(checkWeatherFunction), {
      authorizer,
    });

    // TFR endpoints
    const tfrs = api.root.addResource('tfrs');
    tfrs.addMethod('GET', new apigateway.LambdaIntegration(listTFRsFunction), {
      authorizer,
    });

    const tfrCheck = tfrs.addResource('check');
    tfrCheck.addMethod('GET', new apigateway.LambdaIntegration(checkTFRFunction), {
      authorizer,
    });

    // Conflicts endpoints
    const conflicts = api.root.addResource('conflicts');
    conflicts.addMethod('GET', new apigateway.LambdaIntegration(listConflictsFunction), {
      authorizer,
    });

    // Reschedule endpoints
    const reschedule = api.root.addResource('reschedule');
    const rescheduleGenerate = reschedule.addResource('generate');
    rescheduleGenerate.addMethod(
      'POST',
      new apigateway.LambdaIntegration(generateRescheduleFunction),
      {
        authorizer,
      }
    );

    // Admin endpoints (no auth required for initial setup)
    const admin = api.root.addResource('admin');
    const adminMigrate = admin.addResource('migrate');
    adminMigrate.addMethod('POST', new apigateway.LambdaIntegration(migrateFunction));
    
    const adminSeed = admin.addResource('seed');
    adminSeed.addMethod('POST', new apigateway.LambdaIntegration(seedFunction));

    // ========== Frontend Hosting (S3 + CloudFront) ==========
    const frontendBucket = new s3.Bucket(this, 'FlightSeerFrontendBucket', {
      bucketName: `flightseer-frontend-${this.account}-${this.region}`,
      publicReadAccess: false,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // CloudFront Origin Access Identity for S3
    const originAccessIdentity = new cloudfront.OriginAccessIdentity(this, 'FlightSeerOAI', {
      comment: 'OAI for FlightSeer frontend',
    });
    
    // Grant CloudFront OAI read access to the bucket
    frontendBucket.grantRead(originAccessIdentity);

    // CloudFront Distribution
    const distribution = new cloudfront.Distribution(this, 'FlightSeerFrontendDistribution', {
      defaultBehavior: {
        origin: new origins.S3Origin(frontendBucket, {
          originAccessIdentity,
        }),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        compress: true,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.minutes(5),
        },
      ],
    });

    // Deploy frontend build to S3
    new s3deploy.BucketDeployment(this, 'FlightSeerFrontendDeployment', {
      sources: [s3deploy.Source.asset('../frontend/dist')],
      destinationBucket: frontendBucket,
      distribution,
      distributionPaths: ['/*'],
      cacheControl: [
        s3deploy.CacheControl.maxAge(cdk.Duration.days(1)),
        s3deploy.CacheControl.immutable(),
      ],
    });

    // ========== Outputs ==========
    new cdk.CfnOutput(this, 'UserPoolId', {
      value: userPool.userPoolId,
      description: 'Cognito User Pool ID',
      exportName: 'FlightSeerUserPoolId',
    });

    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: userPoolClient.userPoolClientId,
      description: 'Cognito User Pool Client ID',
      exportName: 'FlightSeerUserPoolClientId',
    });

    new cdk.CfnOutput(this, 'IdentityPoolId', {
      value: identityPool.ref,
      description: 'Cognito Identity Pool ID',
      exportName: 'FlightSeerIdentityPoolId',
    });

    new cdk.CfnOutput(this, 'APIEndpoint', {
      value: api.url,
      description: 'API Gateway endpoint URL',
      exportName: 'FlightSeerAPIEndpoint',
    });

    new cdk.CfnOutput(this, 'DatabaseEndpoint', {
      value: database.dbInstanceEndpointAddress,
      description: 'RDS Database endpoint',
      exportName: 'FlightSeerDatabaseEndpoint',
    });

    new cdk.CfnOutput(this, 'DatabaseSecretArn', {
      value: dbPassword.secretArn,
      description: 'Database credentials secret ARN',
      exportName: 'FlightSeerDatabaseSecretArn',
    });

    new cdk.CfnOutput(this, 'FrontendURL', {
      value: `https://${distribution.distributionDomainName}`,
      description: 'Frontend CloudFront URL',
      exportName: 'FlightSeerFrontendURL',
    });

    // ========== SNS Topic for Alarms ==========
    const alarmTopic = new sns.Topic(this, 'FlightSeerAlarmTopic', {
      displayName: 'FlightSeer Alarms',
      topicName: 'flightseer-alarms',
    });

    // Add email subscription (configure email after deployment)
    // To subscribe: aws sns subscribe --topic-arn <ARN> --protocol email --notification-endpoint your-email@example.com
    const alarmEmail = process.env.ALARM_EMAIL;
    if (alarmEmail) {
      alarmTopic.addSubscription(
        new sns.subscriptions.EmailSubscription(alarmEmail)
      );
    }

    // ========== CloudWatch Alarms ==========
    
    // Scheduler Lambda Error Alarm
    const schedulerErrorAlarm = schedulerFunction.metricErrors({
      period: cdk.Duration.minutes(5),
      statistic: 'Sum',
    }).createAlarm(this, 'SchedulerErrorAlarm', {
      alarmName: 'FlightSeer-Scheduler-Errors',
      alarmDescription: 'Alarm when scheduler Lambda function has errors',
      threshold: 1,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    schedulerErrorAlarm.addAlarmAction(new cloudwatch_actions.SnsAction(alarmTopic));

    // Scheduler Lambda Duration Alarm (warn if taking too long)
    const schedulerDurationAlarm = schedulerFunction.metricDuration({
      period: cdk.Duration.minutes(5),
      statistic: 'Average',
    }).createAlarm(this, 'SchedulerDurationAlarm', {
      alarmName: 'FlightSeer-Scheduler-Duration',
      alarmDescription: 'Alarm when scheduler takes longer than 4 minutes',
      threshold: 240000, // 4 minutes in milliseconds
      evaluationPeriods: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    schedulerDurationAlarm.addAlarmAction(new cloudwatch_actions.SnsAction(alarmTopic));

    // API Gateway 5xx Errors Alarm
    const api5xxAlarm = api.metricServerError({
      period: cdk.Duration.minutes(5),
      statistic: 'Sum',
    }).createAlarm(this, 'API5xxErrorAlarm', {
      alarmName: 'FlightSeer-API-5xx-Errors',
      alarmDescription: 'Alarm when API Gateway returns 5xx errors',
      threshold: 5,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    api5xxAlarm.addAlarmAction(new cloudwatch_actions.SnsAction(alarmTopic));

    // API Gateway 4xx Errors Alarm (for monitoring auth issues)
    const api4xxAlarm = api.metricClientError({
      period: cdk.Duration.minutes(5),
      statistic: 'Sum',
    }).createAlarm(this, 'API4xxErrorAlarm', {
      alarmName: 'FlightSeer-API-4xx-Errors',
      alarmDescription: 'Alarm when API Gateway has high 4xx error rate',
      threshold: 50, // High threshold to avoid false positives
      evaluationPeriods: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    api4xxAlarm.addAlarmAction(new cloudwatch_actions.SnsAction(alarmTopic));

    // Database Connection Alarm (if RDS has CloudWatch integration)
    // Note: This requires RDS Enhanced Monitoring to be enabled
    
    // ========== CloudWatch Dashboard ==========
    const dashboard = new cloudwatch.Dashboard(this, 'FlightSeerDashboard', {
      dashboardName: 'FlightSeer-Monitoring',
    });

    // Lambda Metrics Widget
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'Scheduler Lambda - Invocations',
        left: [schedulerFunction.metricInvocations()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'Scheduler Lambda - Errors',
        left: [schedulerFunction.metricErrors()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'Scheduler Lambda - Duration',
        left: [schedulerFunction.metricDuration()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'Scheduler Lambda - Throttles',
        left: [schedulerFunction.metricThrottles()],
        width: 12,
      }),
    );

    // API Gateway Metrics Widget
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'API Gateway - Requests',
        left: [api.metricCount()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'API Gateway - 4xx Errors',
        left: [api.metricClientError()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'API Gateway - 5xx Errors',
        left: [api.metricServerError()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'API Gateway - Latency',
        left: [api.metricLatency()],
        width: 12,
      }),
    );

    // Database Metrics Widget
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: 'RDS - CPU Utilization',
        left: [database.metricCPUUtilization()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'RDS - Database Connections',
        left: [database.metricDatabaseConnections()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: 'RDS - Free Storage Space',
        left: [database.metricFreeStorageSpace()],
        width: 12,
      }),
    );

    // Alarm Status Widget
    dashboard.addWidgets(
      new cloudwatch.AlarmStatusWidget({
        title: 'Alarm Status',
        alarms: [schedulerErrorAlarm, schedulerDurationAlarm, api5xxAlarm, api4xxAlarm],
        width: 24,
      }),
    );

    // ========== Outputs ==========
    new cdk.CfnOutput(this, 'SchedulerErrorAlarmArn', {
      value: schedulerErrorAlarm.alarmArn,
      description: 'CloudWatch Alarm ARN for scheduler errors',
      exportName: 'FlightSeerSchedulerErrorAlarmArn',
    });

    new cdk.CfnOutput(this, 'AlarmTopicArn', {
      value: alarmTopic.topicArn,
      description: 'SNS Topic ARN for CloudWatch alarms',
      exportName: 'FlightSeerAlarmTopicArn',
    });

    new cdk.CfnOutput(this, 'DashboardUrl', {
      value: `https://${this.region}.console.aws.amazon.com/cloudwatch/home?region=${this.region}#dashboards:name=${dashboard.dashboardName}`,
      description: 'CloudWatch Dashboard URL',
      exportName: 'FlightSeerDashboardUrl',
    });
  }
}

