"""
Gemini AI Chatbot Service (REST API Version)
Provides healthcare assistance and personalized recommendations based on air quality data
Uses Gemini REST API for Python 3.7 compatibility
"""

import os
import json
import requests
from typing import Dict, List, Optional
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

class GeminiChatbotService:
    def __init__(self):
        self.api_key = os.getenv('GOOGLE_AI_API_KEY')
        if not self.api_key:
            raise ValueError("GOOGLE_AI_API_KEY not found in environment variables")
        
        self.base_url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent"
        self.chat_sessions = {}  # Store chat sessions by session_id
    
    def _call_gemini_api(self, prompt: str) -> Optional[str]:
        """Call Gemini API with a prompt"""
        try:
            payload = {
                "contents": [{
                    "parts": [{
                        "text": prompt
                    }]
                }],
                "generationConfig": {
                    "maxOutputTokens": 512,
                    "thinkingConfig": {"thinkingBudget": 0}
                }
            }
            
            headers = {
                'Content-Type': 'application/json',
                'x-goog-api-key': self.api_key
            }
            
            response = requests.post(self.base_url, json=payload, headers=headers, timeout=60)
            response.raise_for_status()
            
            data = response.json()
            
            if 'candidates' in data and len(data['candidates']) > 0:
                candidate = data['candidates'][0]
                if 'content' in candidate and 'parts' in candidate['content']:
                    return candidate['content']['parts'][0]['text']
            
            print(f"Warning: Unexpected Gemini API response format: {data}")
            return None
            
        except requests.exceptions.Timeout as e:
            print(f"Gemini API timeout error: {e}")
            return None
        except requests.exceptions.RequestException as e:
            print(f"Gemini API request error: {e}")
            if hasattr(e, 'response') and e.response is not None:
                print(f"Response status: {e.response.status_code}")
                print(f"Response body: {e.response.text[:500]}")
            return None
        except Exception as e:
            print(f"Unexpected error calling Gemini API: {type(e).__name__}: {e}")
            import traceback
            traceback.print_exc()
            return None
    
    def create_health_context(self, aqi: int, location: str, pollutants: Dict = None) -> str:
        """Create context string with AQI and pollutant data"""
        context = f"""
You are an AI health assistant for an air quality monitoring system.

Current Air Quality Information:
- Location: {location}
- AQI (Air Quality Index): {aqi}
- Health Risk Level: {self._get_risk_level(aqi)}
"""
        
        if pollutants:
            context += "\nPollutant Levels:\n"
            if 'pm25' in pollutants:
                context += f"- PM2.5: {pollutants['pm25']:.2f} μg/m³\n"
            if 'pm10' in pollutants:
                context += f"- PM10: {pollutants['pm10']:.2f} μg/m³\n"
            if 'no2' in pollutants:
                context += f"- NO₂: {pollutants['no2']:.2f} μg/m³\n"
            if 'so2' in pollutants:
                context += f"- SO₂: {pollutants['so2']:.2f} μg/m³\n"
            if 'co' in pollutants:
                context += f"- CO: {pollutants['co']:.3f} mg/m³\n"
            if 'o3' in pollutants:
                context += f"- O₃: {pollutants['o3']:.2f} μg/m³\n"
        
        context += """
Your role:
1. Provide clear, empathetic health advice based on current air quality
2. Give specific, actionable recommendations
3. Warn sensitive groups (children, elderly, people with respiratory conditions)
4. Suggest protective measures when needed
5. Be concise but comprehensive

Guidelines:
- Use simple, non-technical language
- Be supportive and reassuring
- Provide practical tips
- Mention when to seek medical help if AQI is very high
- Keep responses under 200 words unless asked for details
"""
        return context
    
    def _get_risk_level(self, aqi: int) -> str:
        """Get health risk level using CPCB India AQI categories."""
        if aqi <= 50:
            return "Good - Air quality is satisfactory"
        elif aqi <= 100:
            return "Satisfactory - Sensitive people should monitor symptoms"
        elif aqi <= 200:
            return "Moderate - Sensitive groups should limit prolonged outdoor exertion"
        elif aqi <= 300:
            return "Poor - Reduce prolonged outdoor exertion"
        elif aqi <= 400:
            return "Very Poor - Avoid outdoor exercise and stay in cleaner air"
        else:
            return "Severe - Avoid outdoor exposure"
    
    def get_health_suggestions(self, aqi: int, location: str, pollutants: Dict = None) -> Dict:
        """Get automated health suggestions based on AQI"""
        try:
            context = self.create_health_context(aqi, location, pollutants)
            prompt = f"""{context}

Based on the current air quality, provide:
1. A brief health risk assessment (2-3 sentences)
2. Top 3 recommendations for the general public
3. Specific warnings for sensitive groups
4. Outdoor activity guidance

Format your response clearly with these sections."""
            
            response_text = self._call_gemini_api(prompt)
            
            if response_text:
                return {
                    'success': True,
                    'suggestions': response_text,
                    'aqi': aqi,
                    'location': location,
                    'risk_level': self._get_risk_level(aqi),
                    'timestamp': datetime.now().isoformat()
                }
            else:
                return {
                    'success': False,
                    'error': 'No response from Gemini API',
                    'message': 'Failed to generate health suggestions'
                }
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Failed to generate health suggestions'
            }
    
    def send_message(self, session_id: str, message: str, aqi: int = None, 
                    location: str = None, pollutants: Dict = None) -> Dict:
        """Send a message and get a response"""
        try:
            # Create or get existing chat session
            if session_id not in self.chat_sessions:
                self.chat_sessions[session_id] = {
                    'history': [],
                    'context': None,
                    'created_at': datetime.now().isoformat()
                }
                
                # Add context if available
                if aqi is not None and location:
                    context = self.create_health_context(aqi, location, pollutants)
                    self.chat_sessions[session_id]['context'] = context
            
            chat_session = self.chat_sessions[session_id]
            
            # Build full prompt with history
            full_prompt = ""
            if chat_session['context'] and len(chat_session['history']) == 0:
                full_prompt += chat_session['context'] + "\n\n"
            
            # Add conversation history
            for msg in chat_session['history'][-6:]:  # Last 3 exchanges
                full_prompt += f"{msg['role']}: {msg['content']}\n"
            
            full_prompt += f"User: {message}\nAssistant:"
            
            # Get response from Gemini
            response_text = self._call_gemini_api(full_prompt)
            
            if response_text:
                # Store in history
                chat_session['history'].append({
                    'role': 'User',
                    'content': message,
                    'timestamp': datetime.now().isoformat()
                })
                chat_session['history'].append({
                    'role': 'Assistant',
                    'content': response_text,
                    'timestamp': datetime.now().isoformat()
                })
                
                return {
                    'success': True,
                    'response': response_text,
                    'session_id': session_id,
                    'timestamp': datetime.now().isoformat()
                }
            else:
                return {
                    'success': False,
                    'error': 'No response from Gemini API',
                    'message': 'Failed to send message'
                }
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Failed to send message'
            }
    
    def analyze_aqi_for_location(self, aqi: int, location: str, pollutants: Dict = None) -> Dict:
        """Analyze AQI and provide detailed health analysis"""
        try:
            context = self.create_health_context(aqi, location, pollutants)
            prompt = f"""{context}

Provide a comprehensive health analysis including:

1. **Current Situation**: Brief overview of air quality status
2. **Health Impacts**: What health effects people might experience
3. **Who's at Risk**: Specific vulnerable groups
4. **Protection Measures**: 
   - Indoor air quality tips
   - Outdoor precautions
   - Mask recommendations (if needed)
5. **Activity Recommendations**:
   - Safe activities
   - Activities to avoid
   - Best times for outdoor activities
6. **When to Seek Help**: Warning signs that require medical attention

Be specific and actionable."""
            
            response_text = self._call_gemini_api(prompt)
            
            if response_text:
                return {
                    'success': True,
                    'analysis': response_text,
                    'aqi': aqi,
                    'location': location,
                    'risk_level': self._get_risk_level(aqi),
                    'timestamp': datetime.now().isoformat()
                }
            else:
                return {
                    'success': False,
                    'error': 'No response from Gemini API',
                    'message': 'Failed to analyze AQI'
                }
        except Exception as e:
            return {
                'success': False,
                'error': str(e),
                'message': 'Failed to analyze AQI'
            }
    
    def get_chat_history(self, session_id: str) -> Dict:
        """Get chat history for a session"""
        if session_id not in self.chat_sessions:
            return {
                'success': False,
                'message': 'Session not found'
            }
        
        chat_session = self.chat_sessions[session_id]
        
        return {
            'success': True,
            'session_id': session_id,
            'history': chat_session['history'],
            'created_at': chat_session['created_at']
        }
    
    def clear_session(self, session_id: str) -> Dict:
        """Clear a chat session"""
        if session_id in self.chat_sessions:
            del self.chat_sessions[session_id]
            return {
                'success': True,
                'message': 'Session cleared'
            }
        return {
            'success': False,
            'message': 'Session not found'
        }

# Service instance
gemini_chatbot_service = GeminiChatbotService()
