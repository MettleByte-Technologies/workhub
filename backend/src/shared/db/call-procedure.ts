import pg from 'pg';
import pool from './pool';

export interface CallProcedureOptions {
  type?: 'procedure' | 'function';
  outParamsCount?: number;
  client?: pg.PoolClient | pg.Pool;
}

/**
 * Generic stored procedure and function execution helper.
 * Automatically constructs parameter placeholders ($1, $2, etc.).
 *
 * For type = 'procedure', output parameters (if any) are passed as NULL in Postgres
 * and are returned in the first row of results (e.g. { p_out_param_name: value }).
 *
 * For type = 'function', returns the table row(s) returned by the function.
 */
export async function callProcedure<T>(
  procedureName: string,
  params: unknown[] = [],
  options: CallProcedureOptions = {}
): Promise<T[]> {
  const { type = 'procedure', outParamsCount = 0, client = pool } = options;

  const placeholders: string[] = [];
  let index = 1;
  for (let i = 0; i < params.length; i++) {
    placeholders.push(`$${index++}`);
  }

  let query: string;
  if (type === 'procedure') {
    // Append NULL values for OUT parameters as Postgres expects them in CALL arguments
    for (let i = 0; i < outParamsCount; i++) {
      placeholders.push('NULL');
    }
    query = `CALL ${procedureName}(${placeholders.join(', ')})`;
  } else {
    query = `SELECT * FROM ${procedureName}(${placeholders.join(', ')})`;
  }

  const result = await client.query(query, params);
  return result.rows as T[];
}

export default callProcedure;
