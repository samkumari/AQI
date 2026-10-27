"use client"

import { useState } from 'react'
import { Maximize2, MessageCircle, Minimize2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AIChatbot } from '@/components/ai-chatbot'
import { cn } from '@/lib/utils'

interface FloatingChatbotProps {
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

export function FloatingChatbot({ location, aqi, pollutants }: FloatingChatbotProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [isMinimized, setIsMinimized] = useState(false)
    const [isFullscreen, setIsFullscreen] = useState(false)

    return (
        <>
            {/* Floating Action Button */}
            {!isOpen && (
                <Button
                    onClick={() => setIsOpen(true)}
                    size="lg"
                    className={cn(
                        "fixed bottom-6 right-6 z-50 h-16 w-16 rounded-full shadow-2xl",
                        "bg-gradient-to-br from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600",
                        "transition-all duration-300 hover:scale-110",
                        "animate-pulse"
                    )}
                >
                    <MessageCircle className="h-8 w-8 text-white" />
                    <span className="sr-only">Open AI Chatbot</span>
                </Button>
            )}

            {/* Chat Panel */}
            {isOpen && (
                <div
                    className={cn(
                        "fixed z-50 transition-all duration-300 ease-in-out",
                        isMinimized
                            ? "bottom-2 right-2 w-[calc(100vw-1rem)] max-w-80 md:bottom-6 md:right-6"
                            : "bottom-2 right-2 max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-[450px] md:bottom-6 md:right-6"
                    )}
                >
                    {/* Minimized State */}
                    {isMinimized ? (
                        <div className="bg-gradient-to-br from-purple-500 to-pink-500 rounded-lg shadow-2xl p-4">
                            <div className="flex items-center justify-between text-white">
                                <div className="flex items-center gap-2">
                                    <MessageCircle className="h-5 w-5" />
                                    <span className="font-semibold">AI Assistant</span>
                                </div>
                                <div className="flex gap-2">
                                    <Button
                                        onClick={() => setIsMinimized(false)}
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-white hover:bg-white/20"
                                    >
                                        <MessageCircle className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        onClick={() => setIsOpen(false)}
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-white hover:bg-white/20"
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* Expanded Chat Panel */
                        <div
                            className={cn(
                                "fixed z-50 flex flex-col bg-background shadow-2xl border overflow-hidden",
                                isFullscreen
                                    ? "inset-0 rounded-none"
                                    : "bottom-2 right-2 rounded-lg"
                            )}
                            style={isFullscreen ? undefined : {
                                width: 'min(450px, calc(100vw - 1rem))',
                                height: 'min(600px, calc(100dvh - 1rem))',
                                minWidth: 'min(320px, calc(100vw - 1rem))',
                                minHeight: '360px',
                                maxWidth: 'calc(100vw - 1rem)',
                                maxHeight: 'calc(100dvh - 1rem)',
                                resize: 'both',
                            }}
                        >
                            {/* Header */}
                            <div className="shrink-0 bg-gradient-to-br from-purple-500 to-pink-500 p-3 flex items-center justify-between">
                                <div className="flex items-center gap-2 text-white">
                                    <MessageCircle className="h-5 w-5" />
                                    <span className="font-semibold">AI Health Assistant</span>
                                </div>
                                <div className="flex gap-1">
                                    <Button
                                        onClick={() => setIsFullscreen(value => !value)}
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-white hover:bg-white/20"
                                        aria-label={isFullscreen ? "Exit full screen" : "Make chatbot full screen"}
                                        title={isFullscreen ? "Exit full screen" : "Full screen"}
                                    >
                                        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                                    </Button>
                                    <Button
                                        onClick={() => {
                                            setIsFullscreen(false)
                                            setIsMinimized(true)
                                        }}
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-white hover:bg-white/20"
                                        aria-label="Minimize chatbot"
                                    >
                                        <Minimize2 className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        onClick={() => {
                                            setIsFullscreen(false)
                                            setIsOpen(false)
                                        }}
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-white hover:bg-white/20"
                                        aria-label="Close chatbot"
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>

                            {/* Chat Content */}
                            <div className="min-h-0 flex-1">
                                <AIChatbot
                                    location={location}
                                    aqi={aqi}
                                    pollutants={pollutants}
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Backdrop for mobile */}
            {isOpen && !isMinimized && (
                <div
                    className="fixed inset-0 bg-black/20 z-40 md:hidden"
                    onClick={() => setIsMinimized(true)}
                />
            )}
        </>
    )
}
