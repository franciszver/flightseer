import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { successResponse, errorResponse } from '../utils/response';
import { StudentRepository } from '../../db/repositories/student.repository';
import { BookingRepository } from '../../db/repositories/booking.repository';
import { TrainingLevel, BookingStatus, ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler to seed the database with sample data
 * This should be called after migration to populate initial test data
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  console.log('Starting database seeding...');

  const db = await getDatabase();
  const studentRepo = new StudentRepository(db);
  const bookingRepo = new BookingRepository(db);

  try {
    // Create sample students
    const student1 = await studentRepo.create({
      name: 'John Doe',
      email: 'john.doe@example.com',
      phone: '+1234567890',
      trainingLevel: TrainingLevel.STUDENT,
    });

    const student2 = await studentRepo.create({
      name: 'Jane Smith',
      email: 'jane.smith@example.com',
      phone: '+1234567891',
      trainingLevel: TrainingLevel.PRIVATE,
    });

    const student3 = await studentRepo.create({
      name: 'Bob Johnson',
      email: 'bob.johnson@example.com',
      phone: '+1234567892',
      trainingLevel: TrainingLevel.INSTRUMENT,
    });

    console.log('✓ Created 3 sample students');

    // Create sample bookings
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);

    const booking1 = await bookingRepo.create({
      studentId: student1.id,
      scheduledDate: tomorrow,
      departureLocation: {
        latitude: 33.9425,
        longitude: -118.4081,
        name: 'Los Angeles International Airport (LAX)',
      },
      instructorName: 'Instructor Smith',
      aircraftId: 'N12345',
      notes: 'First solo flight practice',
    });

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    nextWeek.setHours(14, 0, 0, 0);

    const booking2 = await bookingRepo.create({
      studentId: student2.id,
      scheduledDate: nextWeek,
      departureLocation: {
        latitude: 34.2001,
        longitude: -118.3588,
        name: 'Van Nuys Airport (VNY)',
      },
      instructorName: 'Instructor Jones',
      aircraftId: 'N67890',
      notes: 'Cross-country flight training',
    });

    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    nextMonth.setHours(9, 0, 0, 0);

    const booking3 = await bookingRepo.create({
      studentId: student3.id,
      scheduledDate: nextMonth,
      departureLocation: {
        latitude: 33.8155,
        longitude: -117.8423,
        name: 'Fullerton Municipal Airport (FUL)',
      },
      instructorName: 'Instructor Davis',
      aircraftId: 'N11111',
      notes: 'Instrument approach practice',
    });

    console.log('✓ Created 3 sample bookings');

    return successResponse({
      message: 'Database seeded successfully',
      students: [student1, student2, student3],
      bookings: [booking1, booking2, booking3],
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Seeding failed:', error);
    return errorResponse(
      ErrorCode.INTERNAL_ERROR,
      'Seeding failed: ' + error.message,
      500,
      error.stack
    );
  }
};

