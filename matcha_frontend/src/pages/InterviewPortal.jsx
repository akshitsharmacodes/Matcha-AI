import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Activity, AlertTriangle, Video } from 'lucide-react';
import ProctoringEngine from '../components/ProctoringEngine';

export default function InterviewPortal() {
  const { token } = useParams();
  const navigate = useNavigate();
  
  const [sessionData, setSessionData] = useState(null);
  const [error, setError] = useState(null);
  
  const [isConnected, setIsConnected] = useState(false);
  const [warningMessage, setWarningMessage] = useState(null);
  const [warningsCount, setWarningsCount] = useState(0);
  const [proctoringLog, setProctoringLog] = useState([]);
  
  // WebRTC Refs
  const videoRef = useRef(null); // Used for Proctoring

  useEffect(() => {
    // Validate the session token with the Backend
    const fetchToken = async () => {
      try {
        const response = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'}/api/interviews/get_token/${token}/`);
        setSessionData(response.data);
      } catch (err) {
        console.error("Session Error:", err);
        setError("Invalid or expired interview session.");
      }
    };
    fetchToken();
  }, [token]);

  const startInterview = async () => {
    if (!sessionData) {
      alert("Please wait for the session to load.");
      return;
    }

    try {
      // TEMPORARILY DISABLED PROCTORING CAMERA CAPTURE FOR TESTING
      // If Windows locks the camera here, the iframe might fail to load silently.
      // const ms = await navigator.mediaDevices.getUserMedia({ video: true });
      // if (videoRef.current) {
      //   videoRef.current.srcObject = ms;
      // }

      setIsConnected(true);
    } catch (err) {
      console.error("Failed to start interview:", err);
      alert("Could not access camera for proctoring. Camera access is required.");
    }
  };

  const endInterview = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
    setIsConnected(false);
    navigate('/');
  };

  const handleWarning = (msg) => {
    if (warningMessage) return; // don't stack warnings
    setWarningMessage(msg);
    setWarningsCount(prev => prev + 1);
    setProctoringLog(prev => [...prev, { time: new Date().toISOString(), violation: msg }]);
    
    // Auto clear the warning after 5 seconds to be less intrusive
    setTimeout(() => {
      setWarningMessage(null);
    }, 5000);
  };

  const clearWarning = () => setWarningMessage(null);

  if (error) {
    return (
      <div className="min-h-screen bg-[#0c0a09] flex items-center justify-center font-sans">
        <div className="text-white text-center">
          <h1 className="text-2xl font-bold mb-2">Session Error</h1>
          <p className="text-gray-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0c0a09] text-white flex flex-col font-sans overflow-hidden relative">
      
      {/* User Camera Preview for Proctoring */}
      <div className={`fixed bottom-6 right-6 w-56 h-40 bg-gray-900 rounded-xl overflow-hidden border-2 border-gray-700 shadow-2xl z-40 transition-all duration-500 ${isConnected ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}`}>
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
        <div className="absolute bottom-2 left-2 flex items-center gap-1.5 bg-black/60 px-2 py-1 rounded text-xs font-medium text-white backdrop-blur-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Proctoring Active
        </div>
      </div>
      <ProctoringEngine videoRef={videoRef} onWarning={handleWarning} isRunning={isConnected && !warningMessage} />

      {/* Subtle Warning Overlay */}
      {warningMessage && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl flex items-center gap-4 px-6 py-3 animate-in slide-in-from-top-4 duration-300">
          <AlertTriangle className="w-6 h-6 text-yellow-500 shrink-0 animate-pulse" />
          <p className="text-gray-300 text-sm font-medium">Your test may be terminated if you are cheating by the admin. ({warningMessage})</p>
          <button 
            onClick={clearWarning}
            className="text-gray-500 hover:text-white transition-colors ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Background Glow */}
      <div className={`absolute top-1/2 left-1/2 w-[800px] h-[800px] rounded-full filter blur-[120px] opacity-20 -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-all duration-1000 ${isConnected ? 'bg-indigo-500' : 'bg-gray-800'}`}></div>

      {/* Header */}
      <header className="p-6 flex justify-between items-center relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-500 rounded flex items-center justify-center font-bold text-white text-lg">M</div>
          <span className="font-medium tracking-wide">AI Interviewer</span>
        </div>
        <div className="text-sm font-medium text-gray-400">
          {isConnected ? <span className="text-emerald-400 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Live Session</span> : 'Ready to begin'}
        </div>
        {isConnected && (
           <button 
            onClick={endInterview}
            className="bg-red-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-red-700 transition-colors"
          >
            End Interview
          </button>
        )}
      </header>

      {/* Main UI */}
      <main className="flex-1 flex flex-col items-center justify-center relative z-10 px-4 pb-8">
        
        {isConnected ? (
          <div className="w-full flex-1 min-h-[600px] flex flex-col relative rounded-2xl overflow-hidden border border-gray-800 shadow-2xl bg-gray-900/50">
            <iframe 
              src={`https://bey.chat/20764bff-99a2-49a8-893b-5f15b72620b0?candidate_token=${sessionData?.session_token || token}`} 
              className="flex-1 w-full border-0 rounded-2xl"
              allow="camera *; microphone *; autoplay *; display-capture *; fullscreen *; clipboard-read; clipboard-write"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center">
            <div className="mb-12 relative flex items-center justify-center">
              <div className="w-48 h-48 rounded-full border border-gray-800 flex items-center justify-center bg-gray-900">
                <Video className="text-gray-600 w-16 h-16" />
              </div>
            </div>
            <button 
              onClick={startInterview}
              disabled={!sessionData}
              className="bg-white text-black px-8 py-4 rounded-full font-bold text-lg hover:bg-gray-200 transition-transform transform hover:scale-105 disabled:opacity-50 shadow-[0_0_40px_rgba(255,255,255,0.3)]"
            >
              Start Interview
            </button>
            {!sessionData && (
              <p className="mt-4 text-gray-500 text-sm animate-pulse">Validating session...</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
