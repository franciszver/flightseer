import { APIGatewayProxyHandler } from 'aws-lambda';
import { getDatabase } from '../../db/client';
import { StudentRepository } from '../../db/repositories';
import { successResponse, errorResponse, handleError } from '../utils/response';
import { ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler for listing all students
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const db = await getDatabase();
    const studentRepo = new StudentRepository(db);

    const students = await studentRepo.findAll();

    return successResponse(students);
  } catch (error) {
    return handleError(error);
  }
};

