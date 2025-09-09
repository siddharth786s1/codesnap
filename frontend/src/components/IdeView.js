import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import axios from 'axios';
import './IdeView.css';

const IdeView = ({ defaultProblemId }) => {
  const { problemId } = useParams();
  const currentProblemId = problemId || defaultProblemId || 1;
  
  // State for code editor
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState('');
  const [theme, setTheme] = useState('vs-dark');
  
  // State for submission
  const [submissionId, setSubmissionId] = useState(null);
  const [submissionStatus, setSubmissionStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Problem data state
  const [problem, setProblem] = useState(null);

  // Initial code templates for different languages
  const templates = {
    python: `def solve(a, b):
    # Your code here
    return a + b

# Read input
a, b = map(int, input().split())
# Call function and print output
print(solve(a, b))`,
    
    cpp: `#include <iostream>
using namespace std;

int solve(int a, int b) {
    // Your code here
    return a + b;
}

int main() {
    int a, b;
    cin >> a >> b;
    cout << solve(a, b) << endl;
    return 0;
}`,
    
    java: `import java.util.Scanner;

public class Solution {
    public static int solve(int a, int b) {
        // Your code here
        return a + b;
    }
    
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        int a = scanner.nextInt();
        int b = scanner.nextInt();
        System.out.println(solve(a, b));
    }
}`,

    javascript: `function solve(a, b) {
    // Your code here
    return a + b;
}

// Read input
const readline = require('readline');
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
});

rl.on('line', (line) => {
    const [a, b] = line.split(' ').map(Number);
    console.log(solve(a, b));
    rl.close();
});`
  };

  // Fetch problem data when the component loads or problemId changes
  useEffect(() => {
    const fetchProblemData = async () => {
      setLoading(true);
      try {
        // Get the JWT token from localStorage (in a real app)
        const token = localStorage.getItem('jwt_token') || 'dummy_token';
        const apiVersion = process.env.REACT_APP_API_VERSION || 'v1';
        
        const response = await axios.get(
          `/api/${apiVersion}/problems/${currentProblemId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        );
        
        setProblem(response.data);
      } catch (err) {
        console.error('Error fetching problem data:', err);
        setError('Failed to load problem data');
        
        // Set default problem data as fallback
        setProblem({
          id: currentProblemId,
          title: 'Sum Two Numbers',
          description: 'Write a function that takes two integers as input and returns their sum.',
          constraints: {
            time_limit_ms: 1000,
            memory_limit_mb: 256,
            input_format: 'Two integers A and B (1 ≤ A, B ≤ 10^9)',
            output_format: 'A single integer - the sum of A and B'
          },
          samples: [
            { input: '5 3', output: '8', explanation: '5 + 3 = 8' },
            { input: '100 200', output: '300', explanation: '100 + 200 = 300' }
          ]
        });
      } finally {
        setLoading(false);
      }
    };
    
    fetchProblemData();
  }, [currentProblemId]);

  // Set initial code template when language changes
  useEffect(() => {
    setCode(templates[language]);
  }, [language]);

  // Poll for submission status
  useEffect(() => {
    let intervalId;
    
    if (submissionId) {
      intervalId = setInterval(async () => {
        try {
          // Get the JWT token from localStorage (in a real app)
          const token = localStorage.getItem('jwt_token') || 'dummy_token';
          const apiVersion = process.env.REACT_APP_API_VERSION || 'v1';
          
          const response = await axios.get(
            `/api/${apiVersion}/submissions/${submissionId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`
              }
            }
          );
          
          const { status, result } = response.data;
          setSubmissionStatus(status);
          
          // If we have a final status, stop polling
          if (status !== 'pending' && status !== 'judging') {
            clearInterval(intervalId);
            setSubmitting(false);
          }
        } catch (err) {
          console.error('Error checking submission status:', err);
          setError('Failed to check submission status');
          clearInterval(intervalId);
          setSubmitting(false);
        }
      }, 2000);
    }
    
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [submissionId]);

  // Handle code submission
  const handleSubmission = async () => {
    try {
      setSubmitting(true);
      setError(null);
      setSubmissionStatus('pending');
      
      // Get the JWT token from localStorage (in a real app)
      const token = localStorage.getItem('jwt_token') || 'dummy_token';
      const apiVersion = process.env.REACT_APP_API_VERSION || 'v1';
      
      const response = await axios.post(
        `/api/${apiVersion}/submissions/submit`,
        {
          problem_id: problem.id,
          language,
          source_code: code
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        }
      );
      
      setSubmissionId(response.data.submission_id);
    } catch (err) {
      console.error('Submission error:', err);
      setError(err.response?.data?.error || 'Failed to submit code');
      setSubmitting(false);
    }
  };

  // Render status badge with appropriate color
  const renderStatusBadge = () => {
    if (!submissionStatus) return null;
    
    const statusClasses = {
      pending: 'status-pending',
      judging: 'status-judging',
      accepted: 'status-accepted',
      wrong_answer: 'status-wrong',
      tle: 'status-tle',
      runtime_error: 'status-error'
    };
    
    const statusText = {
      pending: 'Pending',
      judging: 'Judging',
      accepted: 'Accepted',
      wrong_answer: 'Wrong Answer',
      tle: 'Time Limit Exceeded',
      runtime_error: 'Runtime Error'
    };
    
    return (
      <div className={`status-badge ${statusClasses[submissionStatus]}`}>
        {statusText[submissionStatus]}
      </div>
    );
  };

  return (
    <div className="ide-container">
      <div className="problem-panel">
        {loading ? (
          <div className="loading-spinner">Loading problem...</div>
        ) : problem ? (
          <>
            <h1>{problem.title}</h1>
            <div className="problem-description">
              <p>{problem.description}</p>
              
              <h3>Constraints</h3>
              <ul>
                <li>Time Limit: {problem.constraints.time_limit_ms} ms</li>
                <li>Memory Limit: {problem.constraints.memory_limit_mb} MB</li>
                <li>Input Format: {problem.constraints.input_format}</li>
                <li>Output Format: {problem.constraints.output_format}</li>
              </ul>
              
              <h3>Examples</h3>
              {problem.samples.map((sample, index) => (
                <div key={index} className="sample-case">
                  <div className="sample-input">
                    <h4>Input {index + 1}</h4>
                    <pre>{sample.input}</pre>
                  </div>
                  <div className="sample-output">
                    <h4>Output {index + 1}</h4>
                    <pre>{sample.output}</pre>
                  </div>
                  {sample.explanation && (
                    <div className="sample-explanation">
                      <h4>Explanation</h4>
                      <p>{sample.explanation}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="error-message">Failed to load problem data</div>
        )}
      </div>
      
      <div className="editor-panel">
        <div className="editor-controls">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            disabled={submitting}
          >
            <option value="python">Python</option>
            <option value="cpp">C++</option>
            <option value="java">Java</option>
            <option value="javascript">JavaScript</option>
          </select>
          
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            <option value="vs-dark">Dark Theme</option>
            <option value="vs-light">Light Theme</option>
          </select>
          
          <button
            className="submit-button"
            onClick={handleSubmission}
            disabled={submitting}
          >
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
          
          {renderStatusBadge()}
        </div>
        
        <Editor
          height="70vh"
          language={language === 'cpp' ? 'cpp' : language}
          value={code}
          theme={theme}
          onChange={setCode}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            wordWrap: 'on',
            automaticLayout: true
          }}
        />
        
        {error && <div className="error-message">{error}</div>}
        
        {submissionStatus === 'accepted' && (
          <div className="success-message">
            Congratulations! Your solution passed all test cases.
          </div>
        )}
        
        {submissionStatus === 'wrong_answer' && (
          <div className="error-details">
            <h3>Wrong Answer</h3>
            <p>Your solution failed on some test cases.</p>
            <p>Check your algorithm and try again.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default IdeView;
