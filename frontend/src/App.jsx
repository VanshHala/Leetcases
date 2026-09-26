import { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [loading, setLoading] = useState(false);
  const [testCases, setTestCases] = useState(null);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    async function fetchProblemDetails() {
      if (!window.chrome || !chrome.tabs) {
        setProblem({
          problemNumber: 56,
          problemTitle: "Merge Intervals",
          problemDescription: "Given an array of intervals where intervals[i] = [start_i, end_i], merge all overlapping intervals..."
        });
        return;
      }

      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab.url.includes("leetcode.com/problems/")) {
          setStatus({ type: 'error', message: 'Please open a LeetCode problem page!' });
          return;
        }

        const result = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            let num = 0;
            let title = document.title.replace(" - LeetCode", "");

            let match = document.title.match(/^(\d+)\.\s*(.*?)(?:\s*-|$)/);
            if (match) {
              num = parseInt(match[1]);
              title = match[2].trim();
            } 
            
            if (num === 0) {
              const elements = document.querySelectorAll('a, h1, div');
              for (let el of elements) {
                const text = el.innerText || "";
                const m = text.match(/^(\d+)\.\s+(.+)/);
                if (m && text.length < 100) { 
                  num = parseInt(m[1]);
                  title = m[2].split('\n')[0].trim();
                  break;
                }
              }
            }

            const metaDesc = document.querySelector('meta[name="description"]');
            let desc = metaDesc ? metaDesc.content : "";
            
            return {
              problemNumber: num,
              problemTitle: title,
              problemDescription: desc
            };
          }
        });

        if (result && result[0] && result[0].result) {
          setProblem(result[0].result);
          if (result[0].result.problemNumber === 0) {
              setStatus({ type: 'error', message: 'Could not detect problem number.' });
          }
        }
      } catch (err) {
        console.error("Chrome extension error:", err);
        setStatus({ type: 'error', message: 'Failed to read LeetCode page.' });
      }
    }
    
    fetchProblemDetails();
  }, []);

  const handleGenerate = async () => {
    if (!problem || problem.problemNumber === 0) {
      setStatus({ type: 'error', message: 'No problem detected!' });
      return;
    }

    setLoading(true);
    setStatus({ type: 'loading', message: `Analyzing constraints...` });
    
    try {
      const responce = await fetch('http://localhost:3000/api/generate', {
        method : 'POST',
        headers : {
          'Content-Type' : 'application/json'
        },
        body : JSON.stringify(problem) 
      });

      const data = await responce.json(); 

      if(!responce.ok) {
        throw new Error(data.error || 'Failed to generate test cases');
      }

      setTestCases(data.testcases);
      setStatus({ type: 'success', message: `Testcases generated! (${data.source})` });

    } catch (error) {
      console.error(error);
      setStatus({ type: 'error', message: "Make sure your backend is running!" });
      setTestCases(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (testCases) {
      const formattedText = testCases.join('\n');
      navigator.clipboard.writeText(formattedText);
      setStatus({ type: 'success', message: 'Copied to clipboard!' });
    }
  };

  const handleInject = async () => {
    if (!testCases) return;
    const formattedText = testCases.join('\n');
    
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.url.includes("leetcode.com/problems/")) {
        setStatus({ type: 'error', message: 'You must be on a LeetCode page to inject.' });
        return;
      }

      setStatus({ type: 'loading', message: 'Injecting...' });

      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (textToInject) => {
          const editor = document.querySelector('.cm-content[role="textbox"]');
          if (editor) {
            editor.focus();
            document.execCommand('selectAll');
            document.execCommand('insertText', false, textToInject);
            return true;
          }
          return false;
        },
        args: [formattedText]
      });

      if (result && result[0] && result[0].result === true) {
        setStatus({ type: 'success', message: 'Injected into LeetCode!' });
      } else {
        setStatus({ type: 'error', message: 'Testcase box closed. Click "Testcase" in LeetCode first!' });
      }
    } catch (err) {
      console.error(err);
      setStatus({ type: 'error', message: 'Injection failed.' });
    }
  };

  return (
    <div className="container">
      {/* NATIVE LEETCODE HEADER */}
      <div className="header">
        <h1>
          {/* Subtle logo icon */}
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{color: '#ffa116'}}>
            <polyline points="16 18 22 12 16 6"></polyline>
            <polyline points="8 6 2 12 8 18"></polyline>
          </svg>
          LeetCases
        </h1>
        <p>
          {problem && problem.problemTitle 
            ? `#${problem.problemNumber} - ${problem.problemTitle}` 
            : 'AI Extension'}
        </p>
      </div>

      <div className="content-body">
        <button 
          className="btn-generate" 
          onClick={handleGenerate}
          disabled={loading || !problem || problem.problemNumber === 0}
        >
          {loading ? (
            <>
               <span className="spinner">↻</span> Generating...
            </>
          ) : (
            'Generate Test Cases'
          )}
        </button>

        {status.message && (
          <div className={`status ${status.type}`}>
            {status.message}
          </div>
        )}

        {/* NATIVE LEETCODE CONSOLE BOX */}
        <div className="results-container">
          {testCases ? (
            <>
              <div className="results-toolbar">
                <span className="results-toolbar-title">Raw Test Cases</span>
                <button className="btn-secondary" onClick={handleCopy}>
                  Copy
                </button>
                <button className="btn-secondary" onClick={handleInject}>
                  Inject
                </button>
              </div>
              <div className="results-area">
                <pre>{testCases.join('\n')}</pre>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" style={{marginBottom: '8px', opacity: 0.5}}>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
              Run the generator to analyze problem constraints.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;