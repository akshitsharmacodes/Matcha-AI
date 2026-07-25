import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

export default function ProctoringEngine({ videoRef, onWarning, isRunning }) {
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const requestRef = useRef();
  
  // Model refs
  const objectModelRef = useRef(null);
  
  // Tracking state
  const lastLookedAwayTime = useRef(null);
  const lookAwayTimeout = 5000; // 5 seconds tolerance
  
  useEffect(() => {
    const loadModels = async () => {
      try {
        await tf.ready();
        const objectModel = await cocoSsd.load();
        
        objectModelRef.current = objectModel;
        setModelsLoaded(true);
        console.log("Proctoring Models Loaded!");
      } catch (e) {
        console.error("Failed to load proctoring models", e);
      }
    };
    loadModels();
  }, []);

  useEffect(() => {
    if (!isRunning || !modelsLoaded || !videoRef.current) return;
    
    let isDetecting = false;

    const detect = async () => {
      if (isDetecting || !videoRef.current || videoRef.current.readyState < 2) {
        requestRef.current = requestAnimationFrame(detect);
        return;
      }
      
      isDetecting = true;
      try {
        const video = videoRef.current;
        
        // Detect Objects
        const predictions = await objectModelRef.current.detect(video);
        
        const hasPhone = predictions.some(p => p.class === 'cell phone' && p.score > 0.6);
        const hasPerson = predictions.some(p => p.class === 'person' && p.score > 0.5);

        if (hasPhone) {
          onWarning("Cell phone detected in frame. Please put your devices away.");
        }

        if (!hasPerson) {
          if (!lastLookedAwayTime.current) lastLookedAwayTime.current = Date.now();
          if (Date.now() - lastLookedAwayTime.current > lookAwayTimeout) {
            onWarning("No person detected. Please stay in front of the camera.");
            lastLookedAwayTime.current = Date.now(); // reset to prevent spam
          }
        } else {
          // Reset if looking forward
          lastLookedAwayTime.current = null;
        }

      } catch (err) {
        console.error("Proctoring detection error:", err);
      } finally {
        isDetecting = false;
        requestRef.current = requestAnimationFrame(detect);
      }
    };

    requestRef.current = requestAnimationFrame(detect);
    
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isRunning, modelsLoaded, videoRef, onWarning]);

  useEffect(() => {
    if (!isRunning) return;

    const handleFocusLoss = () => {
      onWarning("Focus lost. Please do not switch tabs or windows during the interview.");
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        onWarning("Window hidden. Please keep the interview window active.");
      }
    };

    window.addEventListener('blur', handleFocusLoss);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('blur', handleFocusLoss);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRunning, onWarning]);

  return null; // This is a logic-only component, it renders nothing
}
