import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import './ProblemDetail.css';

const ProblemDetail = () => {
  const { problemId } = useParams();
  const [problem, setProblem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchProblem = async () => {
      try {
        setLoading(true);
        
        // Get the JWT token from localStorage (in a real app)
        const token = localStorage.getItem('jwt_token');
        const apiVersion = process.env.REACT_APP_API_VERSION || 'v1';
        
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        
        const response = await axios.get(
          `/api/${apiVersion}/problems/${problemId}`,
          { headers }
        );
        
        setProblem(response.data);
        setError(null);
      } catch (err) {
        console.error('Error fetching problem details:', err);
        setError('Failed to load problem details');
        
        // Set sample data for development/demo
        setProblem({
          id: problemId,
          title: 'Sample Problem',
          description: 'This is a sample problem description. In a real application, this would be fetched from the API.',
          difficulty: 'medium',
          tags: ['array', 'dynamic programming'],
          constraints: {
            time_limit_ms: 1000,
            memory_limit_mb: 256,
            input_format: 'First line contains n (1 ≤ n ≤ 10^5), the size of the array.',
            output_format: 'Print the solution as a single integer.'
          },
          samples: [
            { 
              input: '5\n1 2 3 4 5', 
              output: '15',
              explanation: 'The sum of all elements is 15.'
            }
          ],
          created_at: '2023-09-15T10:30:00Z',
          user: {
            id: 1,
            username: 'admin'
          },
          submission_stats: {
            total_submissions: 120,
            accepted_submissions: 75,
            users_solved: 65
          }
        });
      } finally {
        setLoading(false);
      }
    };
    
    fetchProblem();
  }, [problemId]);

  const getDifficultyClass = (difficulty) => {
    if (!difficulty) return '';
    
    switch (difficulty.toLowerCase()) {
      case 'easy':
        return 'difficulty-easy';
      case 'medium':
        return 'difficulty-medium';
      case 'hard':
        return 'difficulty-hard';
      default:
        return '';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return <div className="loading-spinner">Loading problem details...</div>;
  }

  if (error || !problem) {
    return <div className="error-message">{error}</div>;
  }

  return (
    <div className="problem-detail-container">
      <div className="problem-header">
        <h1>{problem.title}</h1>
        
        <div className="problem-metadata">
          <span className={`difficulty-badge ${getDifficultyClass(problem.difficulty)}`}>
            {problem.difficulty}
          </span>
          
          {problem.tags && problem.tags.length > 0 && (
            <div className="problem-tags">
              {problem.tags.map(tag => (
                <span key={tag} className="problem-tag">{tag}</span>
              ))}
            </div>
          )}
          
          <div className="problem-stats">
            <div className="stat-item">
              <span className="stat-label">Submissions:</span>
              <span className="stat-value">{problem.submission_stats?.total_submissions || 0}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Acceptance Rate:</span>
              <span className="stat-value">
                {problem.submission_stats?.total_submissions 
                  ? Math.round((problem.submission_stats.accepted_submissions / problem.submission_stats.total_submissions) * 100) + '%'
                  : '0%'}
              </span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Users Solved:</span>
              <span className="stat-value">{problem.submission_stats?.users_solved || 0}</span>
            </div>
          </div>
          
          <div className="problem-source">
            <span className="source-label">Added on:</span>
            <span className="source-value">{formatDate(problem.created_at)}</span>
            {problem.user && (
              <span className="source-user">by {problem.user.username}</span>
            )}
          </div>
        </div>
      </div>
      
      <div className="problem-body">
        <div className="problem-description">
          <h2>Problem Description</h2>
          <p>{problem.description}</p>
          
          <h3>Constraints</h3>
          <ul className="constraints-list">
            <li><strong>Time Limit:</strong> {problem.constraints.time_limit_ms} ms</li>
            <li><strong>Memory Limit:</strong> {problem.constraints.memory_limit_mb} MB</li>
            <li><strong>Input Format:</strong> {problem.constraints.input_format}</li>
            <li><strong>Output Format:</strong> {problem.constraints.output_format}</li>
          </ul>
        </div>
        
        <div className="problem-examples">
          <h2>Examples</h2>
          
          {problem.samples.map((sample, index) => (
            <div key={index} className="example-case">
              <div className="example-header">Example {index + 1}</div>
              
              <div className="example-content">
                <div className="example-input">
                  <h4>Input:</h4>
                  <pre>{sample.input}</pre>
                </div>
                
                <div className="example-output">
                  <h4>Output:</h4>
                  <pre>{sample.output}</pre>
                </div>
                
                {sample.explanation && (
                  <div className="example-explanation">
                    <h4>Explanation:</h4>
                    <p>{sample.explanation}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="problem-actions">
        <Link to={`/problems/${problemId}/solve`} className="solve-button">
          Solve Problem
        </Link>
        <Link to={`/problems/${problemId}/submissions`} className="submissions-button">
          View Submissions
        </Link>
      </div>
    </div>
  );
};

export default ProblemDetail;
