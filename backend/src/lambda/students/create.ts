import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { StudentRepository } from '../../db/repositories';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { CreateStudentRequest, ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler for creating a student
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    if (!event.body) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Request body is required', 400);
    }

    const data: CreateStudentRequest = JSON.parse(event.body);

    // Validate required fields
    if (!data.name || !data.email || !data.phone || !data.trainingLevel) {
      return errorResponse(
        ErrorCode.VALIDATION_ERROR,
        'Missing required fields: name, email, phone, trainingLevel',
        400
      );
    }

    const db = await getDatabase();
    const studentRepo = new StudentRepository(db);

    // Check if email already exists
    const existing = await studentRepo.findByEmail(data.email);
    if (existing) {
      return errorResponse(ErrorCode.CONFLICT, 'Student with this email already exists', 409);
    }

    const student = await studentRepo.create(data);

    return successResponse(student, 201);
  } catch (error) {
    return handleError(error);
  }
};

