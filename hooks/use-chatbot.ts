// Custom hook for Gemini AI chatbot
import { useState, useCallback } from 'react';

interface Message {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

interface ChatbotOptions {
    sessionId?: string;
    aqi?: number;
    location?: string;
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
    const [error, setError] = useState<string | null>(null);
    const sessionId = options.sessionId || 'default';

    const sendMessage = useCallback(async (message: string) => {
        if (!message.trim()) return;

        // Add user message immediately
        const userMessage: Message = {
            role: 'user',
            content: message,
            timestamp: new Date().toISOString(),
        };
        setMessages(prev => [...prev, userMessage]);

        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/chatbot/message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    session_id: sessionId,
                    message,
                    aqi: options.aqi,
                    location: options.location,
                    pollutants: options.pollutants,
                }),
            });

            if (!response.ok) {
                throw new Error(`Failed to send message: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success' && result.data && result.data.response) {
                const assistantMessage: Message = {
                    role: 'assistant',
                    content: result.data.response,
                    timestamp: result.data.timestamp,
                };
                setMessages(prev => [...prev, assistantMessage]);
            } else {
                throw new Error(result.message || 'Failed to get response');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error occurred');

            // Add error message
            const errorMessage: Message = {
                role: 'assistant',
                content: 'Sorry, I encountered an error. Please try again.',
                timestamp: new Date().toISOString(),
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setLoading(false);
        }
    }, [sessionId, options.aqi, options.location, options.pollutants]);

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
                setMessages(prev => [...prev, suggestionMessage]);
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
    }, [options.aqi]);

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
                setMessages(prev => [...prev, analysisMessage]);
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
    }, [options.aqi]);

    const clearMessages = useCallback(() => {
        setMessages([]);
        setError(null);
    }, []);

    return {
        messages,
        loading,
        error,
        sendMessage,
        getHealthSuggestions,
        getDetailedAnalysis,
        clearMessages,
    };
}
