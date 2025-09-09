-- CodeSnap Database Schema
-- This schema defines the core tables for the CodeSnap application

-- Create Users Table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create Problems Table
CREATE TABLE problems (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description_text TEXT NOT NULL,
    input_format TEXT,
    output_format TEXT,
    constraints_json JSONB NOT NULL,
    difficulty VARCHAR(20) CHECK (difficulty IN ('easy', 'medium', 'hard')),
    time_limit_ms INTEGER DEFAULT 1000,
    memory_limit_mb INTEGER DEFAULT 256,
    created_by_user_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source_type VARCHAR(20) DEFAULT 'manual' CHECK (source_type IN ('manual', 'image', 'ai_generated'))
);

-- Create Problem Images Table
CREATE TABLE problem_images (
    id SERIAL PRIMARY KEY,
    problem_id INTEGER REFERENCES problems(id),
    image_path VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    raw_ocr_text TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create Submissions Table
CREATE TABLE submissions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    problem_id INTEGER NOT NULL REFERENCES problems(id),
    language VARCHAR(50) NOT NULL,
    source_code TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'judging', 'accepted', 'wrong_answer', 'tle', 'runtime_error')),
    result_details_json JSONB,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create an index on submission status to quickly find pending submissions
CREATE INDEX idx_submissions_status ON submissions(status);

-- Create Test Cases Table
CREATE TABLE test_cases (
    id SERIAL PRIMARY KEY,
    problem_id INTEGER NOT NULL REFERENCES problems(id),
    input_data TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    is_sample BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create an index for quickly retrieving test cases for a problem
CREATE INDEX idx_test_cases_problem_id ON test_cases(problem_id);
