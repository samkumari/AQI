"use client"

import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Sparkles } from 'lucide-react'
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
    const [language, setLanguage] = useState('auto')
    const [healthPreferences, setHealthPreferences] = useState('')
    const [profileStatus, setProfileStatus] = useState('')
    const scrollRef = useRef<HTMLDivElement>(null)
    const { messages, loading, error, sendMessage } = useChatbot({
        aqi,
        location,
        pollutants,
        language,
    })

    useEffect(() => {
        let cancelled = false
        fetch('/api/auth/profile')
            .then(async response => {
                const result = await response.json()
                if (!response.ok) throw new Error(result.message || 'Unable to load your preferences.')
                if (!cancelled) {
                    setLanguage(result.preferredLanguage || 'auto')
                    setHealthPreferences(result.healthPreferences || '')
                }
            })
            .catch(err => {
                if (!cancelled) setProfileStatus(err instanceof Error ? err.message : 'Unable to load your preferences.')
            })
        return () => { cancelled = true }
    }, [])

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
                await sendMessage('Give me practical health suggestions based on my current air quality.')
                break
            case 'analysis':
                await sendMessage('Explain my current air quality, health risks, and precautions.')
                break
            case 'safety':
                await sendMessage('Is it safe to go outside right now?')
                break
            case 'exercise':
                await sendMessage('Can I exercise outdoors today?')
                break
        }
    }

    const saveProfile = async () => {
        setProfileStatus('')
        try {
            const response = await fetch('/api/auth/profile', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ preferredLanguage: language, healthPreferences }),
            })
            const result = await response.json()
            if (!response.ok) throw new Error(result.message || 'Unable to save your preferences.')
            setProfileStatus('Preferences saved')
        } catch (err) {
            setProfileStatus(err instanceof Error ? err.message : 'Unable to save your preferences.')
        }
    }

    return (
        <Card className="flex h-[min(600px,calc(100dvh-5rem))] w-full flex-col">
            <CardHeader className="border-b p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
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
                        <Badge variant={aqi > 150 ? 'destructive' : aqi > 100 ? 'secondary' : 'default'}>
                            {location}: AQI {aqi}
                        </Badge>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                    <label htmlFor="chat-language" className="text-xs text-muted-foreground">Reply language</label>
                    <select
                        id="chat-language"
                        value={language}
                        onChange={event => setLanguage(event.target.value)}
                        className="h-8 rounded-md border bg-background px-2 text-xs"
                    >
                        <option value="auto">Auto-detect</option>
                        <option value="en">English</option>
                        <option value="hi">हिन्दी</option>
                        <option value="te">తెలుగు</option>
                        <option value="ta">தமிழ்</option>
                        <option value="kn">ಕನ್ನಡ</option>
                        <option value="ml">മലയാളം</option>
                        <option value="mr">मराठी</option>
                        <option value="bn">বাংলা</option>
                        <option value="gu">ગુજરાતી</option>
                        <option value="pa">ਪੰਜਾਬੀ</option>
                        <option value="or">ଓଡ଼ିଆ</option>
                        <option value="ur">اردو</option>
                        <option value="as">অসমীয়া</option>
                        <option value="brx">बड़ो</option>
                        <option value="doi">डोगरी</option>
                        <option value="kok">कोंकणी</option>
                        <option value="ks">کٲشُر</option>
                        <option value="mai">मैथिली</option>
                        <option value="mni">মেইতেইলোন্</option>
                        <option value="sa">संस्कृतम्</option>
                        <option value="sat">ᱥᱟᱱᱛᱟᱲᱤ</option>
                        <option value="sd">سنڌي</option>
                    </select>
                    <details className="group relative">
                        <summary className="cursor-pointer text-xs text-primary">Personalize advice</summary>
                        <div className="absolute z-20 mt-2 w-[min(20rem,80vw)] rounded-md border bg-background p-3 shadow-lg">
                            <label htmlFor="health-preferences" className="mb-2 block text-xs text-muted-foreground">
                                Optional health or accessibility preferences (avoid sharing sensitive details you do not want stored)
                            </label>
                            <textarea
                                id="health-preferences"
                                value={healthPreferences}
                                onChange={event => setHealthPreferences(event.target.value.slice(0, 500))}
                                maxLength={500}
                                rows={3}
                                className="w-full rounded-md border bg-background p-2 text-sm"
                                placeholder="For example: I prefer low-cost indoor exercise ideas."
                            />
                            <div className="mt-2 flex items-center justify-between">
                                <span role="status" className="text-xs text-muted-foreground">{profileStatus}</span>
                                <Button type="button" size="sm" onClick={saveProfile}>Save preferences</Button>
                            </div>
                        </div>
                    </details>
                </div>
            </CardHeader>

            <CardContent className="flex-1 p-0 overflow-hidden">
                <ScrollArea className="h-full p-4" ref={scrollRef}>
                    {messages.length === 0 && (
                        <div className="flex flex-col items-center justify-center h-full text-center p-8">
                            <Bot className="h-16 w-16 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-semibold mb-2">Welcome to AI Health Assistant</h3>
                            <p className="text-sm text-muted-foreground mb-6">
                                            Ask me anything about air quality in your language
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

            <CardFooter className="border-t p-3 sm:p-4">
                <div className="flex gap-2 w-full">
                    <Input
                        placeholder="Ask about air quality in any language..."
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
