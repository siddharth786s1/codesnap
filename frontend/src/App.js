import React, { useState } from 'react';
import IdeView from './components/IdeView';
import './App.css';

function App() {
  // In a real app, this would come from a router or state management
  const [problemId] = useState(1);
  
  return (
    <div className="App">
      <header className="App-header">
        <h1>CodeSnap</h1>
        <nav>
          <ul>
            <li><a href="/">Home</a></li>
            <li><a href="/problems">Problems</a></li>
            <li><a href="/submissions">My Submissions</a></li>
          </ul>
          <div className="auth-links">
            <a href="/login">Login</a>
            <a href="/register">Register</a>
          </div>
        </nav>
      </header>
      
      <main>
        <IdeView problemId={problemId} />
      </main>
    </div>
  );
}

export default App;
