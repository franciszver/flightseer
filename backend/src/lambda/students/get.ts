import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { StudentRepository } from '../../db/repositories';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler for getting a student by ID
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const studentId = event.pathParameters?.id;

    if (!studentId) {
      return errorResponse(ErrorCode.VALIDATION_ERROR, 'Student ID is required', 400);
    }

    const db = await getDatabase();
    const studentRepo = new StudentRepository(db);

    const student = await studentRepo.findById(studentId);

    if (!student) {
      return errorResponse(ErrorCode.NOT_FOUND, 'Student not found', 404);
    }

    return successResponse(student);
  } catch (error) {
    return handleError(error);
  }
};

