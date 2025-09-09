#!/bin/bash
# Database initialization script for CodeSnap
# This script will be executed in the PostgreSQL container to set up the database

set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    \i /docker-entrypoint-initdb.d/schema.sql
    
    -- Create a test user
    INSERT INTO users (username, email, password_hash) 
    VALUES ('testuser', 'test@example.com', '\$2a\$10\$rM7tU14dUr.Ts4wLIZLfyuwBQJECZIJA.RtPG7ShQqO3G6XEbXlTe');  -- password: testpassword
    
    -- Create a sample problem
    INSERT INTO problems (title, description_text, constraints_json, created_by_user_id)
    VALUES (
        'Sum Two Numbers',
        'Write a function that takes two integers as input and returns their sum.',
        '{"time_limit_ms": 1000, "memory_limit_mb": 256, "input_format": "Two integers A and B (1 ≤ A, B ≤ 10^9)", "output_format": "A single integer - the sum of A and B"}',
        1
    );
    
    -- Add test cases for the sample problem
    INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
    VALUES (1, '5 3', '8', TRUE);
    
    INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
    VALUES (1, '100 200', '300', TRUE);
    
    INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
    VALUES (1, '0 0', '0', FALSE);
    
    INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
    VALUES (1, '999999999 1', '1000000000', FALSE);
    
    INSERT INTO test_cases (problem_id, input_data, expected_output, is_sample)
    VALUES (1, '-5 10', '5', FALSE);
EOSQL
