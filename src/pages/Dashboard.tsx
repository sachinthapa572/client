import { format } from 'date-fns';
import { Activity, AlertTriangle, Clock, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { alertsService, readingsService } from '../utils/api';

interface Stats {
  total_readings: number;
  average_glucose: number;
  min_glucose: number;
  max_glucose: number;
  low_readings: number;
  high_readings: number;
  normal_readings: number;
  time_in_range: number;
}

interface AlertData {
  id: string;
  alert_type: string;
  message: string;
  acknowledged: boolean;
  created_at: string;
  glucose_level: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentAlerts, setRecentAlerts] = useState<AlertData[]>([]);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [statsResponse, alertsResponse, trendsResponse] = await Promise.all([
        readingsService.getStats('week'),
        alertsService.getHistory({ limit: 5, acknowledged: false }),
        readingsService.getTrends({ days: 7, groupBy: 'day' }),
      ]);

      setStats(statsResponse.data);
      setRecentAlerts(alertsResponse.data.alerts);
      setChartData(trendsResponse.data.trends.map((trend: any) => ({
        date: format(new Date(trend.period), 'MMM dd'),
        glucose: Math.round(trend.avg_glucose),
        min: Math.round(trend.min_glucose),
        max: Math.round(trend.max_glucose),
      })));
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Average Glucose',
      value: stats ? `${Math.round(stats.average_glucose)} mg/dL` : 'N/A',
      icon: Activity,
      color: 'bg-blue-500',
      change: null,
    },
    {
      title: 'Time in Range',
      value: stats ? `${stats.time_in_range}%` : 'N/A',
      icon: Target,
      color: 'bg-green-500',
      change: null,
    },
    {
      title: 'High Readings',
      value: stats ? stats.high_readings.toString() : '0',
      icon: TrendingUp,
      color: 'bg-red-500',
      change: null,
    },
    {
      title: 'Low Readings',
      value: stats ? stats.low_readings.toString() : '0',
      icon: TrendingDown,
      color: 'bg-yellow-500',
      change: null,
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, {user?.firstName}!
        </h1>
        <p className="text-gray-600 mt-2">Here's your diabetes management overview for the past week.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((card, index) => (
          <div key={index} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{card.title}</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{card.value}</p>
              </div>
              <div className={`p-3 rounded-lg ${card.color}`}>
                <card.icon className="h-6 w-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Glucose Trends Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">7-Day Glucose Trends</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={[50, 300]} />
                <Tooltip
                  formatter={(value, name) => [`${value} mg/dL`, name === 'glucose' ? 'Average' : name]}
                />
                <Line
                  type="monotone"
                  dataKey="glucose"
                  stroke="#3B82F6"
                  strokeWidth={3}
                  dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="max"
                  stroke="#EF4444"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="min"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No readings data available</p>
                <p className="text-sm">Start recording your glucose levels to see trends</p>
              </div>
            </div>
          )}
        </div>

        {/* Recent Alerts */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Recent Alerts</h2>
            <AlertTriangle className="h-5 w-5 text-yellow-500" />
          </div>

          {recentAlerts.length > 0 ? (
            <div className="space-y-4">
              {recentAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`p-4 rounded-lg border ${
                    alert.alert_type === 'critical'
                      ? 'bg-red-50 border-red-200'
                      : alert.alert_type === 'high'
                      ? 'bg-orange-50 border-orange-200'
                      : 'bg-yellow-50 border-yellow-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className={`font-medium ${
                        alert.alert_type === 'critical'
                          ? 'text-red-800'
                          : alert.alert_type === 'high'
                          ? 'text-orange-800'
                          : 'text-yellow-800'
                      }`}>
                        {alert.message}
                      </p>
                      <div className="flex items-center mt-2 text-sm text-gray-600">
                        <Clock className="h-4 w-4 mr-1" />
                        {format(new Date(alert.created_at), 'MMM dd, HH:mm')}
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded text-xs font-medium ${
                      alert.alert_type === 'critical'
                        ? 'bg-red-100 text-red-800'
                        : alert.alert_type === 'high'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {alert.alert_type.toUpperCase()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">No recent alerts</p>
              <p className="text-sm text-gray-400">Your glucose levels are within normal ranges</p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className="p-4 text-left rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors">
            <Activity className="h-8 w-8 text-blue-600 mb-2" />
            <h3 className="font-medium text-gray-900">Log Reading</h3>
            <p className="text-sm text-gray-600">Record a new glucose measurement</p>
          </button>

          <button className="p-4 text-left rounded-lg border border-gray-200 hover:border-green-300 hover:bg-green-50 transition-colors">
            <Target className="h-8 w-8 text-green-600 mb-2" />
            <h3 className="font-medium text-gray-900">View Analytics</h3>
            <p className="text-sm text-gray-600">Detailed insights and trends</p>
          </button>

          <button className="p-4 text-left rounded-lg border border-gray-200 hover:border-yellow-300 hover:bg-yellow-50 transition-colors">
            <AlertTriangle className="h-8 w-8 text-yellow-600 mb-2" />
            <h3 className="font-medium text-gray-900">Configure Alerts</h3>
            <p className="text-sm text-gray-600">Set up glucose level notifications</p>
          </button>
        </div>
      </div>
    </div>
  );
}