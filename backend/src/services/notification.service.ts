import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import {
  NotificationRequest,
  NotificationChannel,
  NotificationTemplate,
  WeatherConflictNotificationData,
  TFRConflictNotificationData,
  DISCLAIMERS,
  RescheduleOption,
} from '@flightseer/shared';

/**
 * Notification service for sending multi-channel alerts
 */
export class NotificationService {
  private sesClient: SESClient;
  private snsClient: SNSClient;
  private senderEmail: string;
  private smsSenderId: string;

  constructor() {
    const region = process.env.AWS_REGION || 'us-east-1';
    this.sesClient = new SESClient({ region });
    this.snsClient = new SNSClient({ region });
    this.senderEmail = process.env.SES_SENDER_EMAIL || 'noreply@flightseer.com';
    this.smsSenderId = process.env.SNS_SMS_SENDER_ID || 'FlightSeer';
  }

  /**
   * Send notification through specified channels
   */
  async sendNotification(request: NotificationRequest): Promise<void> {
    const promises: Promise<void>[] = [];

    for (const channel of request.channels) {
      switch (channel) {
        case NotificationChannel.EMAIL:
          promises.push(this.sendEmail(request));
          break;
        case NotificationChannel.SMS:
          promises.push(this.sendSMS(request));
          break;
        case NotificationChannel.IN_APP:
          // In-app notifications would be handled by the frontend
          // For now, we'll just log it
          console.log('In-app notification:', request);
          break;
      }
    }

    await Promise.all(promises);
  }

  /**
   * Send email notification
   */
  private async sendEmail(request: NotificationRequest): Promise<void> {
    const { subject, htmlBody, textBody } = this.buildEmailContent(request);

    const data = request.data as WeatherConflictNotificationData | TFRConflictNotificationData;

    try {
      const command = new SendEmailCommand({
        Source: this.senderEmail,
        Destination: {
          ToAddresses: [data.studentEmail],
        },
        Message: {
          Subject: {
            Data: subject,
          },
          Body: {
            Html: {
              Data: htmlBody,
            },
            Text: {
              Data: textBody,
            },
          },
        },
      });

      await this.sesClient.send(command);
      console.log(`Email sent to ${data.studentEmail}`);
    } catch (error) {
      console.error('Error sending email:', error);
      throw error;
    }
  }

  /**
   * Send SMS notification
   */
  private async sendSMS(request: NotificationRequest): Promise<void> {
    const message = this.buildSMSContent(request);
    const data = request.data as WeatherConflictNotificationData | TFRConflictNotificationData;

    try {
      const command = new PublishCommand({
        PhoneNumber: data.studentPhone,
        Message: message,
        MessageAttributes: {
          'AWS.SNS.SMS.SenderID': {
            DataType: 'String',
            StringValue: this.smsSenderId,
          },
          'AWS.SNS.SMS.SMSType': {
            DataType: 'String',
            StringValue: 'Transactional',
          },
        },
      });

      await this.snsClient.send(command);
      console.log(`SMS sent to ${data.studentPhone}`);
    } catch (error) {
      console.error('Error sending SMS:', error);
      throw error;
    }
  }

  /**
   * Build email content based on template
   */
  private buildEmailContent(request: NotificationRequest): {
    subject: string;
    htmlBody: string;
    textBody: string;
  } {
    const data = request.data as WeatherConflictNotificationData | TFRConflictNotificationData;

    let subject = '';
    let htmlBody = '';
    let textBody = '';

    switch (request.template) {
      case NotificationTemplate.WEATHER_CONFLICT:
        const weatherData = data as WeatherConflictNotificationData;
        subject = `Flight Alert: Weather Conflict for ${new Date(weatherData.scheduledDate).toLocaleDateString()}`;
        
        htmlBody = this.buildWeatherEmailHTML(weatherData);
        textBody = this.buildWeatherEmailText(weatherData);
        break;

      case NotificationTemplate.TFR_CONFLICT:
        const tfrData = data as TFRConflictNotificationData;
        subject = `Flight Alert: TFR Conflict for ${new Date(tfrData.scheduledDate).toLocaleDateString()}`;
        
        htmlBody = this.buildTFREmailHTML(tfrData);
        textBody = this.buildTFREmailText(tfrData);
        break;
    }

    return { subject, htmlBody, textBody };
  }

  /**
   * Build weather conflict email HTML
   */
  private buildWeatherEmailHTML(data: WeatherConflictNotificationData): string {
    const rescheduleSection = data.rescheduleOptions
      ? `
        <h3>Suggested Alternative Times:</h3>
        <ul>
          ${data.rescheduleOptions.map((opt) => `
            <li>
              <strong>${new Date(opt.suggestedDate).toLocaleString()}</strong><br/>
              ${opt.reasoning}<br/>
              <em>Confidence: ${opt.confidence}</em>
            </li>
          `).join('')}
        </ul>
      `
      : '';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .header { background-color: #f44336; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .disclaimer { background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; margin-top: 20px; }
          .conflict-reasons { background-color: #f8f9fa; padding: 15px; border-left: 4px solid #f44336; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>⚠️ Flight Weather Conflict Detected</h1>
        </div>
        <div class="content">
          <p>Hello ${data.studentName},</p>
          
          <p>FlightSeer has detected weather conditions that may impact your scheduled flight lesson:</p>
          
          <ul>
            <li><strong>Booking ID:</strong> ${data.bookingId}</li>
            <li><strong>Scheduled Date:</strong> ${new Date(data.scheduledDate).toLocaleString()}</li>
            <li><strong>Location:</strong> ${data.location}</li>
          </ul>

          <div class="conflict-reasons">
            <h3>Weather Conditions:</h3>
            <p>${data.weatherConditions}</p>
            <h4>Conflict Reasons:</h4>
            <ul>
              ${data.conflictReasons.map((reason) => `<li>${reason}</li>`).join('')}
            </ul>
          </div>

          ${rescheduleSection}

          <div class="disclaimer">
            <h4>⚠️ Important Disclaimer</h4>
            <p>${DISCLAIMERS.MEDIUM}</p>
          </div>

          <p>Please contact your instructor to discuss this alert and determine the best course of action.</p>
          
          <p>Safe flying,<br/>The FlightSeer Team</p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Build weather conflict email text
   */
  private buildWeatherEmailText(data: WeatherConflictNotificationData): string {
    const rescheduleSection = data.rescheduleOptions
      ? `\n\nSuggested Alternative Times:\n${data.rescheduleOptions.map((opt, i) => 
          `${i + 1}. ${new Date(opt.suggestedDate).toLocaleString()}\n   ${opt.reasoning}\n   Confidence: ${opt.confidence}`
        ).join('\n\n')}`
      : '';

    return `
FLIGHT WEATHER CONFLICT DETECTED

Hello ${data.studentName},

FlightSeer has detected weather conditions that may impact your scheduled flight lesson:

Booking ID: ${data.bookingId}
Scheduled Date: ${new Date(data.scheduledDate).toLocaleString()}
Location: ${data.location}

Weather Conditions:
${data.weatherConditions}

Conflict Reasons:
${data.conflictReasons.map((r) => `- ${r}`).join('\n')}
${rescheduleSection}

DISCLAIMER:
${DISCLAIMERS.MEDIUM}

Please contact your instructor to discuss this alert and determine the best course of action.

Safe flying,
The FlightSeer Team
    `.trim();
  }

  /**
   * Build TFR conflict email HTML
   */
  private buildTFREmailHTML(data: TFRConflictNotificationData): string {
    const rescheduleSection = data.rescheduleOptions
      ? `
        <h3>Suggested Alternative Times:</h3>
        <ul>
          ${data.rescheduleOptions.map((opt) => `
            <li>
              <strong>${new Date(opt.suggestedDate).toLocaleString()}</strong><br/>
              ${opt.reasoning}<br/>
              <em>Confidence: ${opt.confidence}</em>
            </li>
          `).join('')}
        </ul>
      `
      : '';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .header { background-color: #ff9800; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; }
          .disclaimer { background-color: #fff3cd; border: 1px solid #ffc107; padding: 15px; margin-top: 20px; }
          .tfr-info { background-color: #f8f9fa; padding: 15px; border-left: 4px solid #ff9800; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🚫 Flight TFR Conflict Detected</h1>
        </div>
        <div class="content">
          <p>Hello ${data.studentName},</p>
          
          <p>FlightSeer has detected a Temporary Flight Restriction (TFR) that affects your scheduled flight lesson:</p>
          
          <ul>
            <li><strong>Booking ID:</strong> ${data.bookingId}</li>
            <li><strong>Scheduled Date:</strong> ${new Date(data.scheduledDate).toLocaleString()}</li>
            <li><strong>Location:</strong> ${data.location}</li>
          </ul>

          <div class="tfr-info">
            <h3>TFR Information:</h3>
            <p><strong>Reason:</strong> ${data.tfrReason}</p>
            <p><strong>Active Period:</strong> ${new Date(data.tfrStartTime).toLocaleString()} to ${new Date(data.tfrEndTime).toLocaleString()}</p>
          </div>

          ${rescheduleSection}

          <div class="disclaimer">
            <h4>⚠️ Important Disclaimer</h4>
            <p>${DISCLAIMERS.MEDIUM}</p>
          </div>

          <p>Please contact your instructor and verify current TFRs with official FAA sources before flying.</p>
          
          <p>Safe flying,<br/>The FlightSeer Team</p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Build TFR conflict email text
   */
  private buildTFREmailText(data: TFRConflictNotificationData): string {
    const rescheduleSection = data.rescheduleOptions
      ? `\n\nSuggested Alternative Times:\n${data.rescheduleOptions.map((opt, i) => 
          `${i + 1}. ${new Date(opt.suggestedDate).toLocaleString()}\n   ${opt.reasoning}\n   Confidence: ${opt.confidence}`
        ).join('\n\n')}`
      : '';

    return `
FLIGHT TFR CONFLICT DETECTED

Hello ${data.studentName},

FlightSeer has detected a Temporary Flight Restriction (TFR) that affects your scheduled flight lesson:

Booking ID: ${data.bookingId}
Scheduled Date: ${new Date(data.scheduledDate).toLocaleString()}
Location: ${data.location}

TFR Information:
Reason: ${data.tfrReason}
Active Period: ${new Date(data.tfrStartTime).toLocaleString()} to ${new Date(data.tfrEndTime).toLocaleString()}
${rescheduleSection}

DISCLAIMER:
${DISCLAIMERS.MEDIUM}

Please contact your instructor and verify current TFRs with official FAA sources before flying.

Safe flying,
The FlightSeer Team
    `.trim();
  }

  /**
   * Build SMS content
   */
  private buildSMSContent(request: NotificationRequest): string {
    const data = request.data as WeatherConflictNotificationData | TFRConflictNotificationData;

    let message = '';

    switch (request.template) {
      case NotificationTemplate.WEATHER_CONFLICT:
        const weatherData = data as WeatherConflictNotificationData;
        message = `FlightSeer Alert: Weather conflict detected for your flight on ${new Date(weatherData.scheduledDate).toLocaleDateString()}. ${weatherData.conflictReasons[0]}. Check email for details. ${DISCLAIMERS.SHORT}`;
        break;

      case NotificationTemplate.TFR_CONFLICT:
        const tfrData = data as TFRConflictNotificationData;
        message = `FlightSeer Alert: TFR (${tfrData.tfrReason}) affects your flight on ${new Date(tfrData.scheduledDate).toLocaleDateString()}. Check email for details. ${DISCLAIMERS.SHORT}`;
        break;
    }

    // SMS has 160 character limit, truncate if necessary
    if (message.length > 160) {
      message = message.substring(0, 157) + '...';
    }

    return message;
  }
}

