// Custom hook for real-time AQI data with auto-refresh
import { useState, useEffect, useCallback } from 'react';

interface AQIData {
    location: string;
    timestamp: string;
    aqi: number;
    pollutants: {
        pm25: number;
        pm10: number;
        no2: number;
        so2: number;
        co: number;
        o3: number;
    };
    weather: {
        temperature: number;
        humidity: number;
        wind_speed: number;
        pressure: number;
    };
    data_source: string;
}

interface UseRealtimeAQIOptions {
    location: string;
    autoRefresh?: boolean;
    refreshInterval?: number; // in milliseconds
}

export function useRealtimeAQI({ location, autoRefresh = true, refreshInterval = 300000 }: UseRealtimeAQIOptions) {
    const [data, setData] = useState<AQIData | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const fetchData = useCallback(async () => {
        if (!location) return;

        setLoading(true);
        setError(null);

        try {
            const response = await fetch(`http://localhost:5000/api/realtime/current/${location}`);

            if (!response.ok) {
                throw new Error(`Failed to fetch data: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success' && result.data) {
                setData(result.data);
                setLastUpdated(new Date());
            } else {
                throw new Error(result.message || 'Failed to fetch AQI data');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error occurred');
        } finally {
            setLoading(false);
        }
    }, [location]);

    // Initial fetch
    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Auto-refresh
    useEffect(() => {
        if (!autoRefresh) return;

        const interval = setInterval(() => {
            fetchData();
        }, refreshInterval);

        return () => clearInterval(interval);
    }, [autoRefresh, refreshInterval, fetchData]);

    return {
        data,
        loading,
        error,
        lastUpdated,
        refresh: fetchData,
    };
}
