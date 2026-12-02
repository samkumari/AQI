// Custom hook for Gemini AI chatbot
import { useState, useCallback, useEffect } from 'react';

interface Message {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

interface ChatbotOptions {
    aqi?: number;
    location?: string;
    language?: string;
    pollutants?: {
        pm25: number | null;
        pm10: number | null;
        no2: number | null;
        so2: number | null;
        co: number | null;
        o3: number | null;
    };
}

export function useChatbot(options: ChatbotOptions = {}) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [loading, setLoading] = useState(false);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isDemo, setIsDemo] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const loadHistory = async () => {
            try {
                const sessionResponse = await fetch('/api/auth/me');
                const session = sessionResponse.ok ? await sessionResponse.json() : null;
                if (session?.user?.isDemo) {
                    setIsDemo(true);
                    const stored = localStorage.getItem('aqi-demo-chat-history');
                    if (stored) {
                        const parsed: unknown = JSON.parse(stored);
                        if (Array.isArray(parsed)) {
                            const validMessages = parsed.filter((entry): entry is Message =>
                                entry
                                && (entry.role === 'user' || entry.role === 'assistant')
                                && typeof entry.content === 'string'
                                && typeof entry.timestamp === 'string',
                            ).slice(-40);
                            if (!cancelled) setMessages(validMessages);
                        }
                    }
                    return;
                }

                const response = await fetch('/api/chatbot/history');
                const result = await response.json();
                if (!response.ok) throw new Error(result.message || 'Unable to load chat history.');
                if (!cancelled && Array.isArray(result.messages)) setMessages(result.messages);
            } catch (err) {
                if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load chat history.');
            } finally {
                if (!cancelled) setHistoryLoading(false);
            }
        };
        void loadHistory();
        return () => { cancelled = true; };
    }, []);

    const updateMessages = useCallback((update: (current: Message[]) => Message[]) => {
        setMessages(current => {
            const next = update(current);
            if (isDemo) {
                try {
                    localStorage.setItem('aqi-demo-chat-history', JSON.stringify(next.slice(-40)));
                } catch {
                    setError('This browser could not save demo chat history.')
                }
            }
            return next;
        });
    }, [isDemo]);

    const sendMessage = useCallback(async (message: string) => {
        if (!message.trim()) return;

        // Add user message immediately
        const userMessage: Message = {
            role: 'user',
            content: message,
            timestamp: new Date().toISOString(),
        };
        updateMessages(prev => [...prev, userMessage]);

        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/chatbot/message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message,
                    language: options.language || 'auto',
                    aqi: options.aqi,
                    location: options.location,
                    pollutants: options.pollutants,
                }),
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(typeof result.message === 'string' ? result.message : `Failed to send message (${response.status}).`);
            }

            if (result.status === 'success' && typeof result.data?.response === 'string' && result.data.response.trim()) {
                const assistantMessage: Message = {
                    role: 'assistant',
                    content: result.data.response,
                    timestamp: result.data.timestamp,
                };
                updateMessages(prev => [...prev, assistantMessage]);
            } else {
                throw new Error(result.message || 'Failed to get response');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error occurred');

        } finally {
            setLoading(false);
        }
    }, [options.aqi, options.location, options.pollutants, options.language, updateMessages]);

    const getHealthSuggestions = useCallback(async (location: string) => {
        setLoading(true);
        setError(null);

        try {
            const aqiParam = options.aqi ? `?aqi=${options.aqi}` : '';
            const response = await fetch(`/api/chatbot/suggestions/${encodeURIComponent(location)}${aqiParam}`);

            if (!response.ok) {
                throw new Error(`Failed to get suggestions: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success' && result.data && result.data.suggestions) {
                const suggestionMessage: Message = {
                    role: 'assistant',
                    content: result.data.suggestions,
                    timestamp: result.data.timestamp,
                };
                updateMessages(prev => [...prev, suggestionMessage]);
                return result.data;
            } else {
                throw new Error(result.message || 'Failed to get suggestions');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error occurred');
            return null;
        } finally {
            setLoading(false);
        }
    }, [options.aqi, updateMessages]);

    const getDetailedAnalysis = useCallback(async (location: string) => {
        setLoading(true);
        setError(null);

        try {
            const aqiParam = options.aqi ? `?aqi=${options.aqi}` : '';
            const response = await fetch(`/api/chatbot/analyze/${encodeURIComponent(location)}${aqiParam}`);

            if (!response.ok) {
                throw new Error(`Failed to get analysis: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success' && result.data && result.data.analysis) {
                const analysisMessage: Message = {
                    role: 'assistant',
                    content: result.data.analysis,
                    timestamp: result.data.timestamp,
                };
                updateMessages(prev => [...prev, analysisMessage]);
                return result.data;
            } else {
                throw new Error(result.message || 'Failed to get analysis');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error occurred');
            return null;
        } finally {
            setLoading(false);
        }
    }, [options.aqi, updateMessages]);

    const clearMessages = useCallback(() => {
        setMessages([]);
        setError(null);
        if (isDemo) localStorage.removeItem('aqi-demo-chat-history');
    }, [isDemo]);

    return {
        messages,
        loading: loading || historyLoading,
        error,
        sendMessage,
        getHealthSuggestions,
        getDetailedAnalysis,
        clearMessages,
    };
}
