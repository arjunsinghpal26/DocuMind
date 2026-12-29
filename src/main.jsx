import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { FeedbackProvider } from './components/Feedback.jsx';
import SetupNotice from './components/SetupNotice.jsx';
import { isSupabaseReady } from './lib/supabase.js';
import './index.css';

createRoot(document.getElementById('root')).render(<StrictMode>{isSupabaseReady ? <FeedbackProvider><App /></FeedbackProvider> : <SetupNotice />}</StrictMode>);
