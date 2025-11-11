import { APIGatewayProxyHandler } from 'aws-lambda';
import * as fs from 'fs';
import * as path from 'path';
import { getDatabase } from '../../db/client';
import { successResponse, errorResponse } from '../utils/response';
import { ErrorCode } from '@flightseer/shared';

/**
 * Lambda handler to run database migrations
 * This should be called once after deployment to set up the database schema
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  console.log('Starting database migration...');

  const db = await getDatabase();

  try {
    // Check connection
    const testResult = await db.query('SELECT NOW()');
    console.log('✓ Connected to database at:', testResult.rows[0].now);

    // Read and execute schema
    // In bundled Lambda, the schema.sql is in the db directory at the root
    const schemaPath = path.join(__dirname, '../db/schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    // Execute entire schema as one statement
    // PostgreSQL can handle multiple statements in a single query
    await db.query(schema);

    console.log('✓ Schema executed successfully');

    return successResponse({
      message: 'Migration completed successfully',
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Migration failed:', error);
    return errorResponse(
      ErrorCode.INTERNAL_ERROR,
      'Migration failed: ' + error.message,
      500,
      error.stack
    );
  }
};

