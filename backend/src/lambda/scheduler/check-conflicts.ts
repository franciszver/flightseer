import { EventBridgeHandler } from 'aws-lambda';
import { getDatabase, closeDatabase } from '../../db/client';
import {
  BookingRepository,
  StudentRepository,
  ConflictRepository,
  RescheduleRepository,
} from '../../db/repositories';
import { WeatherService, TFRService, AIRescheduleService, NotificationService } from '../../services';
import {
  ConflictType,
  NotificationChannel,
  NotificationTemplate,
  WeatherConflictNotificationData,
  TFRConflictNotificationData,
} from '@flightseer/shared';

/**
 * EventBridge scheduled Lambda for checking flight conflicts
 * Runs hourly to check upcoming flights for weather and TFR conflicts
 */
export const handler: EventBridgeHandler<'Scheduled Event', any, void> = async (event) => {
  console.log('Starting scheduled conflict check...', event);

  const db = await getDatabase();

  try {
    const bookingRepo = new BookingRepository(db);
    const studentRepo = new StudentRepository(db);
    const conflictRepo = new ConflictRepository(db);
    const rescheduleRepo = new RescheduleRepository(db);

    const weatherService = new WeatherService();
    const tfrService = new TFRService(db);
    const aiService = new AIRescheduleService();
    const notificationService = new NotificationService();

    // Get check window from environment (default 48 hours)
    const checkWindowHours = parseInt(
      process.env.SCHEDULER_CHECK_WINDOW_HOURS || '48'
    );

    // Fetch upcoming flights within the check window
    const upcomingBookings = await bookingRepo.findUpcoming(checkWindowHours);
    console.log(`Found ${upcomingBookings.length} upcoming bookings to check`);

    for (const booking of upcomingBookings) {
      console.log(`Checking booking ${booking.id}...`);

      // Get student information
      const student = await studentRepo.findById(booking.studentId);
      if (!student) {
        console.warn(`Student not found for booking ${booking.id}`);
        continue;
      }

      // Check if we've already logged a conflict for this booking
      const existingConflicts = await conflictRepo.findByBookingId(booking.id);
      const hasUnresolvedConflict = existingConflicts.some((c) => !c.resolved);

      if (hasUnresolvedConflict) {
        console.log(`Booking ${booking.id} already has an unresolved conflict, skipping`);
        continue;
      }

      // Check weather conflict
      const weatherData = await weatherService.getCurrentWeather(
        booking.departureLocation.latitude,
        booking.departureLocation.longitude
      );

      const weatherConflict = weatherService.checkWeatherConflict(
        weatherData,
        student.trainingLevel
      );

      // Check TFR conflict
      const tfrConflict = await tfrService.checkTFRConflict(
        booking.departureLocation.latitude,
        booking.departureLocation.longitude,
        booking.scheduledDate
      );

      // Determine conflict type
      let conflictType: ConflictType | null = null;
      if (weatherConflict.hasConflict && tfrConflict.hasConflict) {
        conflictType = ConflictType.BOTH;
      } else if (weatherConflict.hasConflict) {
        conflictType = ConflictType.WEATHER;
      } else if (tfrConflict.hasConflict) {
        conflictType = ConflictType.TFR;
      }

      // If no conflict, continue to next booking
      if (!conflictType) {
        console.log(`No conflicts detected for booking ${booking.id}`);
        continue;
      }

      console.log(`Conflict detected for booking ${booking.id}: ${conflictType}`);

      // Log the conflict
      const conflictLog = await conflictRepo.create({
        bookingId: booking.id,
        conflictType,
        weatherConflict: weatherConflict.hasConflict ? weatherConflict : undefined,
        tfrConflict: tfrConflict.hasConflict ? tfrConflict : undefined,
      });

      // Generate reschedule options using AI
      let rescheduleOptions: any[] = [];
      try {
        const conflictReason =
          conflictType === ConflictType.WEATHER
            ? `Weather: ${weatherConflict.reasons.join(', ')}`
            : conflictType === ConflictType.TFR
            ? `TFR: ${tfrConflict.conflictingTFRs.map((t) => t.reason).join(', ')}`
            : `Weather and TFR conflicts`;

        const rescheduleResponse = await aiService.generateRescheduleOptions({
          bookingId: booking.id,
          originalDate: booking.scheduledDate,
          location: booking.departureLocation,
          trainingLevel: student.trainingLevel,
          conflictReason,
        });

        rescheduleOptions = rescheduleResponse.options;

        // Log the reschedule suggestions
        await rescheduleRepo.create({
          bookingId: booking.id,
          conflictLogId: conflictLog.id,
          originalDate: booking.scheduledDate,
          suggestedOptions: rescheduleOptions,
        });
      } catch (error) {
        console.error('Error generating reschedule options:', error);
        rescheduleOptions = [];
      }

      // Send notifications
      try {
        if (weatherConflict.hasConflict) {
          const notificationData: WeatherConflictNotificationData = {
            studentName: student.name,
            studentEmail: student.email,
            studentPhone: student.phone,
            bookingId: booking.id,
            scheduledDate: booking.scheduledDate,
            location: booking.departureLocation.name || `${booking.departureLocation.latitude}, ${booking.departureLocation.longitude}`,
            weatherConditions: weatherData.conditions,
            conflictReasons: weatherConflict.reasons,
            rescheduleOptions,
          };

          await notificationService.sendNotification({
            channels: [NotificationChannel.EMAIL, NotificationChannel.SMS],
            template: NotificationTemplate.WEATHER_CONFLICT,
            data: notificationData,
          });
        }

        if (tfrConflict.hasConflict) {
          const primaryTFR = tfrConflict.conflictingTFRs[0];
          const notificationData: TFRConflictNotificationData = {
            studentName: student.name,
            studentEmail: student.email,
            studentPhone: student.phone,
            bookingId: booking.id,
            scheduledDate: booking.scheduledDate,
            location: booking.departureLocation.name || `${booking.departureLocation.latitude}, ${booking.departureLocation.longitude}`,
            tfrReason: primaryTFR.reason,
            tfrStartTime: primaryTFR.startTime,
            tfrEndTime: primaryTFR.endTime,
            rescheduleOptions,
          };

          await notificationService.sendNotification({
            channels: [NotificationChannel.EMAIL, NotificationChannel.SMS],
            template: NotificationTemplate.TFR_CONFLICT,
            data: notificationData,
          });
        }

        // Mark notification as sent
        await conflictRepo.markNotificationSent(conflictLog.id);
        console.log(`Notifications sent for booking ${booking.id}`);
      } catch (error) {
        console.error('Error sending notifications:', error);
      }
    }

    console.log('Scheduled conflict check completed successfully');
  } catch (error) {
    console.error('Error in scheduled conflict check:', error);
    throw error;
  } finally {
    await closeDatabase();
  }
};

