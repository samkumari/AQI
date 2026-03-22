# Floating Chatbot - Quick Start Guide

## Overview
The floating chatbot provides a persistent AI health assistant that's accessible from any page in your application.

## Features
- 🎯 Floating Action Button (FAB) in bottom-right corner
- 💬 Slide-out chat panel
- 📱 Minimize/Maximize functionality
- 🎨 Animated gradient design
- 📲 Mobile-responsive with backdrop
- ✨ Pulse animation to attract attention

## Usage

### Basic Implementation

Add to your main layout or any page:

```tsx
import { FloatingChatbot } from '@/components/floating-chatbot'

export default function Layout({ children }) {
  return (
    <>
      {children}
      <FloatingChatbot />
    </>
  )
}
```

### With Real-Time AQI Data

```tsx
'use client'

import { FloatingChatbot } from '@/components/floating-chatbot'
import { useRealtimeAQI } from '@/hooks/use-realtime-aqi'

export default function Page() {
  const { data } = useRealtimeAQI({ location: 'Delhi' })

  return (
    <div>
      {/* Your page content */}
      
      <FloatingChatbot
        location={data?.location}
        aqi={data?.aqi}
        pollutants={data?.pollutants}
      />
    </div>
  )
}
```

### In Root Layout (Recommended)

Add to `app/layout.tsx` for site-wide availability:

```tsx
import { FloatingChatbot } from '@/components/floating-chatbot'

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <FloatingChatbot 
          location="Delhi"
          aqi={157}
          pollutants={{
            pm25: 68.51,
            pm10: 92.93,
            no2: 45.2,
            so2: 12.3,
            co: 0.5,
            o3: 35.4
          }}
        />
      </body>
    </html>
  )
}
```

## Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `location` | string | No | Current location name |
| `aqi` | number | No | Current AQI value |
| `pollutants` | object | No | Pollutant levels (pm25, pm10, no2, so2, co, o3) |

## States

### 1. Closed (FAB Only)
- Floating button in bottom-right corner
- Pulse animation
- Gradient purple-pink design

### 2. Minimized
- Compact header bar
- Shows "AI Assistant" title
- Expand and close buttons

### 3. Expanded (Full Chat)
- Complete chat interface
- 600px height
- All chatbot features available

## Customization

### Change Position

```tsx
// Modify the className in floating-chatbot.tsx
className="fixed bottom-6 left-6 z-50"  // Bottom-left
className="fixed top-6 right-6 z-50"    // Top-right
```

### Change Colors

```tsx
// Update gradient in floating-chatbot.tsx
className="bg-gradient-to-br from-blue-500 to-cyan-500"
```

### Change Size

```tsx
// Modify width in floating-chatbot.tsx
isMinimized
  ? "bottom-6 right-6 w-96"              // Larger minimized
  : "bottom-6 right-6 w-[500px]"         // Larger expanded
```

## Mobile Behavior

- On mobile, clicking the backdrop minimizes the chat
- Full-screen overlay prevents interaction with page content
- Responsive width adjustments

## Keyboard Shortcuts

- `Enter` - Send message (in chat input)
- `Esc` - Close chat (when focused)

## Example: Dynamic Location

```tsx
'use client'

import { useState } from 'react'
import { FloatingChatbot } from '@/components/floating-chatbot'
import { useRealtimeAQI } from '@/hooks/use-realtime-aqi'

export default function Dashboard() {
  const [selectedCity, setSelectedCity] = useState('Delhi')
  const { data } = useRealtimeAQI({ location: selectedCity })

  return (
    <div>
      <select onChange={(e) => setSelectedCity(e.target.value)}>
        <option value="Delhi">Delhi</option>
        <option value="Mumbai">Mumbai</option>
        <option value="Bangalore">Bangalore</option>
      </select>

      <FloatingChatbot
        location={selectedCity}
        aqi={data?.aqi}
        pollutants={data?.pollutants}
      />
    </div>
  )
}
```

## Tips

1. **Add to Layout**: Place in root layout for site-wide access
2. **Pass Real Data**: Connect to `useRealtimeAQI` hook for live data
3. **Mobile Testing**: Test on mobile devices for responsive behavior
4. **Z-Index**: Ensure z-50 is highest in your app
5. **Performance**: Component is lightweight and won't impact performance

## Troubleshooting

**Chat doesn't open:**
- Check if button is visible (z-index conflicts)
- Verify component is rendered

**Styling issues:**
- Ensure Tailwind CSS is configured
- Check for CSS conflicts

**API not responding:**
- Verify backend is running on port 5000
- Check API key in `.env` file

## Next Steps

- Customize colors to match your brand
- Add notification badges for new messages
- Integrate with user authentication
- Add chat history persistence
