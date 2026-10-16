// Custom hook for current AQI data with auto-refresh
import { useState, useEffect, useCallback } from 'react';

interface AQIData {
    location: string;
    timestamp: string;
    aqi: number;
    pollutants: {
        pm25: number | null;
        pm10: number | null;
        no2: number | null;
        so2: number | null;
        co: number | null;
        o3: number | null;
    };
    weather: {
        temperature: number | null;
        humidity: number | null;
        wind_speed: number | null;
        pressure: number | null;
    } | null;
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
            const response = await fetch(`/api/current-air-quality/${encodeURIComponent(location)}`);

            if (!response.ok) {
                throw new Error(`Failed to fetch data: ${response.statusText}`);
            }

            const result = await response.json();

            if (result.status === 'success' && result.data) {
                const current = result.data;
                setData({
                    location: current.location,
                    timestamp: current.timestamp,
                    aqi: current.air_quality.aqi,
                    pollutants: {
                        pm25: current.air_quality.pm25,
                        pm10: current.air_quality.pm10,
                        no2: current.air_quality.no2,
                        so2: current.air_quality.so2,
                        co: current.air_quality.co,
                        o3: current.air_quality.o3,
                    },
                    weather: current.weather,
                    data_source: current.data_source,
                });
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
