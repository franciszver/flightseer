import { APIGatewayProxyResult } from 'aws-lambda';
import { ApiResponse, ErrorCode } from '@flightseer/shared';

/**
 * Create a successful API response
 */
export function successResponse<T>(data: T, statusCode: number = 200): APIGatewayProxyResult {
  const response: ApiResponse<T> = {
    success: true,
    data,
    timestamp: new Date().toISOString(),
  };

  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
    },
    body: JSON.stringify(response),
  };
}

/**
 * Create an error API response
 */
export function errorResponse(
  code: ErrorCode,
  message: string,
  statusCode: number = 400,
  details?: unknown
): APIGatewayProxyResult {
  const response: ApiResponse<never> = {
    success: false,
    error: {
      code,
      message,
      details,
    },
    timestamp: new Date().toISOString(),
  };

  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
    },
    body: JSON.stringify(response),
  };
}

/**
 * Handle Lambda errors
 */
export function handleError(error: unknown): APIGatewayProxyResult {
  console.error('Lambda error:', error);

  if (error instanceof Error) {
    return errorResponse(
      ErrorCode.INTERNAL_ERROR,
      error.message,
      500,
      process.env.NODE_ENV === 'development' ? error.stack : undefined
    );
  }

  return errorResponse(ErrorCode.INTERNAL_ERROR, 'An unexpected error occurred', 500);
}

