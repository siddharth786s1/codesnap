import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getProblems } from '../services/problemService';
import './ProblemList.css';

const ProblemList = () => {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    difficulty: 'all',
    page: 1,
    limit: 10
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    pages: 1
  });

  useEffect(() => {
    const fetchProblems = async () => {
      try {
        setLoading(true);
        
        const difficulty = filters.difficulty !== 'all' ? filters.difficulty : '';
        const response = await getProblems(filters.page, filters.limit, difficulty);
        
        setProblems(response.problems);
        setPagination(response.pagination);
        setError(null);
      } catch (err) {
        console.error('Error fetching problems:', err);
        setError('Failed to load problems. Please try again later.');
        
        // Set some sample data for development
        if (process.env.NODE_ENV === 'development') {
          console.log('Using sample data for development');
          setProblems([
            {
              id: 1,
              title: 'Sum Two Numbers',
              difficulty: 'easy',
              tags: ['math', 'implementation'],
              submission_count: 1500,
              created_at: '2023-01-01T00:00:00Z',
              created_by_username: 'admin'
            },
            {
              id: 2,
              title: 'Reverse String',
              difficulty: 'easy',
              tags: ['string', 'implementation'],
              submission_count: 1300,
              created_at: '2023-01-02T00:00:00Z',
              created_by_username: 'admin'
            },
            {
              id: 3,
              title: 'Binary Search',
              difficulty: 'medium',
              tags: ['binary search', 'algorithm'],
              submission_count: 1200,
              created_at: '2023-01-03T00:00:00Z',
              created_by_username: 'admin'
            }
          ]);
          
          setPagination({
            total: 3,
            page: 1,
            pages: 1
          });
        }
      } finally {
        setLoading(false);
      }
    };
    
    fetchProblems();
  }, [filters]);

  const handleDifficultyChange = (e) => {
    setFilters(prev => ({
      ...prev,
      difficulty: e.target.value,
      page: 1 // Reset to first page when filter changes
    }));
  };
  
  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.pages) return;
    
    setFilters(prev => ({
      ...prev,
      page: newPage
    }));
  };

  const getDifficultyClass = (difficulty) => {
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

  return (
    <div className="problem-list-container">
      <div className="problem-list-header">
        <h1>Coding Problems</h1>
        <p>Practice your coding skills with these challenges</p>
        
        <div className="problem-filters">
          <div className="difficulty-filter">
            <label>Difficulty:</label>
            <select value={filters.difficulty} onChange={handleDifficultyChange}>
              <option value="all">All</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>
      </div>
      
      <div className="upload-problem-cta">
        <p>Don't see a problem you're looking for?</p>
        <Link to="/upload" className="upload-problem-button">
          Upload a Problem Image
        </Link>
      </div>

      {loading ? (
        <div className="loading-spinner">Loading problems...</div>
      ) : error ? (
        <div className="error-message">{error}</div>
      ) : (
        <>
          <table className="problems-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Difficulty</th>
                <th>Created By</th>
                <th>Created At</th>
              </tr>
            </thead>
            <tbody>
              {problems.length === 0 ? (
                <tr>
                  <td colSpan="4" className="no-problems">
                    No problems found
                  </td>
                </tr>
              ) : (
                problems.map(problem => (
                  <tr key={problem.id}>
                    <td>
                      <Link to={`/problems/${problem.id}`} className="problem-title-link">
                        {problem.title}
                      </Link>
                    </td>
                    <td>
                      <span className={`difficulty-badge ${getDifficultyClass(problem.difficulty)}`}>
                        {problem.difficulty}
                      </span>
                    </td>
                    <td>{problem.created_by_username || 'Anonymous'}</td>
                    <td>{new Date(problem.created_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          
          {pagination.pages > 1 && (
            <div className="pagination">
              <button 
                className="pagination-button"
                disabled={pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
              >
                Previous
              </button>
              
              <span className="pagination-info">
                Page {pagination.page} of {pagination.pages}
              </span>
              
              <button 
                className="pagination-button"
                disabled={pagination.page >= pagination.pages}
                onClick={() => handlePageChange(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ProblemList;
