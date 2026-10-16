"use client"

import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Sparkles, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { useChatbot } from '@/hooks/use-chatbot'

interface AIChatbotProps {
    location?: string
    aqi?: number
    pollutants?: {
        pm25: number | null
        pm10: number | null
        no2: number | null
        so2: number | null
        co: number | null
        o3: number | null
    }
}

export function AIChatbot({ location, aqi, pollutants }: AIChatbotProps) {
    const [input, setInput] = useState('')
    const scrollRef = useRef<HTMLDivElement>(null)
    const { messages, loading, error, sendMessage, getHealthSuggestions, getDetailedAnalysis } = useChatbot({
        sessionId: `session-${Date.now()}`,
        aqi,
        location,
        pollutants,
    })

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
    }, [messages])

    const handleSend = async () => {
        if (!input.trim() || loading) return

        await sendMessage(input)
        setInput('')
    }

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSend()
        }
    }

    const handleQuickAction = async (action: string) => {
        if (!location) return

        switch (action) {
            case 'suggestions':
                await getHealthSuggestions(location)
                break
            case 'analysis':
                await getDetailedAnalysis(location)
                break
            case 'safety':
                await sendMessage('Is it safe to go outside right now?')
                break
            case 'exercise':
                await sendMessage('Can I exercise outdoors today?')
                break
        }
    }

    return (
        <Card className="w-full h-[600px] flex flex-col">
            <CardHeader className="border-b">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg">
                            <Sparkles className="h-5 w-5 text-white" />
                        </div>
                        <div>
                            <CardTitle className="text-lg">AI Health Assistant</CardTitle>
                            <CardDescription>Powered by Gemini AI</CardDescription>
                        </div>
                    </div>
                    {location && aqi && (
                        <Badge variant={aqi > 150 ? 'destructive' : aqi > 100 ? 'warning' : 'default'}>
                            {location}: AQI {aqi}
                        </Badge>
                    )}
                </div>
            </CardHeader>

            <CardContent className="flex-1 p-0 overflow-hidden">
                <ScrollArea className="h-full p-4" ref={scrollRef}>
                    {messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full text-center p-8">
                            <Bot className="h-16 w-16 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-semibold mb-2">Welcome to AI Health Assistant</h3>
                            <p className="text-sm text-muted-foreground mb-6">
                                Ask me anything about air quality and health recommendations
                            </p>

                            {location && (
                                <div className="grid grid-cols-2 gap-2 w-full max-w-md">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickAction('suggestions')}
                                        disabled={loading}
                                    >
                                        <Sparkles className="h-4 w-4 mr-2" />
                                        Health Tips
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickAction('analysis')}
                                        disabled={loading}
                                    >
                                        <Bot className="h-4 w-4 mr-2" />
                                        Detailed Analysis
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickAction('safety')}
                                        disabled={loading}
                                    >
                                        Is it safe?
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleQuickAction('exercise')}
                                        disabled={loading}
                                    >
                                        Can I exercise?
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="space-y-4">
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'
                                    }`}
                            >
                                {message.role === 'assistant' && (
                                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                                        <Bot className="h-5 w-5 text-white" />
                                    </div>
                                )}

                                <div
                                    className={`max-w-[80%] rounded-lg p-3 ${message.role === 'user'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'bg-muted'
                                        }`}
                                >
                                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                                    <p className="text-xs opacity-70 mt-1">
                                        {new Date(message.timestamp).toLocaleTimeString()}
                                    </p>
                                </div>

                                {message.role === 'user' && (
                                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                                        <User className="h-5 w-5 text-primary-foreground" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="flex gap-3 justify-start">
                                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                                    <Bot className="h-5 w-5 text-white" />
                                </div>
                                <div className="bg-muted rounded-lg p-3">
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                </div>
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </CardContent>

            <CardFooter className="border-t p-4">
                <div className="flex gap-2 w-full">
                    <Input
                        placeholder="Ask about air quality and health..."
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        disabled={loading}
                        className="flex-1"
                    />
                    <Button
                        onClick={handleSend}
                        disabled={loading || !input.trim()}
                        size="icon"
                    >
                        {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Send className="h-4 w-4" />
                        )}
                    </Button>
                </div>
            </CardFooter>

            {error && (
                <div className="px-4 pb-4">
                    <div className="bg-destructive/10 text-destructive text-sm p-2 rounded">
                        {error}
                    </div>
                </div>
            )}
        </Card>
    )
}
