import React, { useState, useEffect } from 'react';
import { Calendar, TrendingUp, Target, Activity, BarChart3 } from 'lucide-react';
import { readingsService } from '../utils/api';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

interface TrendData {
  period: string;
  avg_glucose: number;
  min_glucose: number;
  max_glucose: number;
  reading_count: number;
}

interface Stats {
  total_readings: number;
  average_glucose: number;
  min_glucose: number;
  max_glucose: number;
  low_readings: number;
  high_readings: number;
  normal_readings: number;
  time_in_range: number;
  period: string;
}

export default function Analytics() {
  const [timeframe, setTimeframe] = useState('month');
  const [trends, setTrends] = useState<TrendData[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [contextData, setContextData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalyticsData();
  }, [timeframe]);

  const loadAnalyticsData = async () => {
    setLoading(true);
    try {
      const days = timeframe === 'week' ? 7 : timeframe === 'month' ? 30 : 90;
      const groupBy = timeframe === 'week' ? 'day' : timeframe === 'month' ? 'day' : 'week';

      const [trendsResponse, statsResponse, readingsResponse] = await Promise.all([
        readingsService.getTrends({ days, groupBy }),
        readingsService.getStats(timeframe),
        readingsService.getAll({
          startDate: subDays(new Date(), days).toISOString(),
          endDate: new Date().toISOString(),
        }),
      ]);

      // Process trends data
      const trendsData = trendsResponse.data.trends.map((trend: any) => ({
        ...trend,
        date: groupBy === 'day' 
          ? format(new Date(trend.period), 'MMM dd')
          : `Week ${trend.period.split('-')[1]}`,
        avg_glucose: Math.round(trend.avg_glucose),
        min_glucose: Math.round(trend.min_glucose),
        max_glucose: Math.round(trend.max_glucose),
      }));

      // Process context distribution
      const readings = readingsResponse.data.readings;
      const contextCounts = readings.reduce((acc: any, reading: any) => {
        acc[reading.context] = (acc[reading.context] || 0) + 1;
        return acc;
      }, {});

      const contextData = Object.entries(contextCounts).map(([context, count]) => ({
        name: context.replace('_', ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
        value: count,
        context,
      }));

      setTrends(trendsData);
      setStats(statsResponse.data);
      setContextData(contextData);
    } catch (error) {
      console.error('Failed to load analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  const getTimeInRangeColor = (percentage: number) => {
    if (percentage >= 70) return 'text-green-600';
    if (percentage >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
          <div className="h-80 bg-gray-200 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-600 mt-2">Detailed insights into your glucose patterns</p>
        </div>
        
        {/* Timeframe Selector */}
        <div className="mt-4 sm:mt-0">
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="week">Last 7 Days</option>
            <option value="month">Last 30 Days</option>
            <option value="quarter">Last 90 Days</option>
          </select>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Average Glucose</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">
                  {Math.round(stats.average_glucose)} mg/dL
                </p>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <Activity className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Time in Range</p>
                <p className={`text-3xl font-bold mt-2 ${getTimeInRangeColor(stats.time_in_range)}`}>
                  {stats.time_in_range}%
                </p>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <Target className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Readings</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">
                  {stats.total_readings}
                </p>
              </div>
              <div className="p-3  bg-purple-100 rounded-lg">
                <BarChart3 className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Glucose Range</p>
                <p className="text-lg font-bold text-gray-900 mt-2">
                  {Math.round(stats.min_glucose)} - {Math.round(stats.max_glucose)}
                </p>
                <p className="text-sm text-gray-500">mg/dL</p>
              </div>
              <div className="p-3 bg-yellow-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-yellow-600" />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Glucose Trends Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Glucose Trends</h2>
          {trends.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={[50, 300]} />
                <Tooltip 
                  formatter={(value, name) => [
                    `${value} mg/dL`, 
                    name === 'avg_glucose' ? 'Average' : 
                    name === 'max_glucose' ? 'Maximum' : 'Minimum'
                  ]}
                />
                <Line 
                  type="monotone" 
                  dataKey="avg_glucose" 
                  stroke="#3B82F6" 
                  strokeWidth={3}
                  dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                  name="avg_glucose"
                />
                <Line 
                  type="monotone" 
                  dataKey="max_glucose" 
                  stroke="#EF4444" 
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                  name="max_glucose"
                />
                <Line 
                  type="monotone" 
                  dataKey="min_glucose" 
                  stroke="#F59E0B" 
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                  name="min_glucose"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-96 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <Activity className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No trend data available</p>
              </div>
            </div>
          )}
        </div>

        {/* Reading Context Distribution */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Reading Context</h2>
          {contextData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={contextData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {contextData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 space-y-2">
                {contextData.map((entry: any, index) => (
                  <div key={entry.context} className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div 
                        className="w-3 h-3 rounded-full mr-2"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      ></div>
                      <span className="text-sm text-gray-700">{entry.name}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-900">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No context data available</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reading Frequency Chart */}
      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Reading Frequency</h2>
        {trends.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip formatter={(value) => [`${value} readings`, 'Count']} />
              <Bar dataKey="reading_count" fill="#3B82F6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-64 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Calendar className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No frequency data available</p>
            </div>
          </div>
        )}
      </div>

      {/* Insights */}
      {stats && (
        <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Key Insights</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="p-4 bg-blue-50 rounded-lg">
              <h3 className="font-medium text-blue-900 mb-2">Average Control</h3>
              <p className="text-sm text-blue-700">
                Your average glucose level is {Math.round(stats.average_glucose)} mg/dL, which is{' '}
                {stats.average_glucose <= 154 ? 'within' : 'above'} the recommended range.
              </p>
            </div>
            
            <div className="p-4 bg-green-50 rounded-lg">
              <h3 className="font-medium text-green-900 mb-2">Time in Range</h3>
              <p className="text-sm text-green-700">
                {stats.time_in_range >= 70 
                  ? 'Excellent! You\'re meeting the 70% time-in-range goal.'
                  : `You're at ${stats.time_in_range}%. Aim for 70% or higher.`}
              </p>
            </div>
            
            <div className="p-4 bg-yellow-50 rounded-lg">
              <h3 className="font-medium text-yellow-900 mb-2">Reading Consistency</h3>
              <p className="text-sm text-yellow-700">
                You've recorded {stats.total_readings} readings in the past{' '}
                {timeframe === 'week' ? '7 days' : timeframe === 'month' ? '30 days' : '90 days'}.
                {stats.total_readings < (timeframe === 'week' ? 14 : timeframe === 'month' ? 60 : 180) &&
                  ' Consider increasing your monitoring frequency.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}