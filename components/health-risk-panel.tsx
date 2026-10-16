"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertTriangle, Shield, Activity, Users, Home, TreePine } from "lucide-react"
import { HealthAlerts } from "@/components/health-alerts"

interface HealthRiskPanelProps {
  healthAssessment: {
    risk_level: string
    recommendations: string[]
    sensitive_groups_warning: boolean
    outdoor_activity_recommendation: string
  }
  currentAQI: number
  location: string
  coordinates?: { lat: number; lon: number }
}

export function HealthRiskPanel({ healthAssessment, currentAQI, location, coordinates }: HealthRiskPanelProps) {
  const getRiskColor = (riskLevel: string) => {
    switch (riskLevel.toLowerCase()) {
      case "good":
        return "text-green-600"
      case "satisfactory":
        return "text-lime-600"
      case "moderate":
        return "text-yellow-600"
      case "poor":
        return "text-orange-600"
      case "very poor":
        return "text-red-600"
      case "severe":
        return "text-purple-700"
      default:
        return "text-muted-foreground"
    }
  }

  const getRiskIcon = (riskLevel: string) => {
    if (riskLevel.toLowerCase() === "good" || riskLevel.toLowerCase() === "satisfactory") {
      return <Shield className="h-5 w-5 text-green-500" />
    }
    return <AlertTriangle className="h-5 w-5 text-destructive" />
  }

  const getActivityRecommendations = (aqi: number) => {
    if (aqi <= 50) {
      return [
        {
          icon: <TreePine className="h-4 w-4" />,
          activity: "Outdoor Exercise",
          status: "Recommended",
          color: "text-green-500",
        },
        {
          icon: <Users className="h-4 w-4" />,
          activity: "Children Playing Outside",
          status: "Safe",
          color: "text-green-500",
        },
        {
          icon: <Activity className="h-4 w-4" />,
          activity: "Sports Activities",
          status: "Recommended",
          color: "text-green-500",
        },
        {
          icon: <Home className="h-4 w-4" />,
          activity: "Windows Open",
          status: "Recommended",
          color: "text-green-500",
        },
      ]
    } else if (aqi <= 100) {
      return [
        {
          icon: <TreePine className="h-4 w-4" />,
          activity: "Outdoor Exercise",
          status: "Satisfactory",
          color: "text-yellow-500",
        },
        {
          icon: <Users className="h-4 w-4" />,
          activity: "Children Playing Outside",
          status: "Caution",
          color: "text-yellow-500",
        },
        {
          icon: <Activity className="h-4 w-4" />,
          activity: "Sports Activities",
          status: "Reduce Intensity",
          color: "text-yellow-500",
        },
        {
          icon: <Home className="h-4 w-4" />,
          activity: "Windows Open",
          status: "Limited Time",
          color: "text-yellow-500",
        },
      ]
    } else if (aqi <= 200) {
      return [
        {
          icon: <TreePine className="h-4 w-4" />,
          activity: "Outdoor Exercise",
          status: "Limit for Sensitive Groups",
          color: "text-orange-500",
        },
        {
          icon: <Users className="h-4 w-4" />,
          activity: "Children Playing Outside",
          status: "Reduce Time",
          color: "text-orange-500",
        },
        {
          icon: <Activity className="h-4 w-4" />,
          activity: "Sports Activities",
          status: "Indoor Preferred",
          color: "text-orange-500",
        },
        {
          icon: <Home className="h-4 w-4" />,
          activity: "Windows Open",
          status: "Not Recommended",
          color: "text-orange-500",
        },
      ]
    } else if (aqi <= 300) {
      return [
        {
          icon: <TreePine className="h-4 w-4" />,
          activity: "Outdoor Exercise",
          status: "Avoid prolonged exertion",
          color: "text-red-500",
        },
        {
          icon: <Users className="h-4 w-4" />,
          activity: "Children Playing Outside",
          status: "Reduce outdoor exposure",
          color: "text-red-500",
        },
        {
          icon: <Activity className="h-4 w-4" />,
          activity: "Sports Activities",
          status: "Avoid strenuous outdoor activity",
          color: "text-red-500",
        },
        { icon: <Home className="h-4 w-4" />, activity: "Windows Open", status: "Keep Closed", color: "text-red-500" },
      ]
    } else {
      return [
        { icon: <TreePine className="h-4 w-4" />, activity: "Outdoor Exercise", status: "Avoid", color: "text-red-700" },
        { icon: <Users className="h-4 w-4" />, activity: "Children Playing Outside", status: "Stay Indoors", color: "text-red-700" },
        { icon: <Activity className="h-4 w-4" />, activity: "Sports Activities", status: "Avoid", color: "text-red-700" },
        { icon: <Home className="h-4 w-4" />, activity: "Windows Open", status: "Keep Closed", color: "text-red-700" },
      ]
    }
  }

  const activityRecommendations = getActivityRecommendations(currentAQI)

  return (
    <div className="space-y-6">
      {/* Health Alerts */}
      <HealthAlerts location={location} coordinates={coordinates} />

      {/* Main Health Risk Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {getRiskIcon(healthAssessment.risk_level)}
              <div>
                <CardTitle>Health Risk Assessment</CardTitle>
                <CardDescription>Current conditions in {location}</CardDescription>
              </div>
            </div>
            <Badge className={`${getRiskColor(healthAssessment.risk_level)} bg-transparent border-current`}>
              {healthAssessment.risk_level}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {healthAssessment.sensitive_groups_warning && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Sensitive Groups Warning:</strong> People with heart or lung disease, older adults, and
                  children should take extra precautions.
                </AlertDescription>
              </Alert>
            )}

            <div>
              <h4 className="font-medium mb-2">Health Recommendations:</h4>
              <ul className="space-y-2">
                {healthAssessment.recommendations.map((recommendation, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                    {recommendation}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-sm">
                <strong>Outdoor Activity Recommendation:</strong> {healthAssessment.outdoor_activity_recommendation}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity Guidelines */}
      <Card>
        <CardHeader>
          <CardTitle>Activity Guidelines</CardTitle>
          <CardDescription>Recommendations based on current air quality</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activityRecommendations.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                <div className="flex items-center gap-3">
                  {item.icon}
                  <span className="text-sm font-medium">{item.activity}</span>
                </div>
                <Badge variant="outline" className={`${item.color} border-current`}>
                  {item.status}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sensitive Groups Information */}
      <Card>
        <CardHeader>
          <CardTitle>Sensitive Groups</CardTitle>
          <CardDescription>Who should take extra precautions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4 className="font-medium text-sm">High Risk Groups:</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• People with heart disease</li>
                <li>• People with lung disease (asthma, COPD)</li>
                <li>• Older adults (65+)</li>
                <li>• Children and teenagers</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-sm">Symptoms to Watch For:</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• Coughing or throat irritation</li>
                <li>• Chest tightness or pain</li>
                <li>• Shortness of breath</li>
                <li>• Unusual fatigue</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
